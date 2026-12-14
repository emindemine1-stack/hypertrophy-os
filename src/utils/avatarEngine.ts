import type { AvatarPhysiqueLevel, AvatarState, AvatarWeekHistoryEntry } from '../types/avatar'
import type { WorkoutLog } from '../types/hypertrophy'
import type { FoodLogEntry } from '../types/nutrition'
import type { NutritionContextFlags } from '../types/personal'

// ============================================================================
// HYPERTROPHY OS — Read-Only Avatar Auto-Sync & Week Rollover Engine
// Week runs Mon–Sun (consistent with VolumeOverviewView)
// ============================================================================

function toLocalIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Returns the Monday 00:00:00 (local) of the week containing `date`.
 */
export function getMondayOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const day = d.getDay() // 0 = Sun, 1 = Mon, ... 6 = Sat
  const diff = day === 0 ? -6 : 1 - day
  d.setDate(d.getDate() + diff)
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Returns ISO week string e.g. "2026-W51" for a local Date.
 */
export function getIsoWeekKey(date: Date): string {
  const tmp = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const dayNum = tmp.getUTCDay() || 7
  tmp.setUTCDate(tmp.getUTCDate() + 4 - dayNum)
  const yearStart = new Date(Date.UTC(tmp.getUTCFullYear(), 0, 1))
  const weekNo = Math.ceil(((tmp.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${tmp.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`
}

/**
 * Parses an ISO week key ("2026-W51") back to its local Monday Date.
 */
export function parseIsoWeekToMonday(weekKey: string): Date | null {
  const m = weekKey.match(/^(\d{4})-W(\d{2})$/)
  if (!m) return null
  const year = Number(m[1])
  const week = Number(m[2])
  if (!Number.isFinite(year) || !Number.isFinite(week) || week < 1 || week > 53) return null
  // Jan 4 is always in ISO week 1
  const jan4 = new Date(year, 0, 4)
  const week1Monday = getMondayOfWeek(jan4)
  const target = new Date(week1Monday)
  target.setDate(week1Monday.getDate() + (week - 1) * 7)
  target.setHours(0, 0, 0, 0)
  return target
}

export function createInitialAvatarState(now: Date = new Date()): AvatarState {
  return {
    weeklyGymGoal: 3,
    weeklyFoodGoal: 5,
    physiqueLevel: 3,
    streakWeeks: 0,
    lastEvaluatedWeek: getIsoWeekKey(now),
    history: [],
  }
}

export function isAvatarRecoveryModeActive(flags?: NutritionContextFlags | null): boolean {
  if (!flags) return false
  return Boolean(flags.is_diet_break || flags.is_paused)
}

export interface WeeklyAvatarMetrics {
  weekKey: string
  workoutsCompleted: number
  gymScore: number // 0–60
  ptsPerWorkout: number
  foodDaysHit: number
  foodScore: number // 0–40
  ptsPerFoodDay: number
  totalScore: number // 0–100
  recoveryActive: boolean
  projectedOutcome: 'level_up' | 'hold' | 'decay' | 'protected'
  projectedLevel: AvatarPhysiqueLevel
}

/**
 * Pure read-only computation of Gym Score (max 60), Food Score (max 40),
 * and Total Score (0–100) for the Mon–Sun week starting at `weekMonday`.
 *
 * When `isCurrentWeek` is true, Food Score checks completed past days in the
 * current week (plus today if today already hits >= 90% protein target, so
 * users see live progress without penalizing an unfinished day).
 */
export function computeWeekMetrics(params: {
  weekMonday: Date
  avatar: AvatarState
  workoutHistory: WorkoutLog[]
  foodLogs: FoodLogEntry[]
  dailyProteinTargetG: number
  contextFlags?: NutritionContextFlags | null
  now?: Date
}): WeeklyAvatarMetrics {
  const {
    weekMonday,
    avatar,
    workoutHistory,
    foodLogs,
    dailyProteinTargetG,
    contextFlags,
    now = new Date(),
  } = params

  const mondayMs = weekMonday.getTime()
  const nextMonday = new Date(weekMonday)
  nextMonday.setDate(weekMonday.getDate() + 7)
  const nextMondayMs = nextMonday.getTime()

  const weekKey = getIsoWeekKey(weekMonday)
  const currentWeekKey = getIsoWeekKey(now)
  const todayIso = toLocalIsoDate(now)

  // 1) Gym Score (max 60 pts): completed workouts within Mon–Sun
  const workoutsCompleted = workoutHistory.filter((w) => {
    const ts = w.finished_at ?? w.started_at
    if (ts < mondayMs || ts >= nextMondayMs) return false
    const hasCompletedSet = w.exercises.some((ex) => ex.sets.some((s) => s.completed))
    return Boolean(w.finished_at) || hasCompletedSet
  }).length

  const safeGymGoal = Math.max(1, Math.min(7, avatar.weeklyGymGoal))
  const gymScore = Math.min(60, Math.round((workoutsCompleted / safeGymGoal) * 60))
  const ptsPerWorkout = Math.round((60 / safeGymGoal) * 10) / 10

  // 2) Food Score (max 40 pts, non-shaming):
  // A day counts as a "Hit" if >= 1 meal was logged AND protein >= 90% of daily target.
  const weekDateSet = new Set<string>()
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekMonday)
    d.setDate(weekMonday.getDate() + i)
    const iso = toLocalIsoDate(d)
    // For current week, include completed past days (and today if already hit)
    if (weekKey === currentWeekKey && iso > todayIso) continue
    weekDateSet.add(iso)
  }

  const proteinByDay = new Map<string, { protein: number; meals: number }>()
  for (const entry of foodLogs) {
    if (!weekDateSet.has(entry.date)) continue
    const cur = proteinByDay.get(entry.date) ?? { protein: 0, meals: 0 }
    cur.protein += entry.computed_nutrients.protein_g
    cur.meals += 1
    proteinByDay.set(entry.date, cur)
  }

  const proteinThreshold = Math.max(1, dailyProteinTargetG) * 0.9
  let foodDaysHit = 0
  for (const [dateIso, stats] of proteinByDay.entries()) {
    if (stats.meals < 1) continue
    const isHit = stats.protein >= proteinThreshold
    if (weekKey === currentWeekKey && dateIso === todayIso) {
      // Only count today once the target is actually met (completed past days already checked)
      if (isHit) foodDaysHit += 1
    } else if (isHit) {
      foodDaysHit += 1
    }
  }

  const safeFoodGoal = Math.max(1, Math.min(7, avatar.weeklyFoodGoal))
  const foodScore = Math.min(40, Math.round((foodDaysHit / safeFoodGoal) * 40))
  const ptsPerFoodDay = Math.round((40 / safeFoodGoal) * 10) / 10

  const totalScore = Math.min(100, gymScore + foodScore)
  const recoveryActive = isAvatarRecoveryModeActive(contextFlags)

  let projectedOutcome: WeeklyAvatarMetrics['projectedOutcome']
  let projectedLevel: AvatarPhysiqueLevel = avatar.physiqueLevel

  if (totalScore >= 80) {
    projectedOutcome = 'level_up'
    projectedLevel = Math.min(7, avatar.physiqueLevel + 1) as AvatarPhysiqueLevel
  } else if (recoveryActive) {
    projectedOutcome = 'protected'
    projectedLevel = avatar.physiqueLevel
  } else if (totalScore >= 50) {
    projectedOutcome = 'hold'
    projectedLevel = avatar.physiqueLevel
  } else {
    projectedOutcome = 'decay'
    projectedLevel = Math.max(1, avatar.physiqueLevel - 1) as AvatarPhysiqueLevel
  }

  return {
    weekKey,
    workoutsCompleted,
    gymScore,
    ptsPerWorkout,
    foodDaysHit,
    foodScore,
    ptsPerFoodDay,
    totalScore,
    recoveryActive,
    projectedOutcome,
    projectedLevel,
  }
}

/**
 * Automatic Week Rollover (runs on app mount):
 * If `currentISOWeek !== avatar.lastEvaluatedWeek`, automatically evaluates
 * the previous week once, updates `physiqueLevel`, `streakWeeks`, `history`,
 * and sets `lastEvaluatedWeek = currentISOWeek`.
 */
export function evaluateAvatarWeekRollover(params: {
  avatar: AvatarState
  workoutHistory: WorkoutLog[]
  foodLogs: FoodLogEntry[]
  dailyProteinTargetG: number
  contextFlags?: NutritionContextFlags | null
  now?: Date
}): { nextAvatar: AvatarState; rolledOver: boolean } {
  const {
    avatar,
    workoutHistory,
    foodLogs,
    dailyProteinTargetG,
    contextFlags,
    now = new Date(),
  } = params

  const currentWeekKey = getIsoWeekKey(now)
  if (!avatar.lastEvaluatedWeek) {
    return {
      nextAvatar: { ...avatar, lastEvaluatedWeek: currentWeekKey },
      rolledOver: true,
    }
  }

  if (avatar.lastEvaluatedWeek === currentWeekKey) {
    return { nextAvatar: avatar, rolledOver: false }
  }

  // Evaluate the previous week (lastEvaluatedWeek, or the week immediately before currentWeek)
  const currentMonday = getMondayOfWeek(now)
  const fallbackPrevMonday = new Date(currentMonday)
  fallbackPrevMonday.setDate(currentMonday.getDate() - 7)
  const prevMonday = parseIsoWeekToMonday(avatar.lastEvaluatedWeek) ?? fallbackPrevMonday
  const evalWeekKey = getIsoWeekKey(prevMonday)

  const metrics = computeWeekMetrics({
    weekMonday: prevMonday,
    avatar,
    workoutHistory,
    foodLogs,
    dailyProteinTargetG,
    contextFlags,
    now,
  })

  const recoveryActive = isAvatarRecoveryModeActive(contextFlags)
  let nextLevel: AvatarPhysiqueLevel = avatar.physiqueLevel
  let nextStreak = avatar.streakWeeks

  if (recoveryActive) {
    // Recovery Mode: level decay is paused & streak is protected (still allow level-up if >= 80)
    if (metrics.totalScore >= 80) {
      nextLevel = Math.min(7, avatar.physiqueLevel + 1) as AvatarPhysiqueLevel
      nextStreak = avatar.streakWeeks + 1
    }
  } else if (metrics.totalScore >= 80) {
    nextLevel = Math.min(7, avatar.physiqueLevel + 1) as AvatarPhysiqueLevel
    nextStreak = avatar.streakWeeks + 1
  } else if (metrics.totalScore >= 50) {
    nextLevel = avatar.physiqueLevel
    nextStreak = 0
  } else {
    nextLevel = Math.max(1, avatar.physiqueLevel - 1) as AvatarPhysiqueLevel
    nextStreak = 0
  }

  const entry: AvatarWeekHistoryEntry = {
    week: evalWeekKey,
    score: metrics.totalScore,
    workoutsCompleted: metrics.workoutsCompleted,
    foodDaysHit: metrics.foodDaysHit,
    levelAfter: nextLevel,
    ...(recoveryActive ? { recoveryProtected: true } : {}),
  }

  const dedupedHistory = [
    entry,
    ...avatar.history.filter((h) => h.week !== evalWeekKey),
  ].slice(0, 12)

  return {
    nextAvatar: {
      ...avatar,
      physiqueLevel: nextLevel,
      streakWeeks: nextStreak,
      lastEvaluatedWeek: currentWeekKey,
      history: dedupedHistory,
    },
    rolledOver: true,
  }
}
