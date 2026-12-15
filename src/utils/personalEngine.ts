// ============================================================================
// HYPERTROPHY OS — Personal Tab Logic Engine
// calculateTrendWeight, estimate1RM, shouldPauseCheckIn, evaluateRecoveryDeloadFlag
// ============================================================================

import type { AppLanguage, ReadinessCheck } from '../types/hypertrophy'
import type { ExpenditureGoal, FoodItem, FoodLogEntry, WeightLog } from '../types/nutrition'
import type {
  DailyNeatLevel,
  IntraWorkoutPreset,
  MacroPreference,
  NutritionContextFlags,
  NutritionProfile,
  PersonalNutritionGoal,
  RecoveryLogEntry,
  WeightHistoryPoint,
} from '../types/personal'
import { allocateProtectedMacros } from './nutritionEngine'

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100

/**
 * 1. Exponentially Weighted Moving Average (EWMA) for daily weight history.
 * Smooths water, sodium, and glycogen fluctuations (signal vs. scale noise).
 */
export function calculateTrendWeight(
  entries: Array<{ date: string; weight_kg: number }>,
  alpha = 0.16
): WeightHistoryPoint[] {
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date))
  if (sorted.length === 0) return []

  let trend = sorted[0].weight_kg
  return sorted.map((entry, idx) => {
    trend = idx === 0 ? entry.weight_kg : alpha * entry.weight_kg + (1 - alpha) * trend
    return {
      date: entry.date,
      weight_kg: r2(entry.weight_kg),
      trend_weight: r2(trend),
    }
  })
}

/**
 * 2. Conservative 1RM Calculator from heavy sets (<= 6 reps) or AMRAP sets.
 * Uses an Epley / Brzycki blend so athletes never need risky 1RM max attempts.
 */
export interface OneRepMaxEstimate {
  e1rm_kg: number
  is_heavy_zone: boolean
  method_note: string
  zones: Array<{ pct: number; kg: number; reps_hint: string }>
}

export function estimate1RM(weightKg: number, reps: number): OneRepMaxEstimate {
  const safeWeight = Math.max(0, weightKg)
  const safeReps = Math.max(1, Math.min(20, Math.round(reps)))

  let raw = safeWeight
  if (safeReps > 1) {
    const epley = safeWeight * (1 + safeReps / 30)
    const brzycki = safeReps < 37 ? safeWeight * (36 / (37 - safeReps)) : epley
    // Heavy sets <= 6 reps favor Brzycki/Epley 50:50; higher AMRAP reps lean toward Epley
    raw = safeReps <= 6 ? (epley + brzycki) / 2 : epley * 0.7 + brzycki * 0.3
  }

  // Round to nearest 0.5 kg for practical gym plate loading
  const e1rm = Math.round(raw * 2) / 2
  const isHeavy = safeReps <= 6

  return {
    e1rm_kg: e1rm,
    is_heavy_zone: isHeavy,
    method_note: isHeavy
      ? `Präzise Schätzung aus schwerem Satz (${safeReps} Wdh. ≤ 6) — kein riskanter 1RM-Test nötig.`
      : `AMRAP-Schätzung (${safeReps} Wdh.) — für maximale Genauigkeit idealerweise ≤ 6 Wdh. nutzen.`,
    zones: [
      { pct: 90, kg: Math.round(e1rm * 0.9 * 2) / 2, reps_hint: '3–4 Wdh.' },
      { pct: 85, kg: Math.round(e1rm * 0.85 * 2) / 2, reps_hint: '5–6 Wdh.' },
      { pct: 80, kg: Math.round(e1rm * 0.8 * 2) / 2, reps_hint: '7–8 Wdh.' },
      { pct: 75, kg: Math.round(e1rm * 0.75 * 2) / 2, reps_hint: '9–10 Wdh.' },
      { pct: 70, kg: Math.round(e1rm * 0.7 * 2) / 2, reps_hint: '11–13 Wdh.' },
    ],
  }
}

/**
 * 3. Determines whether weekly Adaptive TDEE check-ins should pause (1–2 weeks)
 * due to creatine loading, major carb/diet shifts, diet breaks, or vacation/illness.
 */
