import type {
  EnergyExpenditureState,
  ExpenditureGoal,
  ExtendedMicroKey,
  FoodLogEntry,
  NutrientProfile,
  PrepSauceAlternative,
  WeeklyCheckIn,
  WeightLog,
} from '../types/nutrition'

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
const r3 = (n: number) => Math.round(n * 1000) / 1000

export function scaleNutrients(
  per100g: NutrientProfile,
  grams: number,
  prep?: PrepSauceAlternative
): NutrientProfile {
  const f = Math.max(0, grams) / 100
  let scaledExtended: Partial<Record<ExtendedMicroKey, number>> | undefined
  if (per100g.extended_micros) {
    scaledExtended = {}
    for (const [k, v] of Object.entries(per100g.extended_micros) as [
      ExtendedMicroKey,
      number | undefined,
    ][]) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        scaledExtended[k] = r3(v * f)
      }
    }
  }
  return {
    kcal: Math.round(per100g.kcal * f + (prep?.extra_kcal ?? 0)),
    protein_g: r1(per100g.protein_g * f),
    carbs_g: r1(per100g.carbs_g * f + (prep?.extra_carbs_g ?? 0)),
    fat_g: r1(per100g.fat_g * f + (prep?.extra_fat_g ?? 0)),
    fiber_g: r1(per100g.fiber_g * f),
    sodium_mg: Math.round(per100g.sodium_mg * f + (prep?.extra_sodium_mg ?? 0)),
    potassium_mg: Math.round(per100g.potassium_mg * f),
    magnesium_mg: Math.round(per100g.magnesium_mg * f),
    iron_mg: r1(per100g.iron_mg * f),
    zinc_mg: r1(per100g.zinc_mg * f),
    vitamin_d_ug: r1(per100g.vitamin_d_ug * f),
    vitamin_b12_ug: r2(per100g.vitamin_b12_ug * f),
    vitamin_c_mg: r1(per100g.vitamin_c_mg * f),
    caffeine_mg: Math.round((per100g.caffeine_mg ?? 0) * f),
    ...(scaledExtended ? { extended_micros: scaledExtended } : {}),
    data_source: per100g.data_source,
    source_label: per100g.source_label,
  }
}

export function sumDailyNutrients(entries: FoodLogEntry[]): NutrientProfile {
  const acc: NutrientProfile = {
    kcal: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
    sodium_mg: 0,
    potassium_mg: 0,
    magnesium_mg: 0,
    iron_mg: 0,
    zinc_mg: 0,
    vitamin_d_ug: 0,
    vitamin_b12_ug: 0,
    vitamin_c_mg: 0,
    caffeine_mg: 0,
    data_source: 'calculated',
    source_label: 'Tagessumme',
  }
  const accExtended: Partial<Record<ExtendedMicroKey, number>> = {}

  for (const e of entries) {
    const n = e.computed_nutrients
    acc.kcal += n.kcal
    acc.protein_g += n.protein_g
    acc.carbs_g += n.carbs_g
    acc.fat_g += n.fat_g
    acc.fiber_g += n.fiber_g
    acc.sodium_mg += n.sodium_mg
    acc.potassium_mg += n.potassium_mg
    acc.magnesium_mg += n.magnesium_mg
    acc.iron_mg += n.iron_mg
    acc.zinc_mg += n.zinc_mg
    acc.vitamin_d_ug += n.vitamin_d_ug
    acc.vitamin_b12_ug += n.vitamin_b12_ug
    acc.vitamin_c_mg += n.vitamin_c_mg
    acc.caffeine_mg = (acc.caffeine_mg ?? 0) + (n.caffeine_mg ?? 0)
    if (n.extended_micros) {
      for (const [k, v] of Object.entries(n.extended_micros) as [
        ExtendedMicroKey,
        number | undefined,
      ][]) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          accExtended[k] = r3((accExtended[k] ?? 0) + v)
        }
      }
    }
  }

  return {
    ...acc,
    kcal: Math.round(acc.kcal),
    protein_g: r1(acc.protein_g),
    carbs_g: r1(acc.carbs_g),
    fat_g: r1(acc.fat_g),
    fiber_g: r1(acc.fiber_g),
    sodium_mg: Math.round(acc.sodium_mg),
    potassium_mg: Math.round(acc.potassium_mg),
    magnesium_mg: Math.round(acc.magnesium_mg),
    iron_mg: r1(acc.iron_mg),
    zinc_mg: r1(acc.zinc_mg),
    vitamin_d_ug: r1(acc.vitamin_d_ug),
    vitamin_b12_ug: r2(acc.vitamin_b12_ug),
    vitamin_c_mg: r1(acc.vitamin_c_mg),
    caffeine_mg: Math.round(acc.caffeine_mg ?? 0),
    ...(Object.keys(accExtended).length > 0 ? { extended_micros: accExtended } : {}),
  }
}

