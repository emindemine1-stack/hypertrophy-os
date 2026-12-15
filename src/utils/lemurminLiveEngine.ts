// ============================================================================
// HYPERTROPHY OS — Pure Lemurmin Live-State Engine (`computeLemurminState`)
// Computes live sky, buffs/props, debuffs, emote & statusTag continuously
// from local workout/food stores without waiting for Monday rollover.
// ============================================================================

import { AVATAR_LEVEL_META, getAvatarLevelTitle, type AvatarPhysiqueLevel } from '../types/avatar'
import type { AppLanguage, Exercise, WorkoutLog } from '../types/hypertrophy'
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
  'cap',
  'cowboy',
  'wizard',
  'halo',
  'ninja',
  'party',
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

export function formatRelativeSyncAge(
  iso: string,
  nowMs: number = Date.now(),
  lang: AppLanguage = 'en'
): string {
  const ts = Date.parse(iso)
  const justNow =
    lang === 'de' ? 'gerade eben' : lang === 'ru' ? 'только что' : lang === 'tr' ? 'az önce' : 'just now'
  if (!Number.isFinite(ts)) return justNow
  const diffMin = Math.max(0, Math.floor((nowMs - ts) / 60000))
  if (diffMin < 1) return justNow
  if (diffMin < 60) {
    if (lang === 'de') return `vor ${diffMin}m`
    if (lang === 'ru') return `${diffMin}м назад`
    if (lang === 'tr') return `${diffMin}dk önce`
    return `${diffMin}m ago`
  }
  const diffH = Math.floor(diffMin / 60)
  if (diffH < 24) {
    if (lang === 'de') return `vor ${diffH}h`
    if (lang === 'ru') return `${diffH}ч назад`
    if (lang === 'tr') return `${diffH}sa önce`
    return `${diffH}h ago`
  }
  const diffD = Math.floor(diffH / 24)
  if (lang === 'de') return `vor ${diffD}T`
  if (lang === 'ru') return `${diffD}д назад`
  if (lang === 'tr') return `${diffD}g önce`
  return `${diffD}d ago`
}

export function translateLemurminStatusTag(
  statusTag: string,
  level: AvatarPhysiqueLevel,
  lang: AppLanguage
): string {
  const trimmed = statusTag.trim()
  if (trimmed === 'Needs 50 pts to hold') {
    if (lang === 'de') return 'Braucht 50 Pkt zum Halten'
    if (lang === 'ru') return 'Нужно 50 очк. для удержания'
    if (lang === 'tr') return 'Korumak için 50 puan gerek'
    return trimmed
  }
  if (trimmed === 'Debuff: No Legs & Back') {
    if (lang === 'de') return 'Debuff: Keine Beine & Rücken'
    if (lang === 'ru') return 'Дебафф: без ног и спины'
    if (lang === 'tr') return 'Zayıflama: Bacak ve Sırt yok'
    return trimmed
  }
  if (trimmed === 'Debuff: No Legs (10d)') {
    if (lang === 'de') return 'Debuff: Keine Beine (10T)'
    if (lang === 'ru') return 'Дебафф: без ног (10д)'
    if (lang === 'tr') return 'Zayıflama: Bacak yok (10g)'
    return trimmed
  }
  if (trimmed === 'Debuff: No Back (10d)') {
    if (lang === 'de') return 'Debuff: Kein Rücken (10T)'
    if (lang === 'ru') return 'Дебафф: без спины (10д)'
    if (lang === 'tr') return 'Zayıflama: Sırt yok (10g)'
    return trimmed
  }
  if (trimmed === 'Trained today') {
    if (lang === 'de') return 'Heute trainiert'
    if (lang === 'ru') return 'Тренировка сегодня'
    if (lang === 'tr') return 'Bugün antrenman yapıldı'
    return trimmed
  }
  const streakMatch = trimmed.match(/^(\d+)d Protein Streak$/)
  if (streakMatch) {
    const days = streakMatch[1]
    if (lang === 'de') return `${days}T Protein-Streak`
    if (lang === 'ru') return `${days}д белковый стрик`
    if (lang === 'tr') return `${days}g Protein Serisi`
    return trimmed
  }

  // If statusTag matches any physique level title in any language, return the active language's level title
  const lower = trimmed.toLowerCase()
  for (const meta of Object.values(AVATAR_LEVEL_META)) {
    if (
      meta.titleEn.toLowerCase() === lower ||
      meta.titleDe.toLowerCase() === lower ||
      meta.titleRu.toLowerCase() === lower ||
      meta.titleTr.toLowerCase() === lower
    ) {
      return getAvatarLevelTitle(level, lang)
    }
  }

  return statusTag
}
