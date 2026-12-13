import type {
  Exercise,
  ExerciseLog,
  MacroProfile,
  MuscleGroup,
  Program,
  ReadinessCheck,
  RepFormat,
  SetLog,
  WorkoutLog,
} from '../types/hypertrophy'
import { getEffectiveWorkingSets } from '../data/seedData'

export function parseDecimal(value: string): number | null {
  const cleaned = String(value ?? '').trim().replace(',', '.')
  if (!cleaned || cleaned === '.' || cleaned === '-') return null
  const num = Number(cleaned)
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num * 100) / 100
}

export function formatWeight(value: number): string {
  return (Math.round(value * 100) / 100).toLocaleString('de-DE', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })
}

export function formatInputWeight(value: number): string {
  return String(Math.round(value * 100) / 100)
}

export function formatClock(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec))
  const h = Math.floor(safe / 3600)
  const m = Math.floor((safe % 3600) / 60)
  const s = safe % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Auto -30% dropset weight suggestion rounded cleanly to nearest 0.5 kg */
export function calcDropsetWeight(workingWeight: number): number {
  if (!Number.isFinite(workingWeight) || workingWeight <= 0) return 0
  return Math.max(0.5, Math.round(workingWeight * 0.7 * 2) / 2)
}

/** +2.5% progressive overload suggestion rounded cleanly to nearest 0.5 kg */
export function calcOverloadWeight(currentWeight: number): number {
  if (!Number.isFinite(currentWeight) || currentWeight <= 0) return 0
  const increased = currentWeight * 1.025
  const rounded = Math.round(increased * 2) / 2
  return rounded <= currentWeight ? currentWeight + 0.5 : rounded
}

export interface RpeOption {
  value: number
  label: string
  short: string
  description: string
  zone: 'moderate' | 'hypertrophy' | 'failure' | 'beyond'
}

export const RPE_SCALE: RpeOption[] = [
  { value: 6.0, label: '6.0', short: '4+ RIR', description: 'Locker / Technikfokus', zone: 'moderate' },
  { value: 6.5, label: '6.5', short: '3–4 RIR', description: 'Kontrolliert / Deload', zone: 'moderate' },
  { value: 7.0, label: '7.0', short: '3 RIR', description: 'Deload- & Einstiegssweetspot', zone: 'moderate' },
  { value: 7.5, label: '7.5', short: '2–3 RIR', description: 'Solide Spannung, gute Reserve', zone: 'hypertrophy' },
  { value: 8.0, label: '8.0', short: '2 RIR', description: 'Hypertrophie-Sweetspot', zone: 'hypertrophy' },
  { value: 8.5, label: '8.5', short: '1–2 RIR', description: 'Schwer, sauber kontrolliert', zone: 'hypertrophy' },
  { value: 9.0, label: '9.0', short: '1 RIR', description: 'Sehr schwer, 1 Rep im Tank', zone: 'hypertrophy' },
  { value: 9.5, label: '9.5', short: '0–1 RIR', description: 'Fast am Limit (evtl. noch 1)', zone: 'failure' },
  { value: 10.0, label: '10.0', short: '0 RIR', description: 'Sauberes Muskelversagen', zone: 'failure' },
  { value: 11.0, label: '11.0', short: '+PART', description: 'Über Versagen: Lengthened Partials', zone: 'beyond' },
  { value: 12.0, label: '12.0', short: '+TECH', description: 'Über Versagen: Drop-Set / Myo-Reps', zone: 'beyond' },
  { value: 13.0, label: '13.0', short: 'MAX', description: 'Absolutes Limit: Multi-Drop / Rest-Pause', zone: 'beyond' },
]

export function getRepUnitMeta(format: RepFormat): {
  unitLabel: string
  badge: string
  placeholder: string
} {
  switch (format) {
    case 'hold_sec':
      return { unitLabel: 'SEK', badge: 'HOLD (SEK.)', placeholder: '40' }
    case 'strides':
      return { unitLabel: 'STR', badge: 'STRIDES', placeholder: '14' }
    case 'amrap':
      return { unitLabel: 'AMRAP', badge: 'AMRAP', placeholder: '12+' }
    case 'partials_21s':
      return { unitLabel: '21s', badge: 'PARTIALS 21s', placeholder: '21' }
    case 'fixed':
      return { unitLabel: 'WDH', badge: 'FIXED', placeholder: '8' }
    default:
      return { unitLabel: 'WDH', badge: 'RANGE', placeholder: '8' }
  }
}

/** STRICTLY counts only `working` sets (warmup & feeder sets are excluded!) */
export function countSessionWorkingSets(workout: WorkoutLog): {
  completed: number
  total: number
} {
  let completed = 0
  let total = 0
  for (const ex of workout.exercises) {
    for (const s of ex.sets) {
      if (s.set_type !== 'working') continue
      total += 1
      if (s.completed) completed += 1
    }
  }
  return { completed, total }
}