/**
 * Exponentially Weighted Moving Average (EWMA) for Scale Weight Trend (MacroFactor signal vs noise).
 * Newer weigh-ins carry higher weight (alpha = 0.16) to smooth water/glycogen/sodium noise.
 */
export function recomputeWeightTrends(logs: WeightLog[]): WeightLog[] {
  const sorted = [...logs].sort((a, b) => a.date.localeCompare(b.date))
  if (sorted.length === 0) return []
  const alpha = 0.16
  let runningTrend = sorted[0].scale_weight_kg
  return sorted.map((entry, idx) => {
    runningTrend =
      idx === 0
        ? entry.scale_weight_kg
        : alpha * entry.scale_weight_kg + (1 - alpha) * runningTrend
    return {
      ...entry,
      trend_weight_kg: Math.round(runningTrend * 100) / 100,
    }
  })
}

/**
 * Macro allocation protecting Fat Minimum FIRST (hormone balance),
 * then Protein SECOND (muscle retention), adjusting Carbohydrates primarily.
 */
export function allocateProtectedMacros(
  targetKcal: number,
  trendWeightKg: number
): {
  protein_g: number
  fat_g: number
  carbs_g: number
  fat_floor_protected: boolean
  protein_protected: boolean
} {
  const minFatG = Math.round(trendWeightKg * 0.65) // Hard hormone-balance floor
  const idealFatG = Math.round(trendWeightKg * 0.8)
  const idealProteinG = Math.round(trendWeightKg * 2.1)
  const minProteinG = Math.round(trendWeightKg * 1.9)

  // Step 1: Protect Fat Minimum first
  let fatG = idealFatG
  let proteinG = idealProteinG
  let remainingForCarbs = targetKcal - fatG * 9 - proteinG * 4

  let fatFloorProtected = false
  let proteinProtected = true

  if (remainingForCarbs < 80 * 4) {
    // Tight cut: lower fat down to hormone floor (never below!), keep protein high, adjust carbs
    fatG = minFatG
    fatFloorProtected = true
    remainingForCarbs = targetKcal - fatG * 9 - proteinG * 4

    if (remainingForCarbs < 40 * 4) {
      // Extreme low-calorie cut: hold fat floor, trim protein gently to minProteinG, carbs take remainder
      proteinG = minProteinG
      remainingForCarbs = targetKcal - fatG * 9 - proteinG * 4
    }
  }

  const carbsG = Math.max(20, Math.round(remainingForCarbs / 4))
  return {
    protein_g: proteinG,
    fat_g: fatG,
    carbs_g: carbsG,
    fat_floor_protected: fatFloorProtected,
    protein_protected: proteinProtected,
  }
}

export interface AdaptiveExpenditureInput {
  weightLogs: WeightLog[]
  heightCm: number
  age: number
  sex: 'male' | 'female'
  neatFactor: number
  trainingFactor: number
  targetGoal: ExpenditureGoal
  targetRatePctPerWeek: number
  existingCheckins: WeeklyCheckIn[]
  lastCheckinDate?: string | null
}

/**
 * Deterministic MacroFactor-style Adaptive TDEE Engine:
 * - Baseline = BMR * (neatFactor + trainingFactor) [separate daily NEAT & resistance training]
 * - Once >= 14 days of data exist: TDEE = avgLoggedKcal - (trendWeightDeltaKg * 7700 / spanDays)
 * - Unlogged days are skipped cleanly without penalty (adherence-neutral!)
 */
