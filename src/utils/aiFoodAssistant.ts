// ============================================================================
// HYPERTROPHY OS — Conversational AI Food Assistant Engine (Gemini 2.5 Flash)
// Supports multimodal turns (text + compressed photo) + Google Search Grounding
// ============================================================================

export interface AiFoodMacrosPer100g {
  kcal: number
  p: number
  c: number
  f: number
}

export interface AiFoodItem {
  name: string
  brand?: string
  grams: number
  serving?: number
  per100g: AiFoodMacrosPer100g
  confidence: 'verified' | 'estimated'
}

export interface AiFoodResponse {
  reply: string
  items: AiFoodItem[]
}

export interface AiChatAttachment {
  base64: string
  mimeType: string
  previewUrl: string
}

export interface AiChatTurn {
  role: 'user' | 'model'
  text: string
  image?: {
    base64: string
    mimeType: string
  }
}

export interface ScaledAiMacros {
  kcal: number
  p: number
  c: number
  f: number
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const GEMINI_FLASH_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-flash-latest',
  'gemini-2.5-flash',
] as const

// Cache the first model that succeeds for this API key during the session
let cachedWorkingModel: string | null = null

const MAX_IMAGE_DIM = 1024
const JPEG_QUALITY = 0.8

/**
 * Scales per-100g macros to a specific gram amount.
 */
export function scaleAiItemMacros(per100g: AiFoodMacrosPer100g, grams: number): ScaledAiMacros {
  const safeGrams = Number.isFinite(grams) && grams >= 0 ? grams : 0
  const factor = safeGrams / 100
  return {
    kcal: Math.round(per100g.kcal * factor),
    p: Math.round(per100g.p * factor * 10) / 10,
    c: Math.round(per100g.c * factor * 10) / 10,
    f: Math.round(per100g.f * factor * 10) / 10,
  }
}

/**
 * Resize and compress a user-selected or camera photo client-side on an offscreen canvas
 * (max 1024px longest side, JPEG 0.8) so mobile uploads are instant.
 */
export async function compressImageForAi(file: File): Promise<AiChatAttachment> {
  const objectUrl = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Failed to decode image'))
      el.src = objectUrl
    })

    const srcW = img.naturalWidth || img.width
    const srcH = img.naturalHeight || img.height
    if (!srcW || !srcH) {
      throw new Error('Invalid image dimensions')
    }

    const longest = Math.max(srcW, srcH)
    const scale = longest > MAX_IMAGE_DIM ? MAX_IMAGE_DIM / longest : 1
    const dstW = Math.max(1, Math.round(srcW * scale))
    const dstH = Math.max(1, Math.round(srcH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = dstW
    canvas.height = dstH
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      throw new Error('Canvas 2D context unavailable')
    }
    ctx.drawImage(img, 0, 0, dstW, dstH)

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
    const commaIdx = dataUrl.indexOf(',')
    const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl
    return {
      base64,
      mimeType: 'image/jpeg',
      previewUrl: dataUrl,
    }
  } finally {
    URL.revokeObjectURL(objectUrl)
  }
}

function buildSystemPrompt(lang: 'de' | 'en'): string {
  return [
    'You are the HYPERTROPHY OS AI Food Assistant — a precise sports-nutrition & German supplement specialist.',
    'You understand natural German and English messages, supplement tubs, nutrition labels, and meal photos.',
    'Use Google Search whenever a specific German or EU brand/flavor is mentioned (e.g. ESN, More Nutrition, Rühl24, Bodybuilding Depot, HSN, dm, REWE, Lidl, Aldi, Rocka, Foodspring, Myprotein) to verify real per-100g nutrition facts instead of guessing.',
    '',
    'CRITICAL OUTPUT RULES:',
    '1. Return ONLY a single valid JSON object. No markdown code fences, no text before or after the JSON.',
    '2. Exact JSON schema:',
    '{',
    '  "reply": "concise 1-2 sentence confirmation or explanation in the user\'s language (default ' +
      (lang === 'de' ? 'German' : 'English') +
      ')",',
    '  "items": [',
    '    {',
    '      "name": "Product or food name (include flavor if relevant)",',
    '      "brand": "Brand name if known (optional)",',
    '      "grams": 40,',
    '      "serving": 30,',
    '      "per100g": { "kcal": 374, "p": 76.0, "c": 5.5, "f": 5.0 },',
    '      "confidence": "verified"',
    '    }',
    '  ]',
    '}',
    '3. Always provide per100g macros (kcal, p = protein g, c = carbs g, f = fat g) AND the requested portion in "grams".',
    '4. Convert natural units into realistic gram weights (e.g. 1 medium banana = 120g, 1 scoop whey = 30g, 3 omega-3 capsules = 4g, 1 egg = 60g, 1 slice bread = 50g).',
    '5. Set "confidence" to "verified" ONLY when macros come from a clear nutrition label photo, verified brand lookup via search, or well-established standard food tables; otherwise set "estimated".',
    '6. On follow-up messages, you will see the current items list in context. Return the COMPLETE updated items list reflecting additions, removals, swaps, or gram changes.',
    '7. For pure zero-calorie supplements (e.g. Creatine Monohydrate, Electrolytes, Vitamin D), return 0 for kcal/p/c/f with the requested grams.',
    '8. Keep "reply" short, punchy, and helpful (1-2 sentences max).',
  ].join('\n')
}

