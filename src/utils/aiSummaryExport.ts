import { computeDailyFattyAcids } from '../data/fattyAcids'
import { getTodayIso } from '../data/nutritionSeed'
import type { HypertrophyStoreState } from '../types/hypertrophy'
import { sumDailyNutrients } from './nutritionEngine'

/**
 * Generates a compact, privacy-conscious plain-text summary of the user's current
 * stats, today's nutrition (macros, key micros, fatty acids + O6:O3 ratio), and
 * recent workouts — ready to paste directly into Gemini or any AI assistant.
 */
export function buildAiCoachSummary(store: HypertrophyStoreState): string {
  const today = getTodayIso()
  const nutrition = store.nutrition
  const exp = nutrition?.expenditure
  const todayLogs = (nutrition?.food_logs ?? []).filter((l) => l.date === today)
  const totals = sumDailyNutrients(todayLogs)
  const fats = computeDailyFattyAcids(todayLogs)

  const lines: string[] = [
    `HYPERTROPHY Snapshot (${today})`,
    '',
    '## Body & Energy',
  ]

  if (exp) {
    lines.push(
      `- Trend weight: ${exp.trend_weight_kg} kg (${exp.weekly_rate_kg >= 0 ? '+' : ''}${exp.weekly_rate_kg} kg/week)`,
      `- Adaptive TDEE: ${exp.current_tdee_kcal} kcal/day | Target: ${exp.target_kcal} kcal/day (${exp.target_goal}, ${exp.target_rate_pct_per_week}%/week)`,
      `- Macro targets: ${exp.target_protein_g}g P / ${exp.target_carbs_g}g C / ${exp.target_fat_g}g F`
    )
  }

  lines.push(
    '',
    `## Today's Nutrition (${todayLogs.length} entries)`,
    `- Intake: ${totals.kcal} kcal | ${totals.protein_g}g Protein | ${totals.carbs_g}g Carbs | ${totals.fat_g}g Fat`,
    `- Key Micros: Caffeine ${totals.caffeine_mg ?? 0} mg, Fiber ${totals.fiber_g} g, Potassium ${totals.potassium_mg} mg, Sodium ${totals.sodium_mg} mg, Magnesium ${totals.magnesium_mg} mg, Iron ${totals.iron_mg} mg, Zinc ${totals.zinc_mg} mg, Vit D ${totals.vitamin_d_ug} µg, Vit B12 ${totals.vitamin_b12_ug} µg, Vit C ${totals.vitamin_c_mg} mg`,
    `- Fatty Acids: MUFA ${fats.values.mufa_g} g, PUFA ${fats.values.pufa_g} g, Omega-3 ALA ${fats.values.omega3_ala_g} g, Omega-3 EPA/DHA ${fats.values.omega3_epa_dha_mg} mg, Omega-6 ${fats.values.omega6_g} g${
      fats.omega6To3Ratio !== null ? ` (O6:O3 ${fats.omega6To3Ratio}:1)` : ''
    }`
  )

  const recentWorkouts = [...store.workout_history]
    .sort((a, b) => (b.finished_at ?? b.started_at) - (a.finished_at ?? a.started_at))
    .slice(0, 5)

  lines.push('', `## Training (${store.program.workouts.length} custom days, ${store.workout_history.length} logged sessions)`)
  if (store.program.workouts.length > 0) {
    lines.push(
      `- Split days: ${store.program.workouts.map((w) => `${w.name} (${w.exercises.length} ex)`).join(', ')}`
    )
  }
  if (recentWorkouts.length > 0) {
    lines.push('- Recent sessions:')
    for (const s of recentWorkouts) {
      const dateStr = new Date(s.finished_at ?? s.started_at).toISOString().slice(0, 10)
      const doneSets = s.exercises.reduce(
        (acc, ex) => acc + ex.sets.filter((st) => st.completed).length,
        0
      )
      lines.push(`  • ${dateStr}: ${s.workout_name} (${doneSets} working sets)`)
    }
  }

  return lines.join('\n')
}