export function computeAdaptiveExpenditure(
  input: AdaptiveExpenditureInput
): EnergyExpenditureState {
  const trendLogs = recomputeWeightTrends(input.weightLogs)
  const latest = trendLogs[trendLogs.length - 1]
  const trendWeight = latest?.trend_weight_kg ?? 82

  const bmr = Math.round(
    input.sex === 'male'
      ? 10 * trendWeight + 6.25 * input.heightCm - 5 * input.age + 5
      : 10 * trendWeight + 6.25 * input.heightCm - 5 * input.age - 161
  )

  const initialTdee = Math.round(bmr * (input.neatFactor + input.trainingFactor))
  const windowLogs = trendLogs.slice(-21)
  const loggedKcalDays = windowLogs.filter(
    (l) => typeof l.logged_kcal === 'number' && l.logged_kcal > 600
  )
  const dataDaysCount = trendLogs.length
  const isAdaptiveActive = dataDaysCount >= 14 && loggedKcalDays.length >= 10

  let currentTdee = initialTdee
  let weeklyRateKg = 0

  if (windowLogs.length >= 7) {
    const first = windowLogs[0]
    const last = windowLogs[windowLogs.length - 1]
    const spanDays = Math.max(1, windowLogs.length - 1)
    const trendDeltaKg = last.trend_weight_kg - first.trend_weight_kg
    weeklyRateKg = Math.round((trendDeltaKg / spanDays) * 7 * 100) / 100

    if (isAdaptiveActive) {
      const avgIntake =
        loggedKcalDays.reduce((sum, l) => sum + (l.logged_kcal ?? 0), 0) / loggedKcalDays.length
      const dailyStoredEnergyKcal = (trendDeltaKg * 7700) / spanDays
      const rawObservedTdee = Math.round(avgIntake - dailyStoredEnergyKcal)
      // Smoothly damp against extreme spikes while staying responsive
      const clamped = Math.max(initialTdee - 450, Math.min(initialTdee + 500, rawObservedTdee))
      currentTdee = Math.round(initialTdee * 0.25 + clamped * 0.75)
    }
  }

  // Compute daily calorie target from weekly target rate (% bodyweight / week)
  const targetWeeklyKg = trendWeight * (input.targetRatePctPerWeek / 100)
  const dailyDeltaKcal = Math.round((targetWeeklyKg * 7700) / 7)
  const targetKcal = Math.max(1350, Math.round((currentTdee + dailyDeltaKcal) / 5) * 5)
  const sustainedDeficitKcal = Math.max(0, currentTdee - targetKcal)

  const macros = allocateProtectedMacros(targetKcal, trendWeight)

  return {
    initial_bmr_kcal: bmr,
    neat_factor: input.neatFactor,
    training_factor: input.trainingFactor,
    height_cm: input.heightCm,
    age: input.age,
    sex: input.sex,
    current_tdee_kcal: currentTdee,
    trend_weight_kg: trendWeight,
    weekly_rate_kg: weeklyRateKg,
    data_days_count: dataDaysCount,
    is_adaptive_active: isAdaptiveActive,
    sustained_deficit_kcal: sustainedDeficitKcal,
    target_goal: input.targetGoal,
    target_rate_pct_per_week: input.targetRatePctPerWeek,
    target_kcal: targetKcal,
    target_protein_g: macros.protein_g,
    target_fat_g: macros.fat_g,
    target_carbs_g: macros.carbs_g,
    fat_floor_protected: macros.fat_floor_protected,
    protein_protected: macros.protein_protected,
    last_checkin_date: input.lastCheckinDate ?? input.existingCheckins[0]?.date ?? null,
    weekly_checkins: input.existingCheckins,
  }
}

export function createWeeklyCheckIn(
  previous: EnergyExpenditureState,
  weightLogs: WeightLog[],
  todayDate: string
): EnergyExpenditureState {
  const recomputed = computeAdaptiveExpenditure({
    weightLogs,
    heightCm: previous.height_cm,
    age: previous.age,
    sex: previous.sex,
    neatFactor: previous.neat_factor,
    trainingFactor: previous.training_factor,
    targetGoal: previous.target_goal,
    targetRatePctPerWeek: previous.target_rate_pct_per_week,
    existingCheckins: previous.weekly_checkins,
    lastCheckinDate: todayDate,
  })

  const last7 = weightLogs.slice(-7)
  const loggedDaysCount = last7.filter((d) => typeof d.logged_kcal === 'number').length
  const tdeeDelta = recomputed.current_tdee_kcal - previous.current_tdee_kcal

  const checkIn: WeeklyCheckIn = {
    id: `chk_${Date.now().toString(36)}`,
    date: todayDate,
    previous_tdee_kcal: previous.current_tdee_kcal,
    new_tdee_kcal: recomputed.current_tdee_kcal,
    tdee_delta_kcal: tdeeDelta,
    previous_target_kcal: previous.target_kcal,
    new_target_kcal: recomputed.target_kcal,
    trend_weight_kg: recomputed.trend_weight_kg,
    weekly_rate_kg: recomputed.weekly_rate_kg,
    logged_days_count: loggedDaysCount,
    note:
      loggedDaysCount < 7
        ? `Adherence-neutraler Check-in (${loggedDaysCount}/7 Tage geloggt): Keine Nachzahlung, Ziel frisch an deinen echten Trend angepasst.`
        : 'Adherence-neutraler Check-in: Zielkalorien & Makros aus deinem aktuellen Gewichtstrend neu justiert.',
  }

  return {
    ...recomputed,
    last_checkin_date: todayDate,
    weekly_checkins: [checkIn, ...previous.weekly_checkins].slice(0, 12),
  }
}
