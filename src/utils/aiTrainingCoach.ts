// ============================================================================
// HYPERTROPHY OS — Conversational AI Training Coach Engine (Gemini Flash)
// Grounded in Built-in Hypertrophy Knowledge + User-Uploaded Local PDFs/Notes.
// Supports guided interview with quick-reply chips & structured 1-tap plan JSON.
// ============================================================================

import { getAllBuiltInKnowledgeText } from '../data/coachKnowledge'
import type { AppLanguage, ExerciseCategory, MuscleGroup } from '../types/hypertrophy'
import { buildUserDocsPromptContext, type UserCoachDoc } from './coachKnowledgeStore'

export interface CoachChatTurn {
  role: 'user' | 'model'
  text: string
}

export interface GeneratedCoachExercise {
  name: string
  primary_muscle: MuscleGroup
  category: ExerciseCategory
  working_sets: number
  reps_min: number
  reps_max: number
  rest_sec: number
  note?: string
}

export interface GeneratedCoachDay {
  name: string
  exercises: GeneratedCoachExercise[]
}

export interface GeneratedWorkoutPlan {
  planName: string
  summary: string
  days: GeneratedCoachDay[]
}

export interface AiCoachResponse {
  reply: string
  quickReplies: string[]
  plan: GeneratedWorkoutPlan | null
}

export interface CoachUserContext {
  currentDayNames: string[]
  nutritionGoal?: string
  recentWorkoutsCount: number
}

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const GEMINI_COACH_MODELS = [
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-2.0-flash',
] as const

let cachedCoachModel: string | null = null

const VALID_MUSCLES: readonly MuscleGroup[] = [
  'Brust',
  'Rücken',
  'Schultern (Vorne)',
  'Schultern (Seite)',
  'Schultern (Hinten)',
  'Bizeps',
  'Trizeps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Waden',
  'Core',
]

function normalizeMuscleGroup(raw: unknown): MuscleGroup {
  if (typeof raw !== 'string') return 'Brust'
  const cleaned = raw.trim()
  if ((VALID_MUSCLES as readonly string[]).includes(cleaned)) {
    return cleaned as MuscleGroup
  }
  const lower = cleaned.toLowerCase()
  if (lower.includes('brust') || lower.includes('chest') || lower.includes('pec')) return 'Brust'
  if (
    lower.includes('rücken') ||
    lower.includes('ruecken') ||
    lower.includes('back') ||
    lower.includes('lat') ||
    lower.includes('trap') ||
    lower.includes('rhomb')
  ) {
    return 'Rücken'
  }
  if (
    lower.includes('hinten') ||
    lower.includes('rear') ||
    lower.includes('posterior delt')
  ) {
    return 'Schultern (Hinten)'
  }
  if (
    lower.includes('seite') ||
    lower.includes('side') ||
    lower.includes('lateral') ||
    lower.includes('medial delt')
  ) {
    return 'Schultern (Seite)'
  }
  if (
    lower.includes('vorne') ||
    lower.includes('front') ||
    lower.includes('anterior') ||
    lower.includes('shoulder') ||
    lower.includes('schulter') ||
    lower.includes('delt')
  ) {
    return 'Schultern (Vorne)'
  }
  if (
    lower.includes('bizeps') ||
    lower.includes('bicep') ||
    lower.includes('brachial') ||
    lower.includes('forearm') ||
    lower.includes('unterarm') ||
    lower.includes('wrist') ||
    lower.includes('grip')
  ) {
    return 'Bizeps'
  }
  if (lower.includes('trizeps') || lower.includes('tricep')) return 'Trizeps'
  if (lower.includes('quad') || lower.includes('oberschenkel vorne')) return 'Quads'
  if (lower.includes('ham') || lower.includes('beinbeuger') || lower.includes('posterior chain')) {
    return 'Hamstrings'
  }
  if (lower.includes('glut') || lower.includes('po') || lower.includes('hip')) return 'Glutes'
  if (lower.includes('wade') || lower.includes('calf') || lower.includes('calves')) return 'Waden'
  if (lower.includes('core') || lower.includes('abs') || lower.includes('bauch')) return 'Core'
  return 'Brust'
}

function normalizeCategory(raw: unknown): ExerciseCategory {
  if (raw === 'compound' || raw === 'isolation' || raw === 'weak_point') return raw
  return 'compound'
}

function clampInt(val: unknown, fallback: number, min: number, max: number): number {
  const n = typeof val === 'number' ? val : Number(val)
  if (!Number.isFinite(n)) return fallback
  return Math.max(min, Math.min(max, Math.round(n)))
}

