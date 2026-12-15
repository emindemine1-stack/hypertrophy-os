// ============================================================================
// HYPERTROPHY OS — Daily Water / Hydration Tracker Store
// Persists daily water intake (ml) & target in localStorage.
// Auto-calculates sensible target (~35 ml/kg rounded to 250 ml) unless custom.
// ============================================================================

const WATER_STORAGE_KEY = 'hypertrophy_os_water_v1'

export interface WaterTrackerState {
  /** Custom daily target in ml, or null to auto-compute from body weight */
  customTargetMl: number | null
  /** Daily intake in ml keyed by local ISO date YYYY-MM-DD */
  byDateMl: Record<string, number>
}

const DEFAULT_WATER_STATE: WaterTrackerState = {
  customTargetMl: null,
  byDateMl: {},
}

export function computeAutoWaterTargetMl(weightKg?: number): number {
  const validWeight =
    typeof weightKg === 'number' && Number.isFinite(weightKg) && weightKg >= 35 && weightKg <= 220
      ? weightKg
      : 75
  // ~35 ml per kg body weight, rounded cleanly to 250 ml increments (min 2000 ml)
  const raw = Math.round((validWeight * 35) / 250) * 250
  return Math.max(2000, Math.min(6000, raw))
}

export function getEffectiveWaterTargetMl(state: WaterTrackerState, weightKg?: number): number {
  if (
    typeof state.customTargetMl === 'number' &&
    Number.isFinite(state.customTargetMl) &&
    state.customTargetMl >= 500
  ) {
    return Math.round(state.customTargetMl)
  }
  return computeAutoWaterTargetMl(weightKg)
}

export function readWaterState(): WaterTrackerState {
  try {
    const raw = window.localStorage.getItem(WATER_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_WATER_STATE, byDateMl: {} }
    const parsed = JSON.parse(raw) as Partial<WaterTrackerState>
    const customTargetMl =
      typeof parsed.customTargetMl === 'number' &&
      Number.isFinite(parsed.customTargetMl) &&
      parsed.customTargetMl >= 500
        ? Math.round(parsed.customTargetMl)
        : null
    const byDateMl: Record<string, number> = {}
    if (parsed.byDateMl && typeof parsed.byDateMl === 'object') {
      for (const [k, v] of Object.entries(parsed.byDateMl)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          byDateMl[k] = Math.round(v)
        }
      }
    }
    return { customTargetMl, byDateMl }
  } catch {
    return { ...DEFAULT_WATER_STATE, byDateMl: {} }
  }
}

export function writeWaterState(state: WaterTrackerState): void {
  try {
    window.localStorage.setItem(WATER_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota errors
  }
}

export function addWaterToState(
  state: WaterTrackerState,
  dateIso: string,
  deltaMl: number
): WaterTrackerState {
  const current = state.byDateMl[dateIso] ?? 0
  const nextVal = Math.max(0, Math.min(20000, Math.round(current + deltaMl)))
  const next: WaterTrackerState = {
    ...state,
    byDateMl: {
      ...state.byDateMl,
      [dateIso]: nextVal,
    },
  }
  writeWaterState(next)
  return next
}

export function formatLiters(ml: number): string {
  const liters = ml / 1000
  if (liters === 0) return '0 L'
  const fixed = liters % 1 === 0 ? liters.toFixed(0) : Number(liters.toFixed(2)).toString()
  return `${fixed} L`
}

const WATER_NAME_REGEX =
  /\b(wasser|water|mineralwasser|leitungswasser|sprudel|still(?:es)?\s+wasser|sparkling\s+water|tap\s+water|вода|минеральная\s+вода|su|maden\s+suyu|içme\s+suyu)\b/i

/**
 * Returns the ml amount if an AI Food item represents plain/mineral water
 * (near-zero macros + water name), otherwise 0.
 */
export function detectWaterItemMl(item: {
  name: string
  grams: number
  per100g: { kcal: number; p: number; c: number; f: number }
}): number {
  if (!WATER_NAME_REGEX.test(item.name)) return 0
  if (item.per100g.kcal > 8 || item.per100g.p > 0.5 || item.per100g.c > 1.5 || item.per100g.f > 0.5) {
    return 0
  }
  const ml = Math.round(item.grams)
  return ml > 0 ? ml : 0
}
