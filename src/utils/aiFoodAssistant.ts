// ============================================================================
// HYPERTROPHY OS — Conversational AI Food Assistant Engine (Gemini 2.5 Flash)
// Supports multimodal turns (text + compressed photo) + Google Search Grounding
// ============================================================================

import type { AppLanguage } from '../types/hypertrophy'
import type { ExtendedMicroKey } from '../types/nutrition'

export interface AiFoodMacrosPer100g {
  kcal: number
  p: number
  c: number
  f: number
}

export interface AiCoreMicros {
  fiber_g?: number
  sodium_mg?: number
  potassium_mg?: number
  magnesium_mg?: number
  iron_mg?: number
  zinc_mg?: number
  vitamin_d_ug?: number
  vitamin_b12_ug?: number
  vitamin_c_mg?: number
  caffeine_mg?: number
}

export interface AiFoodItem {
  name: string
  brand?: string
  grams: number
  serving?: number
  per100g: AiFoodMacrosPer100g
  microsPer100g?: AiCoreMicros
  extendedMicrosPer100g?: Partial<Record<ExtendedMicroKey, number>>
  isSupplement?: boolean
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

const CORE_MICRO_KEYS: readonly (keyof AiCoreMicros)[] = [
  'fiber_g',
  'sodium_mg',
  'potassium_mg',
  'magnesium_mg',
  'iron_mg',
  'zinc_mg',
  'vitamin_d_ug',
  'vitamin_b12_ug',
  'vitamin_c_mg',
  'caffeine_mg',
]

const EXTENDED_MICRO_KEY_SET = new Set<ExtendedMicroKey>([
  'vitamin_b1_mg',
  'vitamin_b2_mg',
  'vitamin_b3_mg',
  'vitamin_b5_mg',
  'vitamin_b6_mg',
  'vitamin_h_ug',
  'vitamin_b9_ug',
  'choline_mg',
  'vitamin_e_mg',
  'vitamin_k_ug',
  'vitamin_p_mg',
  'inositol_mg',
  'beta_carotene_mg',
  'boron_mg',
  'calcium_mg',
  'chloride_mg',
  'chromium_ug',
  'fluoride_mg',
  'iodine_ug',
  'manganese_mg',
  'molybdenum_ug',
  'phosphorus_mg',
  'selenium_ug',
  'silicon_mg',
  'leucine_g',
  'isoleucine_g',
  'valine_g',
  'lysine_g',
  'methionine_g',
  'phenylalanine_g',
  'threonine_g',
  'tryptophan_g',
  'histidine_g',
  'l_alanyl_l_glutamine_g',
  'arginine_g',
  'asparagine_g',
  'carnitine_mg',
  'cysteine_g',
  'glutamic_acid_g',
  'glutamine_g',
  'glutathione_mg',
  'glycine_g',
  'hydroxyproline_g',
  'ornithine_mg',
  'taurine_mg',
  'tyrosine_g',
  'mufa_g',
  'pufa_g',
  'omega3_ala_g',
  'omega3_epa_dha_mg',
  'omega6_g',
])

const MICRO_KEY_ALIASES: Record<string, keyof AiCoreMicros | ExtendedMicroKey> = {
  fiber: 'fiber_g',
  ballaststoffe: 'fiber_g',
  sodium: 'sodium_mg',
  natrium: 'sodium_mg',
  potassium: 'potassium_mg',
  kalium: 'potassium_mg',
  magnesium: 'magnesium_mg',
  mg: 'magnesium_mg',
  iron: 'iron_mg',
  eisen: 'iron_mg',
  zinc: 'zinc_mg',
  zink: 'zinc_mg',
  vitamin_d: 'vitamin_d_ug',
  vitamin_d3: 'vitamin_d_ug',
  vit_d: 'vitamin_d_ug',
  vit_d_ug: 'vitamin_d_ug',
  vitamin_b12: 'vitamin_b12_ug',
  vit_b12: 'vitamin_b12_ug',
  b12: 'vitamin_b12_ug',
  vitamin_c: 'vitamin_c_mg',
  vit_c: 'vitamin_c_mg',
  caffeine: 'caffeine_mg',
  koffein: 'caffeine_mg',
  calcium: 'calcium_mg',
  kalzium: 'calcium_mg',
  selenium: 'selenium_ug',
  selen: 'selenium_ug',
  iodine: 'iodine_ug',
  jod: 'iodine_ug',
  vitamin_k: 'vitamin_k_ug',
  vitamin_k2: 'vitamin_k_ug',
  vitamin_e: 'vitamin_e_mg',
  vitamin_b1: 'vitamin_b1_mg',
  vitamin_b2: 'vitamin_b2_mg',
  vitamin_b3: 'vitamin_b3_mg',
  vitamin_b5: 'vitamin_b5_mg',
  vitamin_b6: 'vitamin_b6_mg',
  biotin: 'vitamin_h_ug',
  vitamin_b7: 'vitamin_h_ug',
  folate: 'vitamin_b9_ug',
  folic_acid: 'vitamin_b9_ug',
  vitamin_b9: 'vitamin_b9_ug',
  choline: 'choline_mg',
  cholin: 'choline_mg',
  omega3: 'omega3_epa_dha_mg',
  omega_3: 'omega3_epa_dha_mg',
  epa_dha: 'omega3_epa_dha_mg',
  epa_dha_mg: 'omega3_epa_dha_mg',
  glycine: 'glycine_g',
  glycin: 'glycine_g',
  taurine: 'taurine_mg',
  taurin: 'taurine_mg',
  glutamine: 'glutamine_g',
  glutamin: 'glutamine_g',
  leucine: 'leucine_g',
  leucin: 'leucine_g',
}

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
 * Formats the top detected micronutrients for an AI food/supplement item at the given gram amount
 * so users immediately see Magnesium, Vitamin D, Zinc, EPA/DHA, etc. before logging.
 */
function microBadgeName(
  key: 'zinc' | 'iron' | 'k' | 'na' | 'caf' | 'fiber' | 'se' | 'iodine' | 'glycine' | 'taurine',
  lang: AppLanguage
): string {
  const map: Record<typeof key, Record<AppLanguage, string>> = {
    zinc: { de: 'Zink', en: 'Zinc', ru: 'Цинк', tr: 'Çinko' },
    iron: { de: 'Eisen', en: 'Iron', ru: 'Железо', tr: 'Demir' },
    k: { de: 'Kalium', en: 'K', ru: 'Калий', tr: 'K' },
    na: { de: 'Natrium', en: 'Na', ru: 'Натрий', tr: 'Na' },
    caf: { de: 'Koffein', en: 'Caffeine', ru: 'Кофеин', tr: 'Kafein' },
    fiber: { de: 'Ballastst.', en: 'Fiber', ru: 'Клетчатка', tr: 'Lif' },
    se: { de: 'Selen', en: 'Se', ru: 'Селен', tr: 'Se' },
    iodine: { de: 'Jod', en: 'Iodine', ru: 'Йод', tr: 'İyot' },
    glycine: { de: 'Glycin', en: 'Glycine', ru: 'Глицин', tr: 'Glisin' },
    taurine: { de: 'Taurin', en: 'Taurine', ru: 'Таурин', tr: 'Taurin' },
  }
  return map[key][lang]
}

export function formatAiItemMicroHighlights(
  item: Pick<AiFoodItem, 'microsPer100g' | 'extendedMicrosPer100g'>,
  grams: number,
  lang: AppLanguage
): string[] {
  const factor = (Number.isFinite(grams) && grams >= 0 ? grams : 0) / 100
  if (factor <= 0) return []
  const badges: string[] = []
  const m = item.microsPer100g
  const ext = item.extendedMicrosPer100g

  if (m) {
    if ((m.magnesium_mg ?? 0) * factor >= 1) {
      badges.push(`Mg ${Math.round((m.magnesium_mg ?? 0) * factor)} mg`)
    }
    if ((m.vitamin_d_ug ?? 0) * factor >= 0.5) {
      badges.push(`Vit D ${Math.round((m.vitamin_d_ug ?? 0) * factor * 10) / 10} µg`)
    }
    if ((m.zinc_mg ?? 0) * factor >= 0.3) {
      badges.push(`${microBadgeName('zinc', lang)} ${Math.round((m.zinc_mg ?? 0) * factor * 10) / 10} mg`)
    }
    if ((m.iron_mg ?? 0) * factor >= 0.3) {
      badges.push(`${microBadgeName('iron', lang)} ${Math.round((m.iron_mg ?? 0) * factor * 10) / 10} mg`)
    }
    if ((m.vitamin_c_mg ?? 0) * factor >= 2) {
      badges.push(`Vit C ${Math.round((m.vitamin_c_mg ?? 0) * factor)} mg`)
    }
    if ((m.vitamin_b12_ug ?? 0) * factor >= 0.2) {
      badges.push(`B12 ${Math.round((m.vitamin_b12_ug ?? 0) * factor * 10) / 10} µg`)
    }
    if ((m.potassium_mg ?? 0) * factor >= 50) {
      badges.push(`${microBadgeName('k', lang)} ${Math.round((m.potassium_mg ?? 0) * factor)} mg`)
    }
    if ((m.sodium_mg ?? 0) * factor >= 50) {
      badges.push(`${microBadgeName('na', lang)} ${Math.round((m.sodium_mg ?? 0) * factor)} mg`)
    }
    if ((m.caffeine_mg ?? 0) * factor >= 5) {
      badges.push(`${microBadgeName('caf', lang)} ${Math.round((m.caffeine_mg ?? 0) * factor)} mg`)
    }
    if ((m.fiber_g ?? 0) * factor >= 1) {
      badges.push(`${microBadgeName('fiber', lang)} ${Math.round((m.fiber_g ?? 0) * factor * 10) / 10} g`)
    }
  }

  if (ext) {
    if ((ext.omega3_epa_dha_mg ?? 0) * factor >= 50) {
      badges.push(`EPA/DHA ${Math.round((ext.omega3_epa_dha_mg ?? 0) * factor)} mg`)
    }
    if ((ext.calcium_mg ?? 0) * factor >= 30) {
      badges.push(`Ca ${Math.round((ext.calcium_mg ?? 0) * factor)} mg`)
    }
    if ((ext.vitamin_k_ug ?? 0) * factor >= 5) {
      badges.push(`Vit K ${Math.round((ext.vitamin_k_ug ?? 0) * factor)} µg`)
    }
    if ((ext.selenium_ug ?? 0) * factor >= 5) {
      badges.push(`${microBadgeName('se', lang)} ${Math.round((ext.selenium_ug ?? 0) * factor)} µg`)
    }
    if ((ext.iodine_ug ?? 0) * factor >= 10) {
      badges.push(`${microBadgeName('iodine', lang)} ${Math.round((ext.iodine_ug ?? 0) * factor)} µg`)
    }
    if ((ext.glycine_g ?? 0) * factor >= 0.3) {
      badges.push(`${microBadgeName('glycine', lang)} ${Math.round((ext.glycine_g ?? 0) * factor * 10) / 10} g`)
    }
    if ((ext.taurine_mg ?? 0) * factor >= 100) {
      badges.push(`${microBadgeName('taurine', lang)} ${Math.round((ext.taurine_mg ?? 0) * factor)} mg`)
    }
    if ((ext.vitamin_b6_mg ?? 0) * factor >= 0.3) {
      badges.push(`B6 ${Math.round((ext.vitamin_b6_mg ?? 0) * factor * 10) / 10} mg`)
    }
  }

  return badges.slice(0, 5)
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

function buildSystemPrompt(lang: AppLanguage): string {
  return [
    'You are the HYPERTROPHY OS AI Food Assistant — a precise sports-nutrition & German supplement specialist.',
    'You understand natural German and English messages, supplement tubs, nutrition labels, and meal photos.',
    'Use Google Search whenever a specific German or EU brand/flavor is mentioned (e.g. ESN, More Nutrition, Rühl24, Bodybuilding Depot, HSN, dm, REWE, Lidl, Aldi, Rocka, Foodspring, Myprotein) to verify real nutrition facts instead of guessing.',
    '',
    'CRITICAL OUTPUT RULES:',
    '1. Return ONLY a single valid JSON object. No markdown code fences, no text before or after the JSON.',
    '2. Exact JSON schema:',
    '{',
    '  "reply": "concise 1-2 sentence confirmation or explanation STRICTLY in ' +
      (lang === 'de' ? 'German' : lang === 'ru' ? 'Russian' : lang === 'tr' ? 'Turkish' : 'English') +
      ' (even if the user spoke or wrote a different language)",',
    '  "items": [',
    '    {',
    '      "name": "Product or food name (include flavor if relevant)",',
    '      "brand": "Brand name if known (optional)",',
    '      "grams": 3,',
    '      "serving": 3,',
    '      "isSupplement": true,',
    '      "per100g": { "kcal": 0, "p": 0, "c": 0, "f": 0 },',
    '      "micros": { "magnesium_mg": 300, "glycine_g": 2.1 },',
    '      "confidence": "verified"',
    '    }',
    '  ]',
    '}',
    '3. Always provide per100g macros (kcal, p = protein g, c = carbs g, f = fat g) AND the requested portion in "grams".',
    '4. ALWAYS include "micros" with the ACTUAL micronutrient amounts FOR THIS PORTION ("grams", NOT per 100g) whenever relevant — ESPECIALLY for supplements, vitamins, minerals, electrolytes, omega-3, caffeine, and nutrient-dense foods.',
    '   Supported "micros" keys (use exact units):',
    '   - Core: fiber_g, sodium_mg, potassium_mg, magnesium_mg, iron_mg, zinc_mg, vitamin_d_ug, vitamin_b12_ug, vitamin_c_mg, caffeine_mg',
    '   - Extended: calcium_mg, selenium_ug, iodine_ug, phosphorus_mg, manganese_mg, chromium_ug, boron_mg, vitamin_b1_mg, vitamin_b2_mg, vitamin_b3_mg, vitamin_b5_mg, vitamin_b6_mg, vitamin_h_ug, vitamin_b9_ug, vitamin_e_mg, vitamin_k_ug, choline_mg, omega3_epa_dha_mg, omega3_ala_g, glycine_g, taurine_mg, glutamine_g, leucine_g, carnitine_mg',
    '5. IMPORTANT FOR SUPPLEMENTS & CHELATES:',
    '   - Set "isSupplement": true for vitamins, minerals, capsules, electrolytes, omega-3, creatine, amino acids, caffeine.',
    '   - For chelated minerals like Magnesiumbisglycinat / Magnesium Bisglycinate / Magnesiumcitrat / Zinkbisglycinat: ALWAYS report the ELEMENTAL mineral amount in "micros" (e.g. standard daily serving of Magnesiumbisglycinat if no dose specified = ~3g compound providing ~300 mg elemental magnesium_mg + ~2.1 g glycine_g; if user specifies e.g. "400mg Magnesiumbisglycinat", interpret whether they mean 400mg elemental Mg and set magnesium_mg accordingly).',
    '   - For Vitamin D3 (e.g. 2000 IU = 50 µg, 4000 IU = 100 µg): convert IU to µg (1000 IU = 25 µg) in vitamin_d_ug.',
    '   - For pure zero-calorie supplements, return 0 for kcal/p/c/f, realistic capsule/powder "grams" (e.g. 1–3 g), and the exact active doses in "micros".',
    '6. Convert natural units into realistic gram weights (e.g. 1 medium banana = 120g, 1 scoop whey = 30g, 3 omega-3 capsules = 4g, 1 egg = 60g, 1 slice bread = 50g).',
    '7. Set "confidence" to "verified" ONLY when nutrition facts come from a clear label photo, verified brand lookup via search, or well-established standard food/supplement tables; otherwise set "estimated".',
    '8. On follow-up messages, you will see the current items list in context. Return the COMPLETE updated items list reflecting additions, removals, swaps, or gram changes.',
    '9. Keep "reply" short, punchy, and helpful (1-2 sentences max).',
    '10. WATER / HYDRATION: When the user mentions drinking plain/mineral/sparkling/tap water (e.g. "1 Liter Wasser", "500 ml water", "2 glasses of water"), ALWAYS include an item with name "Water" (or "Wasser" in German), "grams" equal to the volume in ml (1 L = 1000, 1 glass = 250), and per100g { "kcal": 0, "p": 0, "c": 0, "f": 0 } so the app automatically adds it to the daily water tracker.',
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

function parseMicroRecord(
  rawObj: Record<string, unknown>,
  scaleTo100gFactor: number
): {
  core: AiCoreMicros
  extended: Partial<Record<ExtendedMicroKey, number>>
} {
  const core: AiCoreMicros = {}
  const extended: Partial<Record<ExtendedMicroKey, number>> = {}

  for (const [rawKey, rawVal] of Object.entries(rawObj)) {
    const val = toSafeNum(rawVal)
    if (val <= 0) continue

    const normalizedKey = rawKey.trim().toLowerCase()
    const mapped =
      MICRO_KEY_ALIASES[normalizedKey] ??
      (normalizedKey as keyof AiCoreMicros | ExtendedMicroKey)

    const per100Val = Math.round(val * scaleTo100gFactor * 1000) / 1000

    if ((CORE_MICRO_KEYS as readonly string[]).includes(mapped)) {
      core[mapped as keyof AiCoreMicros] = per100Val
    } else if (EXTENDED_MICRO_KEY_SET.has(mapped as ExtendedMicroKey)) {
      extended[mapped as ExtendedMicroKey] = per100Val
    }
  }

  return { core, extended }
}

/**
 * Safety net: if the user logged an obvious micronutrient supplement (e.g. Magnesiumbisglycinat,
 * Vitamin D3, Zinc, Iron, Vitamin C, B12, Omega-3) and the model omitted the primary micronutrient,
 * populate a sensible elemental default so micronutrients never show up as 0.
 */
function applySupplementMicroFallback(
  name: string,
  grams: number,
  core: AiCoreMicros,
  extended: Partial<Record<ExtendedMicroKey, number>>
): boolean {
  const lower = name.toLowerCase()
  const safeGrams = Math.max(0.1, grams)
  const toPer100 = 100 / safeGrams
  let detectedSupplement = false

  // Extract explicit mg/ug/iu number if present in the item name (e.g. "Magnesiumbisglycinat 300mg")
  const mgMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*mg\b/)
  const ugMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:µg|ug|mcg)\b/)
  const iuMatch = lower.match(/(\d+(?:[.,]\d+)?)\s*(?:iu|ie)\b/)
  const explicitMg = mgMatch ? Number(mgMatch[1].replace(',', '.')) : null
  const explicitUg = ugMatch ? Number(ugMatch[1].replace(',', '.')) : null
  const explicitIu = iuMatch ? Number(iuMatch[1].replace(',', '.')) : null

  if (/magnesium/.test(lower)) {
    detectedSupplement = true
    if (!core.magnesium_mg) {
      // Standard elemental serving ~300 mg (or explicit mg if <= 800 mg; if e.g. 2500mg bisglycinate compound -> ~12% elemental)
      const elementalMg =
        explicitMg && explicitMg > 0
          ? explicitMg <= 800
            ? explicitMg
            : Math.round(explicitMg * 0.12)
          : 300
      core.magnesium_mg = Math.round(elementalMg * toPer100 * 1000) / 1000
    }
    if (/bisglycinat|glycinat/.test(lower) && !extended.glycine_g) {
      // Bisglycinate delivers roughly 7g glycine per 1g elemental Mg
      const estElementalMg = (core.magnesium_mg ?? 0) / toPer100
      const estGlycineG = Math.round(((estElementalMg / 1000) * 6.2) * 100) / 100
      if (estGlycineG > 0) {
        extended.glycine_g = Math.round(estGlycineG * toPer100 * 1000) / 1000
      }
    }
  }

  if (/vitamin\s*d\b|vit\s*d\b|d3\b/.test(lower)) {
    detectedSupplement = true
    if (!core.vitamin_d_ug) {
      const ug =
        explicitUg && explicitUg > 0
          ? explicitUg
          : explicitIu && explicitIu > 0
            ? Math.round((explicitIu / 40) * 10) / 10
            : 50 // 2000 IU standard
      core.vitamin_d_ug = Math.round(ug * toPer100 * 1000) / 1000
    }
  }

  if (/\bzink\b|\bzinc\b/.test(lower)) {
    detectedSupplement = true
    if (!core.zinc_mg) {
      const mg = explicitMg && explicitMg > 0 && explicitMg <= 100 ? explicitMg : 15
      core.zinc_mg = Math.round(mg * toPer100 * 1000) / 1000
    }
  }

  if (/\beisen\b|\biron\b/.test(lower)) {
    detectedSupplement = true
    if (!core.iron_mg) {
      const mg = explicitMg && explicitMg > 0 && explicitMg <= 150 ? explicitMg : 14
      core.iron_mg = Math.round(mg * toPer100 * 1000) / 1000
    }
  }

  if (/vitamin\s*c\b|vit\s*c\b|ascorbin/.test(lower)) {
    detectedSupplement = true
    if (!core.vitamin_c_mg) {
      const mg = explicitMg && explicitMg > 0 ? explicitMg : 500
      core.vitamin_c_mg = Math.round(mg * toPer100 * 1000) / 1000
    }
  }

  if (/vitamin\s*b12\b|\bb12\b|cobalamin/.test(lower)) {
    detectedSupplement = true
    if (!core.vitamin_b12_ug) {
      const ug = explicitUg && explicitUg > 0 ? explicitUg : 50
      core.vitamin_b12_ug = Math.round(ug * toPer100 * 1000) / 1000
    }
  }

  if (/omega[\s-]?3|fischöl|fish\s*oil|algenöl|epa\s*\/?\s*dha/.test(lower)) {
    detectedSupplement = true
    if (!extended.omega3_epa_dha_mg) {
      const mg = explicitMg && explicitMg > 0 ? explicitMg : 1000
      extended.omega3_epa_dha_mg = Math.round(mg * toPer100 * 1000) / 1000
    }
  }

  if (/koffein|caffeine/.test(lower)) {
    detectedSupplement = true
    if (!core.caffeine_mg) {
      const mg = explicitMg && explicitMg > 0 ? explicitMg : 200
      core.caffeine_mg = Math.round(mg * toPer100 * 1000) / 1000
    }
  }

  if (/kreatin|creatin|elektrolyt|electrolyte|vitamin|mineral|selen|jod|ashwagandha|glycin|taurin/.test(lower)) {
    detectedSupplement = true
  }

  return detectedSupplement
}

function sanitizeAiResponse(raw: unknown, lang: AppLanguage): AiFoodResponse {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const reply =
    typeof obj.reply === 'string' && obj.reply.trim()
      ? obj.reply.trim()
      : lang === 'de'
        ? 'Lebensmittel erkannt. Prüfe die Grammzahlen und logge sie mit einem Tipp.'
        : lang === 'ru'
          ? 'Продукты распознаны. Проверь граммы и запиши одним касанием.'
          : lang === 'tr'
            ? 'Besinler algılandı. Gramajı kontrol et ve tek dokunuşla kaydet.'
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
    const serving = servingRaw > 0 ? Math.round(servingRaw * 10) / 10 : undefined

    const gramsRaw = toSafeNum(e.grams)
    const grams = gramsRaw > 0 ? Math.round(gramsRaw * 10) / 10 : serving ?? 100

    // Extract micronutrients:
    // 1) Portion-based "micros" (preferred — scaled accurately by 100 / grams)
    // 2) Fallback: per-100g "microsPer100g" or micro fields embedded in "per100g"
    const coreMicros: AiCoreMicros = {}
    const extMicros: Partial<Record<ExtendedMicroKey, number>> = {}

    if (e.microsPer100g && typeof e.microsPer100g === 'object') {
      const parsed = parseMicroRecord(e.microsPer100g as Record<string, unknown>, 1)
      Object.assign(coreMicros, parsed.core)
      Object.assign(extMicros, parsed.extended)
    }
    if (e.extendedMicrosPer100g && typeof e.extendedMicrosPer100g === 'object') {
      const parsed = parseMicroRecord(e.extendedMicrosPer100g as Record<string, unknown>, 1)
      Object.assign(extMicros, parsed.extended)
    }
    // Check if any micro keys were placed directly inside per100g
    const fromP100 = parseMicroRecord(p100, 1)
    Object.assign(coreMicros, fromP100.core)
    Object.assign(extMicros, fromP100.extended)

    // Portion-based micros override per100g fallbacks because LLMs are far more accurate per serving
    if (e.micros && typeof e.micros === 'object' && grams > 0) {
      const parsedPortion = parseMicroRecord(e.micros as Record<string, unknown>, 100 / grams)
      Object.assign(coreMicros, parsedPortion.core)
      Object.assign(extMicros, parsedPortion.extended)
    }

    const fallbackSupp = applySupplementMicroFallback(name, grams, coreMicros, extMicros)
    const isSupplement = e.isSupplement === true || fallbackSupp

    const confidence: 'verified' | 'estimated' =
      e.confidence === 'verified' ? 'verified' : 'estimated'

    items.push({
      name,
      brand,
      grams,
      serving,
      per100g: { kcal, p, c, f },
      ...(Object.keys(coreMicros).length > 0 ? { microsPer100g: coreMicros } : {}),
      ...(Object.keys(extMicros).length > 0 ? { extendedMicrosPer100g: extMicros } : {}),
      ...(isSupplement ? { isSupplement: true } : {}),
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
  lang: AppLanguage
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