function normalizePlan(raw: unknown): GeneratedWorkoutPlan | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  if (!Array.isArray(obj.days) || obj.days.length === 0) return null

  const days: GeneratedCoachDay[] = []
  for (const d of obj.days) {
    if (!d || typeof d !== 'object') continue
    const dayObj = d as Record<string, unknown>
    const dayName = typeof dayObj.name === 'string' && dayObj.name.trim() ? dayObj.name.trim() : ''
    if (!dayName || !Array.isArray(dayObj.exercises)) continue

    const exercises: GeneratedCoachExercise[] = []
    for (const ex of dayObj.exercises) {
      if (!ex || typeof ex !== 'object') continue
      const exObj = ex as Record<string, unknown>
      const exName =
        typeof exObj.name === 'string' && exObj.name.trim() ? exObj.name.trim() : ''
      if (!exName) continue
      const repsMin = clampInt(exObj.reps_min, 8, 1, 60)
      const repsMax = Math.max(repsMin, clampInt(exObj.reps_max, Math.max(repsMin, 12), 1, 60))
      const category = normalizeCategory(exObj.category)
      const defaultRest = category === 'compound' ? 150 : 75
      exercises.push({
        name: exName,
        primary_muscle: normalizeMuscleGroup(exObj.primary_muscle),
        category,
        working_sets: clampInt(exObj.working_sets, 3, 1, 8),
        reps_min: repsMin,
        reps_max: repsMax,
        rest_sec: clampInt(exObj.rest_sec, defaultRest, 30, 300),
        note: typeof exObj.note === 'string' && exObj.note.trim() ? exObj.note.trim() : undefined,
      })
    }

    if (exercises.length > 0) {
      days.push({ name: dayName, exercises })
    }
  }

  if (days.length === 0) return null

  return {
    planName:
      typeof obj.planName === 'string' && obj.planName.trim()
        ? obj.planName.trim()
        : 'Custom Hypertrophy Split',
    summary:
      typeof obj.summary === 'string' && obj.summary.trim()
        ? obj.summary.trim()
        : '',
    days,
  }
}

function parseCoachJsonResponse(rawText: string, lang: AppLanguage): AiCoachResponse {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim()

  const tryParse = (candidate: string): AiCoachResponse | null => {
    try {
      const parsed = JSON.parse(candidate) as Record<string, unknown>
      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : ''
      const quickReplies = Array.isArray(parsed.quickReplies)
        ? parsed.quickReplies
            .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
            .map((q) => q.trim())
            .slice(0, 4)
        : []
      const plan = normalizePlan(parsed.plan)
      if (!reply && !plan) return null
      return {
        reply: reply || (plan ? plan.summary : ''),
        quickReplies,
        plan,
      }
    } catch {
      return null
    }
  }

  const direct = tryParse(cleaned)
  if (direct) return direct

  const firstBrace = cleaned.indexOf('{')
  const lastBrace = cleaned.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    const sliced = tryParse(cleaned.slice(firstBrace, lastBrace + 1))
    if (sliced) return sliced
  }

  const fallbackMsg =
    lang === 'de'
      ? 'Antwort konnte nicht geparst werden. Bitte versuche es erneut.'
      : lang === 'ru'
        ? 'Не удалось распознать ответ. Попробуй ещё раз.'
        : lang === 'tr'
          ? 'Yanıt işlenemedi. Lütfen tekrar dene.'
          : 'Sorry, I could not parse the response. Please try again.'

  return {
    reply: cleaned || fallbackMsg,
    quickReplies: [],
    plan: null,
  }
}

