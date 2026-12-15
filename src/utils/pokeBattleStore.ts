// ============================================================================
// HYPERTROPHY OS — 1v1 Lemurmin Poke / Annoy Battle Store
// Tracks daily & weekly pokes sent to a buddy in localStorage.
// Whoever pokes the other person MORE in the current ISO week earns +5 pts!
// ============================================================================

import type { LemurminLiveSnapshot, PokeCounter } from '../types/lemurmin'

const POKE_SENT_KEY = 'hypertrophy_os_poke_sent_v1'
const MOCK_BUDDY_POKES_KEY = 'hypertrophy_os_mock_buddy_pokes_v1'
const POKE_WINNER_WEEKS_KEY = 'hypertrophy_os_poke_winner_weeks_v1'

export const POKE_WEEKLY_WINNER_BONUS = 5

type PokeStoreMap = Record<string, PokeCounter>

function readPokeMap(): PokeStoreMap {
  try {
    const raw = window.localStorage.getItem(POKE_SENT_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' ? (parsed as PokeStoreMap) : {}
  } catch {
    return {}
  }
}

function writePokeMap(map: PokeStoreMap): void {
  try {
    window.localStorage.setItem(POKE_SENT_KEY, JSON.stringify(map))
  } catch {
    // ignore storage quota errors
  }
}

export function normalizePokeCounter(
  raw: PokeCounter | null | undefined,
  dateKey: string,
  weekKey: string
): PokeCounter {
  if (!raw || typeof raw !== 'object') {
    return { dateKey, todayCount: 0, weekKey, weekCount: 0 }
  }
  const todayCount =
    raw.dateKey === dateKey && typeof raw.todayCount === 'number' && raw.todayCount > 0
      ? Math.round(raw.todayCount)
      : 0
  const weekCount =
    raw.weekKey === weekKey && typeof raw.weekCount === 'number' && raw.weekCount > 0
      ? Math.round(raw.weekCount)
      : 0
  return {
    dateKey,
    todayCount,
    weekKey,
    weekCount: Math.max(weekCount, todayCount),
  }
}

export function readMyPokesSent(targetKey: string, dateKey: string, weekKey: string): PokeCounter {
  const map = readPokeMap()
  return normalizePokeCounter(map[targetKey], dateKey, weekKey)
}

export function incrementMyPoke(targetKey: string, dateKey: string, weekKey: string): PokeCounter {
  const map = readPokeMap()
  const cur = normalizePokeCounter(map[targetKey], dateKey, weekKey)
  const next: PokeCounter = {
    dateKey,
    todayCount: cur.todayCount + 1,
    weekKey,
    weekCount: cur.weekCount + 1,
  }
  map[targetKey] = next
  writePokeMap(map)
  return next
}

export function readBuddyPokesReceived(
  buddySnap: LemurminLiveSnapshot | null | undefined,
  dateKey: string,
  weekKey: string
): PokeCounter {
  return normalizePokeCounter(buddySnap?.pokesSent, dateKey, weekKey)
}

export interface PokeWinnerResult {
  bonusPts: number
  status: 'won' | 'won_by_gym_goal' | 'needs_gym_goal' | 'losing' | 'tied'
}

/**
 * Weekly Poke Battle (+5 pts) with strict Gym-Goal eligibility:
 * - You can ONLY claim +5 pts if you met your own weeklyGymGoal.
 * - If 1st place in pokes did NOT meet their weeklyGymGoal, the +5 pts pass
 *   to 2nd place as long as 2nd place met their weeklyGymGoal.
 */
export function computePokeWinnerBonus(params: {
  myWeekPokes: number
  buddyWeekPokes: number
  myGymGoalMet: boolean
  buddyGymGoalMet: boolean
}): PokeWinnerResult {
  const { myWeekPokes, buddyWeekPokes, myGymGoalMet, buddyGymGoalMet } = params
  if (myWeekPokes === 0 && buddyWeekPokes === 0) {
    return { bonusPts: 0, status: 'tied' }
  }

  if (myWeekPokes > buddyWeekPokes) {
    return myGymGoalMet
      ? { bonusPts: POKE_WEEKLY_WINNER_BONUS, status: 'won' }
      : { bonusPts: 0, status: 'needs_gym_goal' }
  }

  if (buddyWeekPokes > myWeekPokes) {
    if (!buddyGymGoalMet && myGymGoalMet) {
      return { bonusPts: POKE_WEEKLY_WINNER_BONUS, status: 'won_by_gym_goal' }
    }
    return { bonusPts: 0, status: 'losing' }
  }

  // Tie (> 0 pokes each): if only you met your gym goal, you claim it
  if (myGymGoalMet && !buddyGymGoalMet) {
    return { bonusPts: POKE_WEEKLY_WINNER_BONUS, status: 'won_by_gym_goal' }
  }
  return { bonusPts: 0, status: 'tied' }
}

/**
 * Persist current week's winning status so weekly rollover / reload keeps the +5 pts
 * even before the buddy snapshot finishes fetching.
 */
export function syncPokeWinnerWeekCache(weekKey: string, isWinning: boolean): void {
  try {
    const raw = window.localStorage.getItem(POKE_WINNER_WEEKS_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : []
    const set = new Set<string>(
      Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : []
    )
    if (isWinning) {
      set.add(weekKey)
    } else {
      set.delete(weekKey)
    }
    window.localStorage.setItem(POKE_WINNER_WEEKS_KEY, JSON.stringify(Array.from(set)))
  } catch {
    // ignore
  }
}

export function hasWonPokeWeek(weekKey: string): boolean {
  try {
    const raw = window.localStorage.getItem(POKE_WINNER_WEEKS_KEY)
    if (!raw) return false
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) && parsed.includes(weekKey)
  } catch {
    return false
  }
}

// ============================================================================
// Mock Buddy Poke Counter (for instant local testing)
// ============================================================================

export function readMockBuddyPokes(dateKey: string, weekKey: string): PokeCounter {
  try {
    const raw = window.localStorage.getItem(MOCK_BUDDY_POKES_KEY)
    if (!raw) {
      // Friendly default in Mock mode so user immediately sees the battle mechanic
      return { dateKey, todayCount: 3, weekKey, weekCount: 3 }
    }
    return normalizePokeCounter(JSON.parse(raw) as PokeCounter, dateKey, weekKey)
  } catch {
    return { dateKey, todayCount: 3, weekKey, weekCount: 3 }
  }
}

export function addMockBuddyPokes(dateKey: string, weekKey: string, delta: number): PokeCounter {
  const cur = readMockBuddyPokes(dateKey, weekKey)
  const next: PokeCounter = {
    dateKey,
    todayCount: Math.max(0, cur.todayCount + delta),
    weekKey,
    weekCount: Math.max(0, cur.weekCount + delta),
  }
  try {
    window.localStorage.setItem(MOCK_BUDDY_POKES_KEY, JSON.stringify(next))
  } catch {
    // ignore
  }
  return next
}