export function getPreviousWorkingSet(
  history: WorkoutLog[],
  exerciseId: string,
  setIndex: number
): SetLog | null {
  const sorted = [...history].sort((a, b) => (b.finished_at ?? 0) - (a.finished_at ?? 0))
  for (const log of sorted) {
    const ex = log.exercises.find((e) => e.exercise_id === exerciseId)
    if (!ex) continue
    const working = ex.sets.filter((s) => s.set_type === 'working' && s.completed)
    if (working.length === 0) continue
    return working[setIndex - 1] ?? working[working.length - 1] ?? null
  }
  return null
}

export interface ReadinessEvaluation {
  severity: 'ok' | 'caution' | 'warning'
  title: string
  recommendation: string
}

export function evaluateReadiness(check: ReadinessCheck | null): ReadinessEvaluation | null {
  if (!check) return null
  if (check.joint_pain_flag || check.soreness_level === 3) {
    return {
      severity: 'warning',
      title: check.joint_pain_flag
        ? 'Gelenkschmerz / Eingeschränkte ROM aktiv'
        : 'Starker Muskelkater gemeldet',
      recommendation: check.joint_pain_flag
        ? 'Empfehlung: 15–20 Min. gezieltes Warm-up, betroffene Übung per „Übung tauschen“ ersetzen oder heute einen Ruhetag einlegen.'
        : 'Empfehlung: Warm-up auf 15 Min. verlängern, RPE um 1 Stufe senken oder Deload-Modus aktivieren.',
    }
  }
  if (check.sleep_cycles <= 3 || check.soreness_level === 2) {
    return {
      severity: 'caution',
      title:
        check.sleep_cycles <= 3
          ? 'Wenig Schlaf (≤ 3 Zyklen)'
          : 'Moderater Muskelkater',
      recommendation:
        '10–15 Min. Warm-up einplanen und heute strikt im Ziel-RPE bleiben (kein unnötiges Muskelversagen).',
    }
  }
  return {
    severity: 'ok',
    title: 'Hohe Readiness · Voll belastbar',
    recommendation: 'Optimale Ausgangslage für Progressive Overload im Ziel-RPE.',
  }
}

export interface ProgressionAdvice {
  type: 'increase_weight' | 'increase_reps' | 'hold' | 'deload'
  headline: string
  detail: string
}

export function getPostExerciseProgression(
  exLog: ExerciseLog,
  isDeload: boolean
): ProgressionAdvice | null {
  const working = exLog.sets.filter((s) => s.set_type === 'working')
  if (working.length === 0 || !working.every((s) => s.completed)) return null

  const lsrpe = exLog.lsrpe ?? working[working.length - 1]?.lsrpe ?? working[working.length - 1]?.rpe_actual
  if (lsrpe === null) return null

  const lastSet = working[working.length - 1]
  const lastWeight = parseDecimal(lastSet.weight) ?? 0
  const lastReps = parseDecimal(lastSet.reps) ?? 0
  const maxRepsHit = working.every((s) => (parseDecimal(s.reps) ?? 0) >= exLog.target_reps_max)

  if (isDeload) {
    if (lsrpe >= 9.5) {
      return {
        type: 'hold',
        headline: 'Deload-Warnung: Zu nah am Muskelversagen',
        detail: `LSRPE ${lsrpe.toFixed(1)} im Deload! Nächste Einheit Gewicht um 10 % reduzieren und bei RPE ≤ 7,5 bleiben.`,
      }
    }
    return {
      type: 'deload',
      headline: 'Deload-Ziel sauber getroffen',
      detail: `LSRPE ${lsrpe.toFixed(1)} — Systematische Ermüdung erfolgreich abgebaut. Keine Steigerung nötig.`,
    }
  }

  if (lsrpe >= 10.5) {
    return {
      type: 'hold',
      headline: 'Hohe Intensitätstechnik-Ermüdung',
      detail: `LSRPE ${lsrpe.toFixed(1)} — Gewicht (${formatWeight(lastWeight)} kg) nächste Woche konsolidieren und Technik-Qualität sichern.`,
    }
  }

  if (lastWeight > 0 && (lsrpe <= 7.5 || (maxRepsHit && lsrpe <= 8.5))) {
    const nextWeight = calcOverloadWeight(lastWeight)
    return {
      type: 'increase_weight',
      headline: `Double Progression: +2,5 % auf ${formatWeight(nextWeight)} kg`,
      detail: `LSRPE ${lsrpe.toFixed(1)} bei ${lastReps} Wdh. — Du hast klare Reserve. Im nächsten Training auf ${formatWeight(nextWeight)} kg steigern.`,
    }
  }

  if (lsrpe <= 9.0) {
    return {
      type: 'increase_reps',
      headline: 'Double Progression: +1–2 Reps anpeilen',
      detail: `LSRPE ${lsrpe.toFixed(1)} — Gewicht (${formatWeight(lastWeight)} kg) beibehalten und nächstes Mal Richtung ${exLog.target_reps_max} Wdh. pushen.`,
    }
  }

  return {
    type: 'hold',
    headline: 'Gewicht halten & Qualität festigen',
    detail: `LSRPE ${lsrpe.toFixed(1)} — Am oberen Limit. Nächste Session gleiches Gewicht stabil reproduzieren.`,
  }
}

