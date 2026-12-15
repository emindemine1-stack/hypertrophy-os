// ============================================================================
// HYPERTROPHY OS — Pure Lemurmin Live-State Engine (`computeLemurminState`)
// Computes live sky, buffs/props, debuffs, emote & statusTag continuously
// from local workout/food stores without waiting for Monday rollover.
// ============================================================================

import type { AvatarPhysiqueLevel } from '../types/avatar'
import type { Exercise, WorkoutLog } from '../types/hypertrophy'
import type {
  DebuffType,
  EmoteType,
  LemurminAccessory,
  LemurminLiveInputs,
  LemurminLiveSnapshot,
  PropType,
  SkyMode,
} from '../types/lemurmin'
import type { FoodLogEntry } from '../types/nutrition'
import type { PersonalNutritionGoal } from '../types/personal'
import { getFoodHitCalorieRange } from './avatarEngine'

const DAY_MS = 24 * 60 * 60 * 1000
const ACCESSORY_STORAGE_KEY = 'hypertrophy_os_lemur_accessory_v1'
const VALID_ACCESSORIES: readonly LemurminAccessory[] = [
  'none',
  'shades',
  'headband',
  'beanie',
  'headphones',
  'crown',
]

export function normalizeLemurminAccessory(raw: unknown): LemurminAccessory {
  if (typeof raw === 'string' && (VALID_ACCESSORIES as readonly string[]).includes(raw)) {
    return raw as LemurminAccessory
  }
  return 'none'
}

export function readStoredAccessory(): LemurminAccessory {
  try {
    return normalizeLemurminAccessory(window.localStorage.getItem(ACCESSORY_STORAGE_KEY))
  } catch {
    return 'none'
  }
}

export function writeStoredAccessory(accessory: LemurminAccessory): void {
  try {
    window.localStorage.setItem(ACCESSORY_STORAGE_KEY, accessory)
  } catch {
    // ignore storage errors
  }
}

function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Pure, deterministic state engine implementing exact trigger rules & priorities.
 */
export function computeLemurminState(inputs: LemurminLiveInputs): LemurminLiveSnapshot {
  const {
    displayName,
    level,
    weeklyScore,
    streak,
    accessory = 'none',
    fallbackStatusTag,
    localWeekday,
    localHour,
    trainedToday,
    workoutsLast10d,
    quadSetsLast10d,
    backSetsLast10d,
    consecutiveFoodHits,
    nowIso = new Date().toISOString(),
  } = inputs

  const isWeekend = localWeekday === 0 || localWeekday === 6
  const isCrunchtime = isWeekend && localHour >= 16 && weeklyScore < 50

  // 1) SkyMode
  let skyMode: SkyMode = 'day'
  if (isCrunchtime) {
    skyMode = 'storm'
  } else if (localHour < 6 || localHour >= 20) {
    skyMode = 'night'
  }

  // 2) Debuffs (can coexist with buffs)
  const debuffs: DebuffType[] = []
  if (workoutsLast10d >= 2 && quadSetsLast10d === 0) {
    debuffs.push('no_legs_10d')
  }
  if (workoutsLast10d >= 2 && backSetsLast10d === 0) {
    debuffs.push('no_back_10d')
  }

  // 3) Props (stackable)
  const props: PropType[] = []
  if (isCrunchtime) props.push('dumbbell')
  if (trainedToday) props.push('sweat')
  if (consecutiveFoodHits >= 3) props.push('shaker')

  // 4) Emote & statusTag (strict priority — highest match wins)
  let emote: EmoteType = 'none'
  let statusTag: string = fallbackStatusTag

  if (isCrunchtime) {
    // Prio 1: Crunchtime
    emote = 'alert'
    statusTag = 'Needs 50 pts to hold'
  } else if (debuffs.length > 0) {
    // Prio 2: Imbalance
    emote = 'annoyed'
    if (debuffs.includes('no_legs_10d') && debuffs.includes('no_back_10d')) {
      statusTag = 'Debuff: No Legs & Back'
    } else if (debuffs.includes('no_legs_10d')) {
      statusTag = 'Debuff: No Legs (10d)'
    } else {
      statusTag = 'Debuff: No Back (10d)'
    }
  } else if (trainedToday) {
    // Prio 3: Fresh Pump
    emote = 'pump'
    statusTag = 'Trained today'
  } else if (consecutiveFoodHits >= 3) {
    // Prio 4: Protein Streak
    emote = 'none'
    statusTag = `${consecutiveFoodHits}d Protein Streak`
  } else {
    // Prio 5: Idle
    emote = 'none'
    statusTag = fallbackStatusTag
  }

  return {
    displayName: displayName.trim() || 'You',
    level,
    weeklyScore,
    streak,
    skyMode,
    emote,
    props,
    debuffs,
    accessory: normalizeLemurminAccessory(accessory),
    statusTag,
    trainedToday,
    activeToday: trainedToday,
    updatedAt: nowIso,
  }
}

/**
 * Extracts live activity metrics from existing local workout & food stores
 * and computes the current `LemurminLiveSnapshot`.
 */
