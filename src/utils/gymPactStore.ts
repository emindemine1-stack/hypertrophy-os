// ============================================================================
// HYPERTROPHY OS — 1v1 "Gym?" Pact State Machine & Local Bonus Persistence
// - 1 pact per local dateKey (YYYY-MM-DD); old pacts auto-expire next day.
// - +10 bonus pts per completed Duo Gym Pact, capped at 2 pacts (+20 pts) / ISO week.
// - Strictly checks workout-only `trainedToday` (never triggered by food logs).
// ============================================================================

import type { BuddySlot, GymPact, GymPactStatus } from '../types/lemurmin'

const COMPLETED_PACTS_KEY = 'hypertrophy_os_completed_gym_pacts_v1'
const MOCK_PACT_KEY = 'hypertrophy_os_mock_gym_pact_v1'
const MOCK_BUDDY_TRAINED_KEY = 'hypertrophy_os_mock_buddy_trained_v1'

export const GYM_PACT_BONUS_PTS = 10
export const GYM_PACT_MAX_WEEKLY_BONUS = 20

const VALID_PACT_STATUSES: readonly GymPactStatus[] = [
  'pending',
  'accepted',
  'declined',
  'completed',
]

export function getLocalDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')}`
}

export function normalizeGymPact(raw: unknown): GymPact | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Partial<GymPact>
  if (
    typeof r.id !== 'string' ||
    typeof r.dateKey !== 'string' ||
    (r.initiatorSlot !== 'a' && r.initiatorSlot !== 'b') ||
    typeof r.status !== 'string' ||
    !(VALID_PACT_STATUSES as readonly string[]).includes(r.status)
  ) {
    return null
  }
  return {
    id: r.id,
    dateKey: r.dateKey,
    initiatorSlot: r.initiatorSlot,
    initiatorName: typeof r.initiatorName === 'string' && r.initiatorName.trim() ? r.initiatorName : 'Buddy',
    status: r.status as GymPactStatus,
    slotATrained: Boolean(r.slotATrained),
    slotBTrained: Boolean(r.slotBTrained),
    bonusPoints:
      typeof r.bonusPoints === 'number' && Number.isFinite(r.bonusPoints) && r.bonusPoints > 0
        ? Math.round(r.bonusPoints)
        : GYM_PACT_BONUS_PTS,
    createdAt: typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
  }
}

export function isPactActiveForDate(pact: GymPact | null | undefined, dateKey: string): pact is GymPact {
  if (!pact) return false
  return pact.dateKey === dateKey && pact.status !== 'declined'
}

export function createGymPact(params: {
  dateKey: string
  initiatorSlot: BuddySlot
  initiatorName: string
  initiatorTrainedToday: boolean
  nowIso?: string
}): GymPact {
  const nowIso = params.nowIso ?? new Date().toISOString()
  return {
    id: `pact_${params.dateKey}_${Date.now().toString(36)}`,
    dateKey: params.dateKey,
    initiatorSlot: params.initiatorSlot,
    initiatorName: params.initiatorName.trim() || 'You',
    status: 'pending',
    slotATrained: params.initiatorSlot === 'a' ? params.initiatorTrainedToday : false,
    slotBTrained: params.initiatorSlot === 'b' ? params.initiatorTrainedToday : false,
    bonusPoints: GYM_PACT_BONUS_PTS,
    createdAt: nowIso,
    updatedAt: nowIso,
  }
}

/**
 * Pure state-machine update: syncs `trainedToday` for `slot` into `pact` and
 * auto-transitions `'accepted'` -> `'completed'` when both slots trained on `dateKey`.
 */