// --- Weekly Muscle Volume & Consecutive-Day Overlap Engine ---

export interface MuscleVolumeRow {
  muscle: MuscleGroup
  directPlanned: number
  indirectPlanned: number
  directCompleted: number
  indirectCompleted: number
  totalPlanned: number
  totalCompleted: number
  targetMin: number
  targetMax: number
}

export interface SplitOverlapWarning {
  muscle: MuscleGroup
  dayA: string
  dayB: string
  detail: string
}

export function computeWeeklyMuscleVolume(
  program: Program,
  exercises: Exercise[],
  activeWorkout: WorkoutLog,
  isDeload: boolean,
  groupFilter: 'all' | 'isolated' | string = 'all'
): MuscleVolumeRow[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const currentWeek =
    program.weeks.find((w) => w.week_number === program.current_week_number) ?? program.weeks[0]

  const map = new Map<MuscleGroup, MuscleVolumeRow>()
  const ensure = (muscle: MuscleGroup): MuscleVolumeRow => {
    let row = map.get(muscle)
    if (!row) {
      const target = currentWeek?.volume_targets[muscle] ?? { min: 6, max: 14 }
      row = {
        muscle,
        directPlanned: 0,
        indirectPlanned: 0,
        directCompleted: 0,
        indirectCompleted: 0,
        totalPlanned: 0,
        totalCompleted: 0,
        targetMin: isDeload ? Math.max(4, Math.round(target.min * 0.8)) : target.min,
        targetMax: isDeload ? Math.max(6, Math.round(target.max * 0.8)) : target.max,
      }
      map.set(muscle, row)
    }
    return row
  }

  const matchesFilter = (groupId: string | null) => {
    if (groupFilter === 'all') return true
    if (groupFilter === 'isolated') return groupId === null
    return groupId === groupFilter
  }

  // 1. Planned working sets across filtered weekly split templates (accounting for Deload -20%)
  for (const wk of program.workouts) {
    if (!matchesFilter(wk.group_id)) continue
    for (const te of wk.exercises) {
      const ex = exMap.get(te.exercise_id)
      if (!ex) continue
      const workingCount = getEffectiveWorkingSets(te.working_sets, isDeload)
      const primary = ensure(ex.primary_muscle)
      primary.directPlanned += workingCount
      for (const sec of ex.secondary_muscles) {
        const sRow = ensure(sec.muscle)
        sRow.indirectPlanned += workingCount * sec.factor
      }
    }
  }

  // 2. Live completed working sets from the current active workout (STRICTLY set_type === 'working')
  const activeTemplate = program.workouts.find((w) => w.id === activeWorkout.workout_template_id)
  if (!activeTemplate || matchesFilter(activeTemplate.group_id)) {
    for (const exLog of activeWorkout.exercises) {
      const ex = exMap.get(exLog.exercise_id)
      if (!ex) continue
      const completedWorking = exLog.sets.filter(
        (s) => s.set_type === 'working' && s.completed
      ).length
      if (completedWorking === 0) continue
      const primary = ensure(ex.primary_muscle)
      primary.directCompleted += completedWorking
      for (const sec of ex.secondary_muscles) {
        const sRow = ensure(sec.muscle)
        sRow.indirectCompleted += completedWorking * sec.factor
      }
    }
  }

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    indirectPlanned: Math.round(r.indirectPlanned * 10) / 10,
    indirectCompleted: Math.round(r.indirectCompleted * 10) / 10,
    totalPlanned: Math.round((r.directPlanned + r.indirectPlanned) * 10) / 10,
    totalCompleted: Math.round((r.directCompleted + r.indirectCompleted) * 10) / 10,
  }))

  return rows.sort((a, b) => b.totalPlanned - a.totalPlanned)
}