function extractJsonObject(rawText: string): string {
  const trimmed = rawText.trim()
  // Strip ```json ... ``` or ``` ... ``` fences if present
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed

  if (candidate.startsWith('{') && candidate.endsWith('}')) {
    return candidate
  }

  // Fallback: locate the outermost balanced JSON object
  const start = candidate.indexOf('{')
  if (start === -1) {
    throw new Error('AI response did not contain a JSON object')
  }

  let depth = 0
  let inString = false
  let escaped = false
  for (let i = start; i < candidate.length; i++) {
    const ch = candidate[i]
    if (inString) {
      if (escaped) {
        escaped = false
      } else if (ch === '\\') {
        escaped = true
      } else if (ch === '"') {
        inString = false
      }
      continue
    }
    if (ch === '"') {
      inString = true
    } else if (ch === '{') {
      depth++
    } else if (ch === '}') {
      depth--
      if (depth === 0) {
        return candidate.slice(start, i + 1)
      }
    }
  }

  throw new Error('AI response contained malformed JSON')
}

function toSafeNum(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function sanitizeAiResponse(raw: unknown, lang: 'de' | 'en'): AiFoodResponse {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const reply =
    typeof obj.reply === 'string' && obj.reply.trim()
      ? obj.reply.trim()
      : lang === 'de'
        ? 'Lebensmittel erkannt. Prüfe die Grammzahlen und logge sie mit einem Tipp.'
        : 'Items detected. Review the gram amounts and log them in one tap.'

  const rawItems = Array.isArray(obj.items) ? obj.items : []
  const items: AiFoodItem[] = []

  for (const entry of rawItems) {
    if (!entry || typeof entry !== 'object') continue
    const e = entry as Record<string, unknown>
    const name = typeof e.name === 'string' ? e.name.trim() : ''
    if (!name) continue

    const brand = typeof e.brand === 'string' && e.brand.trim() ? e.brand.trim() : undefined
    const p100 = (e.per100g && typeof e.per100g === 'object'
      ? e.per100g
      : {}) as Record<string, unknown>

    const p = Math.round(toSafeNum(p100.p) * 10) / 10
    const c = Math.round(toSafeNum(p100.c) * 10) / 10
    const f = Math.round(toSafeNum(p100.f) * 10) / 10
    const kcalRaw = Math.round(toSafeNum(p100.kcal))
    const computedKcal = Math.round(4 * p + 4 * c + 9 * f)
    const kcal = kcalRaw > 0 ? kcalRaw : computedKcal

    const servingRaw = toSafeNum(e.serving)
    const serving = servingRaw > 0 ? Math.round(servingRaw) : undefined

    const gramsRaw = toSafeNum(e.grams)
    const grams = gramsRaw > 0 ? Math.round(gramsRaw * 10) / 10 : serving ?? 100

    const confidence: 'verified' | 'estimated' =
      e.confidence === 'verified' ? 'verified' : 'estimated'

    items.push({
      name,
      brand,
      grams,
      serving,
      per100g: { kcal, p, c, f },
      confidence,
    })
  }

  return { reply, items }
}

interface GeminiContentPart {
  text?: string
  inline_data?: {
    mime_type: string
    data: string
  }
}

interface GeminiContent {
  role: 'user' | 'model'
  parts: GeminiContentPart[]
}

function buildRequestContents(
  history: AiChatTurn[],
  currentItems: AiFoodItem[],
  userMessage: string,
  image?: { base64: string; mimeType: string }
): GeminiContent[] {
  const contents: GeminiContent[] = []

  // Include recent history turns (cap at last 10 turns to stay fast & within token budget)
  const recentHistory = history.slice(-10)
  for (const turn of recentHistory) {
    const parts: GeminiContentPart[] = []
    if (turn.text.trim()) {
      parts.push({ text: turn.text })
    }
    if (turn.image) {
      parts.push({
        inline_data: {
          mime_type: turn.image.mimeType,
          data: turn.image.base64,
        },
      })
    }
    if (parts.length > 0) {
      contents.push({ role: turn.role, parts })
    }
  }

  // Build current user turn with current active items context if this is a follow-up
  const userParts: GeminiContentPart[] = []
  const promptLines: string[] = []

  if (currentItems.length > 0) {
    promptLines.push(
      `[CURRENT_ITEMS_CONTEXT]: ${JSON.stringify(currentItems)}`,
      'Update this items list based on the user message below and return the full updated JSON.'
    )
  }

  if (userMessage.trim()) {
    promptLines.push(userMessage.trim())
  } else if (image) {
    promptLines.push(
      'Analyze this photo (supplement tub, nutrition label, or meal) and return the nutrition JSON.'
    )
  }

  userParts.push({ text: promptLines.join('\n\n') })

  if (image) {
    userParts.push({
      inline_data: {
        mime_type: image.mimeType,
        data: image.base64,
      },
    })
  }

  contents.push({ role: 'user', parts: userParts })
  return contents
}

async function callGeminiOnce(params: {
  model: string
  apiKey: string
  systemPrompt: string
  contents: GeminiContent[]
  useSearchGrounding: boolean
}): Promise<{ ok: boolean; status: number; text: string; errorMessage: string }> {
  const endpoint = `${GEMINI_API_BASE}/${params.model}:generateContent?key=${encodeURIComponent(
    params.apiKey
  )}`

  const body: Record<string, unknown> = {
    system_instruction: {
      parts: [{ text: params.systemPrompt }],
    },
    contents: params.contents,
  }

  // IMPORTANT: Never attach responseMimeType: "application/json" alongside google_search tools
  if (params.useSearchGrounding) {
    body.tools = [{ google_search: {} }]
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  if (!res.ok) {
    let errorMessage = `Gemini API error (${res.status})`
    try {
      const errJson = (await res.json()) as { error?: { message?: string } }
      if (errJson?.error?.message) {
        errorMessage = `${errorMessage}: ${errJson.error.message}`
      }
    } catch {
      // ignore body parse failure
    }
    return { ok: false, status: res.status, text: '', errorMessage }
  }

  const data = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string }>
      }
    }>
  }

  const parts = data.candidates?.[0]?.content?.parts ?? []
  const combinedText = parts
    .map((p) => (typeof p.text === 'string' ? p.text : ''))
    .join('\n')
    .trim()

  return { ok: true, status: res.status, text: combinedText, errorMessage: '' }
}