export interface CheckInPauseStatus {
  paused: boolean
  reason: string | null
  days_remaining: number | null
  resume_date: string | null
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T00:00:00Z`).getTime()
  const b = new Date(`${toIso}T00:00:00Z`).getTime()
  return Math.floor((b - a) / (24 * 60 * 60 * 1000))
}

function addDaysIso(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function shouldPauseCheckIn(
  flags: NutritionContextFlags,
  todayIso: string,
  lang: AppLanguage = 'en'
): CheckInPauseStatus {
  if (flags.is_paused) {
    return {
      paused: true,
      reason:
        lang === 'de'
          ? 'Urlaub / Krankheit aktiv — Check-ins neutral pausiert, kein Datenverlust.'
          : lang === 'ru'
            ? 'Отпуск / болезнь активны — чекины нейтрально приостановлены без потери данных.'
            : lang === 'tr'
              ? 'Tatil / hastalık aktif — kontroller veri kaybı olmadan nötr olarak duraklatıldı.'
              : 'Vacation / illness active — check-ins paused neutrally with zero data loss.',
      days_remaining: null,
      resume_date: null,
    }
  }

  if (flags.is_diet_break) {
    return {
      paused: true,
      reason:
        lang === 'de'
          ? 'Diet Break aktiv — Ziel vorübergehend auf Erhalt, Check-ins pausiert.'
          : lang === 'ru'
            ? 'Перерыв в диете активен — временное поддержание, чекины на паузе.'
            : lang === 'tr'
              ? 'Diyet molası aktif — geçici koruma modu, kontroller duraklatıldı.'
              : 'Diet break active — target temporarily at maintenance, check-ins paused.',
      days_remaining: null,
      resume_date: null,
    }
  }

  const PAUSE_WINDOW_DAYS = 14

  if (flags.creatine_started_at) {
    const elapsed = diffDaysIso(flags.creatine_started_at, todayIso)
    if (elapsed >= 0 && elapsed < PAUSE_WINDOW_DAYS) {
      const rem = PAUSE_WINDOW_DAYS - elapsed
      return {
        paused: true,
        reason:
          lang === 'de'
            ? `Kreatin-Start (${flags.creatine_started_at}): Check-in für ${rem} Tage pausiert, damit intrazelluläres Wasser den TDEE nicht verzerrt.`
            : lang === 'ru'
              ? `Старт креатина (${flags.creatine_started_at}): чекин на паузе на ${rem} дн., чтобы задержка воды не искажала TDEE.`
              : lang === 'tr'
                ? `Kreatin başlangıcı (${flags.creatine_started_at}): su tutulumunun TDEE’yi bozmaması için kontrol ${rem} gün duraklatıldı.`
                : `Creatine start (${flags.creatine_started_at}): check-in paused for ${rem} days so intracellular water does not skew TDEE.`,
        days_remaining: rem,
        resume_date: addDaysIso(flags.creatine_started_at, PAUSE_WINDOW_DAYS),
      }
    }
  }

  if (flags.carb_shift_at) {
    const elapsed = diffDaysIso(flags.carb_shift_at, todayIso)
    if (elapsed >= 0 && elapsed < PAUSE_WINDOW_DAYS) {
      const rem = PAUSE_WINDOW_DAYS - elapsed
      return {
        paused: true,
        reason:
          lang === 'de'
            ? `Carb-/Diätwechsel (${flags.carb_shift_at}): Check-in für ${rem} Tage pausiert (Glykogen- & Wasser-Stabilisierung).`
            : lang === 'ru'
              ? `Смена углеводов / диеты (${flags.carb_shift_at}): чекин на паузе на ${rem} дн. (стабилизация гликогена и воды).`
              : lang === 'tr'
                ? `Karbonhidrat / diyet değişimi (${flags.carb_shift_at}): glikojen ve su dengesi için kontrol ${rem} gün duraklatıldı.`
                : `Carb / diet shift (${flags.carb_shift_at}): check-in paused for ${rem} days (glycogen & water stabilization).`,
        days_remaining: rem,
        resume_date: addDaysIso(flags.carb_shift_at, PAUSE_WINDOW_DAYS),
      }
    }
  }

  return {
    paused: false,
    reason: null,
    days_remaining: null,
    resume_date: null,
  }
}

/**
 * 4. Cross-module Smart Recovery & Deload Radar.
 * Links Sleep Cycles (target 5 = 7.5h), Stress, Resting HR, Soreness/Joints,
 * Active Workout Readiness, AND Sustained Calorie Deficit from the Food Tracker.
 */
export interface RecoveryDeloadEvaluation {
  status: 'optimal' | 'caution' | 'deload_recommended'
  headline: string
  summary: string
  suggest_deload: boolean
  suggest_liss_cardio: boolean
  liss_note: string | null
  deficit_note: string | null
  avg_sleep_cycles: number
  avg_stress: number
  avg_soreness_joint: number
  rhr_delta_bpm: number | null
}

export function evaluateRecoveryDeloadFlag(
  history: RecoveryLogEntry[],
  baselineRhrBpm: number,
  sustainedDeficitKcal: number,
  activeReadiness: ReadinessCheck | null
): RecoveryDeloadEvaluation {
  const recent = [...history]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5)

  const avgSleep =
    recent.length > 0
      ? r1(recent.reduce((s, r) => s + r.sleep_cycles, 0) / recent.length)
      : 5.0
  const avgStress =
    recent.length > 0
      ? r1(recent.reduce((s, r) => s + r.stress_level, 0) / recent.length)
      : 2.0
  const avgSoreness =
    recent.length > 0
      ? r1(recent.reduce((s, r) => s + r.soreness_joint_score, 0) / recent.length)
      : 2.0

  const rhrLogs = recent.filter(
    (r) => typeof r.resting_heart_rate === 'number' && r.resting_heart_rate > 30
  )
  const latestRhr = rhrLogs.length > 0 ? (rhrLogs[0].resting_heart_rate ?? null) : null
  const rhrDelta = latestRhr !== null ? Math.round(latestRhr - baselineRhrBpm) : null

  const consecutiveHighSoreness =
    recent.slice(0, 3).filter((r) => r.soreness_joint_score >= 4).length >= 2 ||
    activeReadiness?.joint_pain_flag === true

  const poorSleepTrend = avgSleep <= 3.9 || activeReadiness?.sleep_cycles === 3
  const highStressOrRhr = avgStress >= 3.8 || (rhrDelta !== null && rhrDelta >= 5)

  const suggestDeload =
    (consecutiveHighSoreness && (poorSleepTrend || highStressOrRhr)) ||
    avgSoreness >= 4.0 ||
    (activeReadiness?.joint_pain_flag === true && activeReadiness.soreness_level === 3)

  const suggestLiss = highStressOrRhr || (rhrDelta !== null && rhrDelta >= 4) || avgStress >= 3.5

  const lissNote = suggestLiss
    ? 'Erhöhte kardiovaskuläre/zentrale Ermüdung: 2–3× 35–40 Min. lockeres LISS-Cardio (zügiges Gehen an freien Tagen) fördert Parasympathikus & Durchblutung.'
    : 'Präventiv-Basis: 2–3× 35–40 Min. lockeres Gehen (LISS) an freien Tagen unterstützt die Regeneration zwischen schweren Hypertrophie-Sessions.'

  const deficitNote =
    sustainedDeficitKcal >= 450
      ? `Food-Tracker-Kontext: Anhaltendes Defizit von ca. −${sustainedDeficitKcal} kcal/Tag bremst die Erholung. Nutze Intra-Workout-Carbs und vermeide unnötiges Muskelversagen.`
      : null

  if (suggestDeload) {
    return {
      status: 'deload_recommended',
      headline: 'Deload-Radar: Entlastungswoche empfohlen (-20 % Volumen)',
      summary:
        'Anhaltender Muskelkater/Gelenkstress kombiniert mit reduzierter Erholung. Empfehlung: Deload-Modus aktivieren (-20 % Working Sets, kein Muskelversagen, Ziel RPE ≤ 7,5).',
      suggest_deload: true,
      suggest_liss_cardio: suggestLiss,
      liss_note: lissNote,
      deficit_note: deficitNote,
      avg_sleep_cycles: avgSleep,
      avg_stress: avgStress,
      avg_soreness_joint: avgSoreness,
      rhr_delta_bpm: rhrDelta,
    }
  }

  if (poorSleepTrend || highStressOrRhr || sustainedDeficitKcal >= 450 || avgSoreness >= 3.2) {
    return {
      status: 'caution',
      headline: 'Regeneration leicht gedämpft — Autoregulation nutzen',
      summary:
        avgSleep < 4.5
          ? `Schlafschnitt bei ${avgSleep} Zyklen (Ziel: 5 Zyklen / 7,5 h). Halte RPE strikt im Zielbereich und plane heute 1–2 Min. extra Warm-up ein.`
          : 'Erhöhte Gesamtlast erkannt — Volumen halten, aber keine zusätzlichen Intensitätstechniken über RPE 9,5 erzwingen.',
      suggest_deload: false,
      suggest_liss_cardio: suggestLiss,
      liss_note: lissNote,
      deficit_note: deficitNote,
      avg_sleep_cycles: avgSleep,
      avg_stress: avgStress,
      avg_soreness_joint: avgSoreness,
      rhr_delta_bpm: rhrDelta,
    }
  }

  return {
    status: 'optimal',
    headline: 'Grünes Licht für Progressive Overload',
    summary: `Schlaf (${avgSleep} Zyklen), Stress (${avgStress}/5) und Gelenkstatus (${avgSoreness}/5) sind stabil — optimale Basis für neue Reps oder +2,5 % Last.`,
    suggest_deload: false,
    suggest_liss_cardio: false,
    liss_note: lissNote,
    deficit_note: deficitNote,
    avg_sleep_cycles: avgSleep,
    avg_stress: avgStress,
    avg_soreness_joint: avgSoreness,
    rhr_delta_bpm: rhrDelta,
  }
}

// --- Mapping Helpers between Personal Tab (Single Source of Truth) and Food/TDEE Engine ---

export function neatLevelToFactor(level: DailyNeatLevel): number {
  switch (level) {
    case 'low':
      return 1.22
    case 'moderate':
      return 1.32
    case 'high':
      return 1.44
    case 'very_high':
      return 1.56
  }
}

export function trainingFreqToFactor(daysPerWeek: number): number {
  const clamped = Math.max(1, Math.min(7, daysPerWeek))
  return r2(0.08 + clamped * 0.038)
}

export function personalGoalToExpenditureGoal(goal: PersonalNutritionGoal): ExpenditureGoal {
  if (goal === 'deficit') return 'cut'
  if (goal === 'surplus') return 'bulk'
  return 'maintain'
}

export function expenditureGoalToPersonalGoal(goal: ExpenditureGoal): PersonalNutritionGoal {
  if (goal === 'cut') return 'deficit'
  if (goal === 'bulk') return 'surplus'
  return 'maintenance'
}

/**
 * Computes daily macros respecting Coached vs Collaborative mode AND protecting
 * Fat minimum FIRST (hormone balance) and Protein SECOND (muscle retention) in cuts.
 */
export function computeProfileMacros(
  profile: NutritionProfile,
  targetKcal: number,
  trendWeightKg: number
): {
  protein_g: number
  fat_g: number
  carbs_g: number
  fat_floor_protected: boolean
  protein_protected: boolean
} {
  const minFatG = Math.round(trendWeightKg * 0.65)
  const minProteinG = Math.round(trendWeightKg * 1.85)

  if (profile.coaching_mode === 'collaborative') {
    const fatG = Math.max(minFatG, Math.round(profile.collaborative_macros.fat_g))
    const proteinG = Math.max(minProteinG, Math.round(profile.collaborative_macros.protein_g))
    const remainingKcal = targetKcal - fatG * 9 - proteinG * 4
    const carbsG = Math.max(20, Math.round(remainingKcal / 4))
    return {
      protein_g: proteinG,
      fat_g: fatG,
      carbs_g: carbsG,
      fat_floor_protected: profile.collaborative_macros.fat_g <= minFatG,
      protein_protected: true,
    }
  }

  // Coached mode: start from protected baseline and adjust fat/carb split by preference
  const base = allocateProtectedMacros(targetKcal, trendWeightKg)
  const pref: MacroPreference = profile.macro_preference
  if (base.fat_floor_protected || pref === 'balanced') {
    return base
  }

  if (pref === 'high_carb') {
    const fatG = Math.max(minFatG, Math.round(trendWeightKg * 0.7))
    const rem = targetKcal - fatG * 9 - base.protein_g * 4
    return {
      protein_g: base.protein_g,
      fat_g: fatG,
      carbs_g: Math.max(20, Math.round(rem / 4)),
      fat_floor_protected: fatG <= minFatG,
      protein_protected: true,
    }
  }

  // lower_carb
  const fatG = Math.round(trendWeightKg * 1.0)
  const rem = targetKcal - fatG * 9 - base.protein_g * 4
  return {
    protein_g: base.protein_g,
    fat_g: fatG,
    carbs_g: Math.max(20, Math.round(rem / 4)),
    fat_floor_protected: false,
    protein_protected: true,
  }
}

/**
 * Generates 14–30 days of historical Habits Backfill weight + calorie logs
 * so the Adaptive TDEE engine can immediately compute an accurate expenditure baseline.
 */
export function generateHabitsBackfill(
  daysCount: number,
  startWeightKg: number,
  endWeightKg: number,
  avgDailyKcal: number,
  todayIso: string
): WeightLog[] {
  const days = Math.max(14, Math.min(30, Math.round(daysCount)))
  const raw: Array<{ date: string; weight_kg: number; kcal: number }> = []

  for (let i = days - 1; i >= 0; i--) {
    const progress = days > 1 ? (days - 1 - i) / (days - 1) : 1
    const baseW = startWeightKg + (endWeightKg - startWeightKg) * progress
    // Realistic small daily water wave (+/- 0.25 kg) deterministic by index
    const wave = Math.sin(i * 1.35) * 0.22
    const w = r2(baseW + wave)
    const kcalWave = Math.round(Math.cos(i * 0.9) * 65)
    raw.push({
      date: addDaysIso(todayIso, -i),
      weight_kg: w,
      kcal: Math.max(1200, Math.round(avgDailyKcal + kcalWave)),
    })
  }

  const withTrends = calculateTrendWeight(raw)
  return withTrends.map((pt, idx) => ({
    id: `wl_bf_${pt.date}`,
    date: pt.date,
    scale_weight_kg: pt.weight_kg,
    trend_weight_kg: pt.trend_weight,
    logged_kcal: raw[idx].kcal,
    timestamp: new Date(`${pt.date}T08:00:00Z`).getTime(),
  }))
}

/**
 * Converts the user's configured IntraWorkoutPreset into a FoodItem & FoodLogEntry
 * for 1-Tap insertion into today's Food Log (Single Source of Truth).
 */
export function buildIntraPresetFood(preset: IntraWorkoutPreset): {
  foodItem: FoodItem
  totalKcal: number
  totalGrams: number
} {
  const totalGrams = Math.max(1, Math.round(preset.eaas_g + preset.carbs_g))
  const totalKcal = Math.round(preset.eaas_g * 4 + preset.carbs_g * 4)
  const scaleTo100 = 100 / totalGrams

  const foodItem: FoodItem = {
    id: 'preset_intra_workout',
    name: `${preset.name} (${preset.eaas_g} g EAAs + ${preset.carbs_g} g Carbs)`,
    brand: 'Personal Tab Preset',
    default_grams: totalGrams,
    serving_hint: `1 Shaker (${totalGrams} g)`,
    cached_at: Date.now(),
    nutrients_per_100g: {
      kcal: Math.round(totalKcal * scaleTo100),
      protein_g: r1(preset.eaas_g * scaleTo100),
      carbs_g: r1(preset.carbs_g * scaleTo100),
      fat_g: 0,
      fiber_g: 0,
      sodium_mg: Math.round(preset.sodium_mg * scaleTo100),
      potassium_mg: Math.round(preset.potassium_mg * scaleTo100),
      magnesium_mg: Math.round(preset.magnesium_mg * scaleTo100),
      iron_mg: 0,
      zinc_mg: 0,
      vitamin_d_ug: 0,
      vitamin_b12_ug: 0,
      vitamin_c_mg: 0,
      data_source: 'calculated',
      source_label: 'Personal Tab Intra-Preset',
    },
  }

  return { foodItem, totalKcal, totalGrams }
}

export function createIntraLogEntry(
  preset: IntraWorkoutPreset,
  todayIso: string
): { entry: FoodLogEntry; foodItem: FoodItem } {
  const { foodItem, totalKcal, totalGrams } = buildIntraPresetFood(preset)
  const entry: FoodLogEntry = {
    id: `fl_intra_${Date.now().toString(36)}`,
    date: todayIso,
    timestamp: Date.now(),
    meal_slot: 'intra_workout',
    food_item_id: foodItem.id,
    name: foodItem.name,
    grams: totalGrams,
    input_mode: 'preset',
    computed_nutrients: {
      kcal: totalKcal,
      protein_g: r1(preset.eaas_g),
      carbs_g: r1(preset.carbs_g),
      fat_g: 0,
      fiber_g: 0,
      sodium_mg: Math.round(preset.sodium_mg),
      potassium_mg: Math.round(preset.potassium_mg),
      magnesium_mg: Math.round(preset.magnesium_mg),
      iron_mg: 0,
      zinc_mg: 0,
      vitamin_d_ug: 0,
      vitamin_b12_ug: 0,
      vitamin_c_mg: 0,
      data_source: 'calculated',
      source_label: 'Personal Tab Intra-Preset',
    },
  }
  return { entry, foodItem }
}
