// ============================================================================
// HYPERTROPHY OS — Personalized Health & Healthmaxxing Profile Store
// Persists optional AI-derived calorie, goal, hydration & micronutrient
// customizations from onboarding (or later edits) in localStorage.
// ============================================================================

import type { AppLanguage } from '../types/hypertrophy'
import type { NutrientProfile } from '../types/nutrition'
import type { PersonalNutritionGoal } from '../types/personal'

export type CoreMicroKey = keyof Pick<
  NutrientProfile,
  | 'caffeine_mg'
  | 'fiber_g'
  | 'sodium_mg'
  | 'potassium_mg'
  | 'magnesium_mg'
  | 'iron_mg'
  | 'zinc_mg'
  | 'vitamin_d_ug'
  | 'vitamin_b12_ug'
  | 'vitamin_c_mg'
>

export interface LocalizedHealthCopy {
  summary: string
  focusHighlights: string[]
  medicalDisclaimer: string
}

export interface HealthCustomizationProfile {
  /** Free-text health notes entered by the user */
  userNotes: string
  /** Concise 2-3 sentence summary explaining the personalized adjustments */
  summary: string
  /** Daily calorie offset applied on top of baseline target (e.g. +200 for recovery/oncology) */
  kcalDelta: number
  /** Optional safer goal override (e.g. 'maintenance' instead of 'deficit' during illness) */
  recommendedGoal?: PersonalNutritionGoal
  /** Optional protein target hint in g/kg body weight */
  proteinPerKg?: number
  /** Custom daily targets overriding MICRONUTRIENT_TARGETS in Food -> Mikros */
  microTargetOverrides: Partial<Record<CoreMicroKey, number>>
  /** Optional custom daily water target in ml */
  waterTargetMl?: number
  /** Short UI tags highlighting key focus areas */
  focusHighlights: string[]
  /** Responsible medical disclaimer */
  medicalDisclaimer: string
  /** Whether generated via live Gemini Flash or built-in evidence-based engine */
  source: 'gemini' | 'builtin'
  /** Language of top-level summary/highlights/disclaimer */
  lang?: AppLanguage
  /** Cached translations keyed by AppLanguage for instant switching */
  translations?: Partial<Record<AppLanguage, LocalizedHealthCopy>>
  updatedAt: string
}

export const HEALTH_PROFILE_STORAGE_KEY = 'hypertrophy_os_health_profile_v1'

/** Safe physiological bounds so AI or user overrides never set extreme/toxic targets */
export const MICRO_SAFE_BOUNDS: Record<CoreMicroKey, { min: number; max: number }> = {
  caffeine_mg: { min: 0, max: 400 },
  fiber_g: { min: 15, max: 50 },
  sodium_mg: { min: 1200, max: 3500 },
  potassium_mg: { min: 2000, max: 4700 },
  magnesium_mg: { min: 250, max: 550 },
  iron_mg: { min: 8, max: 20 },
  zinc_mg: { min: 8, max: 20 },
  vitamin_d_ug: { min: 15, max: 50 },
  vitamin_b12_ug: { min: 3, max: 12 },
  vitamin_c_mg: { min: 90, max: 500 },
}

export const CORE_MICRO_KEYS = Object.keys(MICRO_SAFE_BOUNDS) as CoreMicroKey[]
const VALID_LANGS: readonly AppLanguage[] = ['en', 'de', 'ru', 'tr']

function isValidLang(v: unknown): v is AppLanguage {
  return typeof v === 'string' && (VALID_LANGS as readonly string[]).includes(v)
}

function sanitizeHighlights(raw: unknown): string[] {
  return Array.isArray(raw)
    ? raw
        .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        .map((x) => x.trim().slice(0, 40))
        .slice(0, 5)
    : []
}

export function clampMicroOverride(key: CoreMicroKey, rawValue: number): number | null {
  if (!Number.isFinite(rawValue)) return null
  const { min, max } = MICRO_SAFE_BOUNDS[key]
  const clamped = Math.max(min, Math.min(max, rawValue))
  return key === 'vitamin_b12_ug' || key === 'iron_mg'
    ? Math.round(clamped * 10) / 10
    : Math.round(clamped)
}