/**
 * Sends a conversational turn (with optional compressed photo and chat history)
 * to Gemini Flash with Google Search Grounding enabled.
 * Automatically falls back across current Flash models on 404/model-unavailable,
 * and retries once without tools if a grounded call returns a 400/tool error.
 */
export async function askAiFoodAssistant(params: {
  apiKey: string
  lang: 'de' | 'en'
  userMessage: string
  image?: { base64: string; mimeType: string }
  history: AiChatTurn[]
  currentItems: AiFoodItem[]
}): Promise<AiFoodResponse> {
  const key = params.apiKey.trim()
  if (!key) {
    throw new Error('Missing Gemini API key')
  }

  const systemPrompt = buildSystemPrompt(params.lang)
  const contents = buildRequestContents(
    params.history,
    params.currentItems,
    params.userMessage,
    params.image
  )

  const candidates = cachedWorkingModel
    ? [cachedWorkingModel, ...GEMINI_FLASH_MODELS.filter((m) => m !== cachedWorkingModel)]
    : [...GEMINI_FLASH_MODELS]

  let lastResult: { ok: boolean; status: number; text: string; errorMessage: string } = {
    ok: false,
    status: 0,
    text: '',
    errorMessage: 'No Gemini model responded',
  }

  for (const model of candidates) {
    // First attempt: with Google Search Grounding enabled
    let result = await callGeminiOnce({
      model,
      apiKey: key,
      systemPrompt,
      contents,
      useSearchGrounding: true,
    })

    // Safeguard: if grounded request fails with 400/tool error OR 429 (free-tier Search Grounding quota can be 0),
    // retry this model once without google_search tools
    if (
      !result.ok &&
      (result.status === 400 ||
        result.status === 429 ||
        /tool|search|grounding/i.test(result.errorMessage))
    ) {
      result = await callGeminiOnce({
        model,
        apiKey: key,
        systemPrompt,
        contents,
        useSearchGrounding: false,
      })
    }

    lastResult = result

    if (result.ok) {
      cachedWorkingModel = model
      break
    }

    // If this model is 404/unavailable OR 429 (per-model quota exhausted / limit: 0), try the next Flash model
    if (
      result.status === 404 ||
      result.status === 429 ||
      /no longer available|not found/i.test(result.errorMessage)
    ) {
      if (cachedWorkingModel === model) cachedWorkingModel = null
      continue
    }

    // Any other error (401/403 key error, etc.) stops immediately
    break
  }

  if (!lastResult.ok) {
    throw new Error(lastResult.errorMessage)
  }

  if (!lastResult.text) {
    throw new Error('Empty response from Gemini')
  }

  const jsonStr = extractJsonObject(lastResult.text)
  const parsed = JSON.parse(jsonStr) as unknown
  return sanitizeAiResponse(parsed, params.lang)
}