export function evaluateGymPactState(
  pact: GymPact | null,
  slot: BuddySlot,
  trainedToday: boolean,
  dateKey: string,
  nowIso: string = new Date().toISOString()
): { pact: GymPact | null; changed: boolean; justCompleted: boolean } {
  if (!pact || pact.dateKey !== dateKey) {
    return { pact: null, changed: pact !== null, justCompleted: false }
  }
  if (pact.status === 'declined') {
    return { pact: null, changed: true, justCompleted: false }
  }

  const nextSlotA = slot === 'a' ? trainedToday : pact.slotATrained
  const nextSlotB = slot === 'b' ? trainedToday : pact.slotBTrained
  let nextStatus: GymPactStatus = pact.status
  let justCompleted = false

  if (nextStatus === 'accepted' && nextSlotA && nextSlotB) {
    nextStatus = 'completed'
    justCompleted = true
  }

  const changed =
    nextSlotA !== pact.slotATrained ||
    nextSlotB !== pact.slotBTrained ||
    nextStatus !== pact.status

  if (!changed) {
    return { pact, changed: false, justCompleted: false }
  }

  return {
    pact: {
      ...pact,
      slotATrained: nextSlotA,
      slotBTrained: nextSlotB,
      status: nextStatus,
      updatedAt: nowIso,
    },
    changed: true,
    justCompleted,
  }
}

// ============================================================================
// Persisted Completed Gym Pact Dates (localStorage, deduplicated by YYYY-MM-DD)
// ============================================================================

export function readCompletedGymPactDates(): string[] {
  try {
    const raw = window.localStorage.getItem(COMPLETED_PACTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return Array.from(
      new Set(
        parsed.filter((d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d))
      )
    ).sort()
  } catch {
    return []
  }
}

export function recordCompletedGymPactDate(dateKey: string): string[] {
  const existing = readCompletedGymPactDates()
  if (existing.includes(dateKey)) return existing
  const next = [...existing, dateKey].sort()
  try {
    window.localStorage.setItem(COMPLETED_PACTS_KEY, JSON.stringify(next))
  } catch {
    // ignore storage quota errors
  }
  return next
}

export function countCompletedPactsInWeek(completedDates: string[], weekMonday: Date): number {
  const weekDateSet = new Set<string>()
  for (let i = 0; i < 7; i++) {
    const d = new Date(weekMonday)
    d.setDate(weekMonday.getDate() + i)
    weekDateSet.add(getLocalDateKey(d))
  }
  let count = 0
  for (const dk of completedDates) {
    if (weekDateSet.has(dk)) count += 1
  }
  return count
}

export function computeWeeklyDuoBonusPts(completedDates: string[], weekMonday: Date): number {
  const count = countCompletedPactsInWeek(completedDates, weekMonday)
  return Math.min(GYM_PACT_MAX_WEEKLY_BONUS, count * GYM_PACT_BONUS_PTS)
}

// ============================================================================
// Mock Buddy Local Pact Store (for full end-to-end local testing)
// ============================================================================

export function readMockGymPact(dateKey: string): GymPact | null {
  try {
    const raw = window.localStorage.getItem(MOCK_PACT_KEY)
    if (!raw) return null
    const pact = normalizeGymPact(JSON.parse(raw))
    if (!isPactActiveForDate(pact, dateKey)) return null
    return pact
  } catch {
    return null
  }
}

export function writeMockGymPact(pact: GymPact | null): void {
  try {
    if (!pact) {
      window.localStorage.removeItem(MOCK_PACT_KEY)
    } else {
      window.localStorage.setItem(MOCK_PACT_KEY, JSON.stringify(pact))
    }
  } catch {
    // ignore
  }
}

export function readMockBuddyTrainedToday(dateKey: string): boolean | null {
  try {
    const raw = window.localStorage.getItem(MOCK_BUDDY_TRAINED_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as { dateKey?: string; trained?: boolean }
    if (parsed.dateKey !== dateKey) return null
    return typeof parsed.trained === 'boolean' ? parsed.trained : null
  } catch {
    return null
  }
}

export function writeMockBuddyTrainedToday(dateKey: string, trained: boolean | null): void {
  try {
    if (trained === null) {
      window.localStorage.removeItem(MOCK_BUDDY_TRAINED_KEY)
    } else {
      window.localStorage.setItem(MOCK_BUDDY_TRAINED_KEY, JSON.stringify({ dateKey, trained }))
    }
  } catch {
    // ignore
  }
}