export function buildLiveSnapshotFromStores(params: {
  displayName: string
  level: AvatarPhysiqueLevel
  weeklyScore: number
  streak: number
  accessory?: LemurminAccessory
  fallbackStatusTag: string
  workoutHistory: WorkoutLog[]
  activeWorkout?: WorkoutLog | null
  exercises: Exercise[]
  foodLogs: FoodLogEntry[]
  dailyProteinTargetG: number
  dailyKcalTarget: number
  nutritionGoal: PersonalNutritionGoal
  now?: Date
}): LemurminLiveSnapshot {
  const {
    displayName,
    level,
    weeklyScore,
    streak,
    accessory = 'none',
    fallbackStatusTag,
    workoutHistory,
    activeWorkout,
    exercises,
    foodLogs,
    dailyProteinTargetG,
    dailyKcalTarget,
    nutritionGoal,
    now = new Date(),
  } = params

  const nowMs = now.getTime()
  const tenDaysAgoMs = nowMs - 10 * DAY_MS
  const todayIso = toLocalIsoDate(now)

  const exerciseMap = new Map(exercises.map((e) => [e.id, e]))
  const allWorkouts: WorkoutLog[] = [...workoutHistory]
  if (activeWorkout) {
    const hasCompletedSet = activeWorkout.exercises.some((ex) =>
      ex.sets.some((s) => s.set_type === 'working' && s.completed)
    )
    if (hasCompletedSet) allWorkouts.push(activeWorkout)
  }

  let trainedToday = false
  let workoutsLast10d = 0
  let quadSetsLast10d = 0
  let backSetsLast10d = 0

  for (const w of allWorkouts) {
    const ts = w.finished_at ?? w.started_at
    const hasDoneSet = w.exercises.some((ex) =>
      ex.sets.some((s) => s.set_type === 'working' && s.completed)
    )
    if (!w.finished_at && !hasDoneSet) continue

    if (toLocalIsoDate(new Date(ts)) === todayIso) {
      trainedToday = true
    }

    if (ts >= tenDaysAgoMs && ts <= nowMs + DAY_MS) {
      workoutsLast10d += 1
      for (const exLog of w.exercises) {
        const ex = exerciseMap.get(exLog.exercise_id)
        if (!ex) continue
        const doneWorking = exLog.sets.filter((s) => s.set_type === 'working' && s.completed).length
        if (doneWorking <= 0) continue
        if (ex.primary_muscle === 'Quads') {
          quadSetsLast10d += doneWorking
        } else if (ex.primary_muscle === 'Rücken') {
          backSetsLast10d += doneWorking
        }
      }
    }
  }

  // Compute consecutive Food Hit streak (checking today backwards up to 14 days)
  const statsByDay = new Map<string, { protein: number; kcal: number; meals: number }>()
  for (const entry of foodLogs) {
    const cur = statsByDay.get(entry.date) ?? { protein: 0, kcal: 0, meals: 0 }
    cur.protein += entry.computed_nutrients.protein_g
    cur.kcal += entry.computed_nutrients.kcal
    cur.meals += 1
    statsByDay.set(entry.date, cur)
  }

  const proteinThreshold = Math.max(1, dailyProteinTargetG) * 0.9
  const { minPct, maxPct } = getFoodHitCalorieRange(nutritionGoal)
  const hasKcalBudget = Number.isFinite(dailyKcalTarget) && dailyKcalTarget > 0
  const minKcal = hasKcalBudget ? dailyKcalTarget * (minPct / 100) : 0
  const maxKcal = hasKcalBudget ? dailyKcalTarget * (maxPct / 100) : Infinity

  const isFoodHitDate = (iso: string): boolean => {
    const st = statsByDay.get(iso)
    if (!st || st.meals < 1) return false
    const proteinOk = st.protein >= proteinThreshold
    const kcalOk = !hasKcalBudget || (st.kcal >= minKcal && st.kcal <= maxKcal)
    return proteinOk && kcalOk
  }

  let consecutiveFoodHits = 0
  const startOffset = isFoodHitDate(todayIso) ? 0 : 1
  for (let offset = startOffset; offset < 14; offset++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset)
    if (isFoodHitDate(toLocalIsoDate(d))) {
      consecutiveFoodHits += 1
    } else {
      break
    }
  }

  return computeLemurminState({
    displayName,
    level,
    weeklyScore,
    streak,
    accessory,
    fallbackStatusTag,
    localWeekday: now.getDay(),
    localHour: now.getHours(),
    trainedToday,
    workoutsLast10d,
    quadSetsLast10d,
    backSetsLast10d,
    consecutiveFoodHits,
    nowIso: now.toISOString(),
  })
}

export function formatRelativeSyncAge(iso: string, nowMs: number = Date.now()): string {
  const ts = Date.parse(iso)
  if (!Number.isFinite(ts)) return 'just now'
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000))
  if (diffMin < 1) return 'just now'
  if (diffMin < 60) return `${diffMin}m ago`
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) return `${diffH}h ago`
  const diffD = Math.floor(diffH / 24)
  return `${diffD}d ago`
}