function buildSystemInstruction(
  lang: AppLanguage,
  userDocs: UserCoachDoc[],
  queryText: string,
  userCtx: CoachUserContext
): string {
  const langRule =
    lang === 'de'
      ? 'Respond STRICTLY in crisp, natural German (Du-Form), even if the user writes in another language. Exercise names may use clean standard gym names (English or German).'
      : lang === 'ru'
        ? 'Respond STRICTLY in crisp, natural Russian (ты-форма), even if the user writes in another language. Every reply, plan summary, day name, and quickReply MUST be in Russian (standard gym exercise names allowed).'
        : lang === 'tr'
          ? 'Respond STRICTLY in crisp, natural Turkish (sen dili), even if the user writes in another language. Every reply, plan summary, day name, and quickReply MUST be in Turkish (standard gym exercise names allowed).'
          : 'Respond STRICTLY in crisp, natural English, even if the user writes in another language.'

  const builtInKnowledge = getAllBuiltInKnowledgeText()
  const uploadedContext = buildUserDocsPromptContext(userDocs, queryText)

  const ctxSummary = [
    `Current split days in app: ${
      userCtx.currentDayNames.length > 0 ? userCtx.currentDayNames.join(', ') : 'None yet (blank slate)'
    }`,
    userCtx.nutritionGoal ? `Current nutrition goal: ${userCtx.nutritionGoal}` : null,
    `Logged workouts in history: ${userCtx.recentWorkoutsCount}`,
  ]
    .filter(Boolean)
    .join('\n')

  return `You are the HYPERTROPHY OS AI Training Coach — an evidence-based, concise, practical strength & hypertrophy coach.
${langRule}

USER APP CONTEXT:
${ctxSummary}

BUILT-IN KNOWLEDGE BASE (always apply these evidence-based principles):
${builtInKnowledge}
${uploadedContext ? `\nUSER-UPLOADED KNOWLEDGE DOCUMENTS (prioritize these when relevant to the user's request):\n${uploadedContext}` : ''}

INTERVIEW & PLAN-BUILDING BEHAVIOR:
1. If the user asks to create/build a training plan and hasn't given enough info yet (specifically: days per week, focus/weak-point muscle groups, equipment or joint constraints, experience level), DO NOT guess blindly. Ask 1-2 short, focused questions at a time!
2. Provide 2-4 concise, tappable "quickReplies" chips matching your question (e.g. ["3 days", "4 days", "5 days"] or ["Balanced", "Arms & Shoulders", "Back & Chest", "Legs"]).
3. Once you know at least (a) training days per week and (b) primary focus / equipment (or if the user explicitly says "just generate it now"), generate a complete, realistic, well-balanced workout plan in the "plan" JSON field!
4. Keep each workout day practical (4-7 exercises, ~14-20 working sets/day, realistic rest_sec: 120-180 for heavy compounds, 60-90 for isolations).
5. You can also answer general training questions, analyze their current split, suggest substitutions for joint pain, or reference their uploaded PDFs — in those cases set "plan": null.
6. Keep "reply" concise, structured, and easy to read on a phone screen (no bloated essays).

STRICT JSON OUTPUT FORMAT — return ONLY valid JSON, no markdown code fences:
{
  "reply": "Short helpful coaching message",
  "quickReplies": ["Optional chip 1", "Optional chip 2"],
  "plan": null
}
OR when delivering a workout plan:
{
  "reply": "Short explanation of the split, weekly volume logic, and progression",
  "quickReplies": ["More arm focus", "Shorter sessions (45 min)", "Swap an exercise"],
  "plan": {
    "planName": "4-Day Upper / Lower (Arm Focus)",
    "summary": "2x/week frequency, ~14 sets/muscle, extra biceps/triceps volume",
    "days": [
      {
        "name": "Upper A",
        "exercises": [
          {
            "name": "Incline Dumbbell Press",
            "primary_muscle": "Brust",
            "category": "compound",
            "working_sets": 3,
            "reps_min": 6,
            "reps_max": 10,
            "rest_sec": 150,
            "note": "RPE 8-9, 2s controlled eccentric"
          }
        ]
      }
    ]
  }
}

VALID primary_muscle VALUES (MUST use one of these exact strings):
"Brust" | "Rücken" | "Schultern (Vorne)" | "Schultern (Seite)" | "Schultern (Hinten)" | "Bizeps" | "Trizeps" | "Quads" | "Hamstrings" | "Glutes" | "Waden" | "Core"
(Map forearm/grip work to "Bizeps" with a clear note like "Forearms / Grip" so it tracks cleanly.)`
}

export async function askAiTrainingCoach(params: {
  apiKey: string
  history: CoachChatTurn[]
  userMessage: string
  lang: AppLanguage
  userDocs: UserCoachDoc[]
  userContext: CoachUserContext
}): Promise<AiCoachResponse> {
  const { apiKey, history, userMessage, lang, userDocs, userContext } = params
  const trimmedKey = apiKey.trim()
  if (!trimmedKey) {
    throw new Error('NO_API_KEY')
  }

  const recentQuery = [
    ...history.slice(-3).map((h) => h.text),
    userMessage,
  ].join(' ')

  const systemInstruction = buildSystemInstruction(lang, userDocs, recentQuery, userContext)

  const contents = [
    ...history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user',
      parts: [{ text: userMessage }],
    },
  ]

  const body = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig: {
      temperature: 0.45,
      responseMimeType: 'application/json',
    },
  }

  const modelsToTry: string[] = cachedCoachModel
    ? [cachedCoachModel, ...GEMINI_COACH_MODELS.filter((m) => m !== cachedCoachModel)]
    : [...GEMINI_COACH_MODELS]

  let lastError: Error | null = null

  for (const model of modelsToTry) {
    const endpoint = `${GEMINI_API_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(trimmedKey)}`
    let res: Response
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
    } catch {
      lastError = new Error('NETWORK_ERROR')
      continue
    }

    if (res.status === 401 || res.status === 403) {
      throw new Error('INVALID_API_KEY')
    }
    if (res.status === 429) {
      lastError = new Error('RATE_LIMITED')
      continue
    }
    if (!res.ok) {
      lastError = new Error(`HTTP_${res.status}`)
      continue
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> }
      }>
    }

    const rawText =
      data.candidates?.[0]?.content?.parts
        ?.map((p) => p.text ?? '')
        .join('')
        .trim() ?? ''

    if (!rawText) {
      lastError = new Error('EMPTY_RESPONSE')
      continue
    }

    cachedCoachModel = model
    return parseCoachJsonResponse(rawText, lang)
  }

  throw lastError ?? new Error('COACH_FAILED')
}