export function sanitizeHealthProfile(
  raw: Partial<HealthCustomizationProfile> | null | undefined
): HealthCustomizationProfile | null {
  if (!raw || typeof raw !== 'object') return null

  const userNotes = typeof raw.userNotes === 'string' ? raw.userNotes.trim().slice(0, 1200) : ''
  const summary = typeof raw.summary === 'string' ? raw.summary.trim().slice(0, 800) : ''
  if (!userNotes && !summary) return null

  const rawDelta = typeof raw.kcalDelta === 'number' && Number.isFinite(raw.kcalDelta) ? raw.kcalDelta : 0
  const kcalDelta = Math.max(-400, Math.min(600, Math.round(rawDelta / 10) * 10))

  const validGoals: PersonalNutritionGoal[] = ['deficit', 'maintenance', 'surplus']
  const recommendedGoal =
    raw.recommendedGoal && validGoals.includes(raw.recommendedGoal)
      ? raw.recommendedGoal
      : undefined

  const proteinPerKg =
    typeof raw.proteinPerKg === 'number' && Number.isFinite(raw.proteinPerKg)
      ? Math.max(1.2, Math.min(2.4, Math.round(raw.proteinPerKg * 10) / 10))
      : undefined

  const microTargetOverrides: Partial<Record<CoreMicroKey, number>> = {}
  if (raw.microTargetOverrides && typeof raw.microTargetOverrides === 'object') {
    for (const key of CORE_MICRO_KEYS) {
      const val = (raw.microTargetOverrides as Record<string, unknown>)[key]
      if (typeof val === 'number') {
        const safe = clampMicroOverride(key, val)
        if (safe !== null) microTargetOverrides[key] = safe
      }
    }
  }

  const waterTargetMl =
    typeof raw.waterTargetMl === 'number' && Number.isFinite(raw.waterTargetMl)
      ? Math.max(1500, Math.min(5000, Math.round(raw.waterTargetMl / 250) * 250))
      : undefined

  const focusHighlights = sanitizeHighlights(raw.focusHighlights)

  const medicalDisclaimer =
    typeof raw.medicalDisclaimer === 'string' && raw.medicalDisclaimer.trim().length > 0
      ? raw.medicalDisclaimer.trim().slice(0, 450)
      : ''

  const lang = isValidLang(raw.lang) ? raw.lang : undefined

  const translations: Partial<Record<AppLanguage, LocalizedHealthCopy>> = {}
  if (raw.translations && typeof raw.translations === 'object') {
    for (const code of VALID_LANGS) {
      const entry = (raw.translations as Record<string, unknown>)[code]
      if (!entry || typeof entry !== 'object') continue
      const obj = entry as Partial<LocalizedHealthCopy>
      const tSummary = typeof obj.summary === 'string' ? obj.summary.trim().slice(0, 800) : ''
      const tHighlights = sanitizeHighlights(obj.focusHighlights)
      const tDisclaimer =
        typeof obj.medicalDisclaimer === 'string' ? obj.medicalDisclaimer.trim().slice(0, 450) : ''
      if (tSummary || tHighlights.length > 0) {
        translations[code] = {
          summary: tSummary || summary,
          focusHighlights: tHighlights,
          medicalDisclaimer: tDisclaimer || medicalDisclaimer,
        }
      }
    }
  }

  if (lang && !translations[lang] && (summary || focusHighlights.length > 0)) {
    translations[lang] = {
      summary,
      focusHighlights,
      medicalDisclaimer,
    }
  }

  return {
    userNotes,
    summary,
    kcalDelta,
    recommendedGoal,
    proteinPerKg,
    microTargetOverrides,
    waterTargetMl,
    focusHighlights,
    medicalDisclaimer,
    source: raw.source === 'gemini' ? 'gemini' : 'builtin',
    ...(lang ? { lang } : {}),
    ...(Object.keys(translations).length > 0 ? { translations } : {}),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  }
}

export function getLocalizedHealthText(
  profile: HealthCustomizationProfile,
  lang: AppLanguage
): LocalizedHealthCopy & { needsTranslation: boolean } {
  const cached = profile.translations?.[lang]
  if (cached) {
    return { ...cached, needsTranslation: false }
  }
  if (profile.lang === lang) {
    return {
      summary: profile.summary,
      focusHighlights: profile.focusHighlights,
      medicalDisclaimer: profile.medicalDisclaimer,
      needsTranslation: false,
    }
  }
  return {
    summary: profile.summary,
    focusHighlights: profile.focusHighlights,
    medicalDisclaimer: profile.medicalDisclaimer,
    needsTranslation: true,
  }
}

export function readHealthProfile(): HealthCustomizationProfile | null {
  try {
    const raw = window.localStorage.getItem(HEALTH_PROFILE_STORAGE_KEY)
    if (!raw) return null
    return sanitizeHealthProfile(JSON.parse(raw) as Partial<HealthCustomizationProfile>)
  } catch {
    return null
  }
}

export const HEALTH_PROFILE_CHANGED_EVENT = 'hypertrophy-health-profile-changed'

export function writeHealthProfile(profile: HealthCustomizationProfile): void {
  try {
    const clean = sanitizeHealthProfile(profile)
    if (!clean) return
    window.localStorage.setItem(HEALTH_PROFILE_STORAGE_KEY, JSON.stringify(clean))
    window.dispatchEvent(new Event(HEALTH_PROFILE_CHANGED_EVENT))
  } catch {
    // ignore storage quota errors
  }
}

export function clearHealthProfile(): void {
  try {
    window.localStorage.removeItem(HEALTH_PROFILE_STORAGE_KEY)
    window.dispatchEvent(new Event(HEALTH_PROFILE_CHANGED_EVENT))
  } catch {
    // ignore
  }
}