export function detectSplitOverlaps(
  program: Program,
  exercises: Exercise[]
): SplitOverlapWarning[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const sortedDays = [...program.workouts].sort((a, b) => a.day_index - b.day_index)
  const warnings: SplitOverlapWarning[] = []

  const getMusclesForWorkout = (wk: Program['workouts'][number]) => {
    const primary = new Set<MuscleGroup>()
    const secondary = new Set<MuscleGroup>()
    for (const te of wk.exercises) {
      const ex = exMap.get(te.exercise_id)
      if (!ex) continue
      primary.add(ex.primary_muscle)
      for (const sec of ex.secondary_muscles) {
        if (sec.factor >= 0.5) secondary.add(sec.muscle)
      }
    }
    return { primary, secondary }
  }

  for (let i = 0; i < sortedDays.length - 1; i++) {
    const a = sortedDays[i]
    const b = sortedDays[i + 1]
    if (b.day_index - a.day_index !== 1) continue

    const mA = getMusclesForWorkout(a)
    const mB = getMusclesForWorkout(b)

    const allA = new Set([...mA.primary, ...mA.secondary])
    for (const muscle of allA) {
      if (mB.primary.has(muscle) || mB.secondary.has(muscle)) {
        const roleA = mA.primary.has(muscle) ? 'Direkt' : 'Indirekt'
        const roleB = mB.primary.has(muscle) ? 'Direkt' : 'Indirekt'
        warnings.push({
          muscle,
          dayA: a.day_label,
          dayB: b.day_label,
          detail: `${muscle} wird an 2 Tagen hintereinander belastet (${a.day_label}: ${roleA} → ${b.day_label}: ${roleB}). Mind. 1 Ruhetag zwischen Ober-/Unterkörper oder RDL-Volumen anpassen.`,
        })
      }
    }
  }

  return warnings
}

// --- Nutrition & Macro Calculator + 10% Plateau Adjustment ---

export interface MacroCalculation {
  bmr: number
  tdee: number
  baseTargetCalories: number
  finalCalories: number
  proteinG: number
  fatG: number
  carbsG: number
  plateauCalorieDelta: number
  plateauExtraSteps: number
  plateauSummary: string | null
}

export function calculateMacros(profile: MacroProfile): MacroCalculation {
  const bmr =
    profile.sex === 'male'
      ? 10 * profile.bodyweight_kg + 6.25 * profile.height_cm - 5 * profile.age + 5
      : 10 * profile.bodyweight_kg + 6.25 * profile.height_cm - 5 * profile.age - 161

  const tdee = Math.round(bmr * profile.activity_factor)
  const goalMultiplier = profile.goal === 'bulk' ? 1.1 : profile.goal === 'cut' ? 0.85 : 1.0
  const baseTargetCalories = Math.round(tdee * goalMultiplier)

  let plateauCalorieDelta = 0
  let plateauExtraSteps = 0
  let plateauSummary: string | null = null

  if (profile.plateau_active) {
    // Evidence-based 10% plateau adjustment split 50/50: 5% Calories + 5% Activity
    const fivePercentKcal = Math.round(baseTargetCalories * 0.05)
    if (profile.goal === 'cut') {
      plateauCalorieDelta = -fivePercentKcal
      plateauExtraSteps = Math.round((fivePercentKcal / 0.045) / 100) * 100 // ~45 kcal per 1000 steps
      plateauSummary = `10-%-Plateau-Split (Diät): -5 % Kalorien (${plateauCalorieDelta} kcal über Carbs) + +5 % Aktivität (~+${plateauExtraSteps.toLocaleString('de-DE')} Schritte/Tag).`
    } else if (profile.goal === 'bulk') {
      plateauCalorieDelta = fivePercentKcal
      plateauExtraSteps = -Math.round((fivePercentKcal / 0.045) / 100) * 100
      plateauSummary = `10-%-Plateau-Split (Aufbau): +5 % Kalorien (+${plateauCalorieDelta} kcal über Carbs) + -5 % unnötige NEAT-Aktivität (mehr Regeneration).`
    } else {
      plateauCalorieDelta = -fivePercentKcal
      plateauExtraSteps = Math.round((fivePercentKcal / 0.045) / 100) * 100
      plateauSummary = `10-%-Recomp-Anpassung: -5 % Kalorien (${plateauCalorieDelta} kcal) + +5 % NEAT (~+${plateauExtraSteps.toLocaleString('de-DE')} Schritte/Tag).`
    }
  }

  const finalCalories = Math.max(1200, baseTargetCalories + plateauCalorieDelta)
  const proteinG = Math.round(profile.bodyweight_kg * profile.protein_per_kg)
  const fatG = Math.round(profile.bodyweight_kg * profile.fat_per_kg)
  const remainingKcal = Math.max(0, finalCalories - proteinG * 4 - fatG * 9)
  const carbsG = Math.round(remainingKcal / 4)

  return {
    bmr: Math.round(bmr),
    tdee,
    baseTargetCalories,
    finalCalories,
    proteinG,
    fatG,
    carbsG,
    plateauCalorieDelta,
    plateauExtraSteps,
    plateauSummary,
  }
}
