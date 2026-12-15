// ============================================================================
// HYPERTROPHY OS — Privacy-First 1v1 Buddy Sync Adapter
// Only syncs LemurminLiveSnapshot (~150 bytes). Zero sensitive body/food data.
// Automatically uses Supabase when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
// are configured; otherwise falls back seamlessly to the local Mock Adapter.
// ============================================================================

import type {
  BuddyPairConfig,
  BuddySyncAdapter,
  GymPact,
  LemurminAccessory,
  LemurminLiveSnapshot,
  MockBuddyPreset,
} from '../types/lemurmin'
import { getIsoWeekKey } from './avatarEngine'
import {
  createGymPact,
  evaluateGymPactState,
  getLocalDateKey,
  isPactActiveForDate,
  normalizeGymPact,
  readMockBuddyTrainedToday,
  readMockGymPact,
  writeMockGymPact,
} from './gymPactStore'
import { normalizeLemurminAccessory, readStoredAccessory } from './lemurminLiveEngine'
import { readMockBuddyPokes } from './pokeBattleStore'

const BUDDY_CONFIG_KEY = 'hypertrophy_os_buddy_pair_v1'

const DEFAULT_BUDDY_CONFIG: BuddyPairConfig = {
  pairCode: null,
  slot: null,
  mockEnabled: false,
  mockPreset: 'pump',
  showBuddyInScene: true,
  customDisplayName: '',
  cachedBuddySnapshot: null,
}

export function normalizeBuddySnapshot(
  snap: LemurminLiveSnapshot | null | undefined
): LemurminLiveSnapshot | null {
  if (!snap) return null
  const trainedToday =
    typeof snap.trainedToday === 'boolean' ? snap.trainedToday : Boolean(snap.activeToday)
  return {
    ...snap,
    trainedToday,
    accessory: normalizeLemurminAccessory(snap.accessory),
  }
}

export function readBuddyConfig(): BuddyPairConfig {
  try {
    const raw = window.localStorage.getItem(BUDDY_CONFIG_KEY)
    if (!raw) return DEFAULT_BUDDY_CONFIG
    const parsed = JSON.parse(raw) as Partial<BuddyPairConfig>
    return {
      ...DEFAULT_BUDDY_CONFIG,
      ...parsed,
      cachedBuddySnapshot: normalizeBuddySnapshot(parsed.cachedBuddySnapshot),
    }
  } catch {
    return DEFAULT_BUDDY_CONFIG
  }
}

export function writeBuddyConfig(cfg: BuddyPairConfig): void {
  try {
    window.localStorage.setItem(BUDDY_CONFIG_KEY, JSON.stringify(cfg))
  } catch {
    // ignore storage errors
  }
}

export function generatePairCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000)
  return `LEM-${digits}`
}

export function buildMockBuddySnapshot(
  preset: MockBuddyPreset,
  nowMs: number = Date.now(),
  userAccessory: LemurminAccessory = 'none'
): LemurminLiveSnapshot {
  const updatedAt = new Date(nowMs - 12 * 60 * 1000).toISOString()
  const buddyAccessory: LemurminAccessory = userAccessory === 'shades' ? 'headband' : 'shades'
  const dateKey = getLocalDateKey(new Date(nowMs))
  const trainedOverride = readMockBuddyTrainedToday(dateKey)

  let snap: LemurminLiveSnapshot
  switch (preset) {
    case 'crunchtime':
      snap = {
        displayName: 'Alex',
        level: 4,
        weeklyScore: 35,
        streak: 1,
        skyMode: 'storm',
        emote: 'alert',
        props: ['dumbbell'],
        debuffs: [],
        accessory: buddyAccessory,
        statusTag: 'Needs 50 pts to hold',
        trainedToday: false,
        activeToday: false,
        updatedAt,
      }
      break
    case 'no_legs':
      snap = {
        displayName: 'Alex',
        level: 5,
        weeklyScore: 68,
        streak: 3,
        skyMode: 'day',
        emote: 'annoyed',
        props: ['shaker'],
        debuffs: ['no_legs_10d'],
        accessory: buddyAccessory,
        statusTag: 'Debuff: No Legs (10d)',
        trainedToday: false,
        activeToday: false,
        updatedAt,
      }
      break
    case 'streak':
      snap = {
        displayName: 'Alex',
        level: 6,
        weeklyScore: 84,
        streak: 6,
        skyMode: 'night',
        emote: 'none',
        props: ['shaker'],
        debuffs: [],
        accessory: buddyAccessory,
        statusTag: '5d Protein Streak',
        trainedToday: false,
        activeToday: false,
        updatedAt,
      }
      break
    case 'pump':
    default:
      snap = {
        displayName: 'Alex',
        level: 5,
        weeklyScore: 82,
        streak: 4,
        skyMode: 'day',
        emote: 'pump',
        props: ['sweat', 'shaker'],
        debuffs: [],
        accessory: buddyAccessory,
        statusTag: 'Trained today',
        trainedToday: true,
        activeToday: true,
        updatedAt,
      }
      break
  }

  const weekKey = getIsoWeekKey(new Date(nowMs))
  const mockPokes = readMockBuddyPokes(dateKey, weekKey)
  const mockGymGoalMet = preset === 'pump' || preset === 'streak'

  if (trainedOverride !== null) {
    return {
      ...snap,
      trainedToday: trainedOverride,
      activeToday: trainedOverride,
      props: trainedOverride
        ? Array.from(new Set([...snap.props, 'sweat']))
        : snap.props.filter((p) => p !== 'sweat'),
      statusTag: trainedOverride ? 'Trained today' : snap.statusTag === 'Trained today' ? 'Solid' : snap.statusTag,
      pokesSent: mockPokes,
      gymGoalMet: trainedOverride ? true : mockGymGoalMet,
    }
  }
  return {
    ...snap,
    pokesSent: mockPokes,
    gymGoalMet: mockGymGoalMet,
  }
}

// ============================================================================
// Local Mock Adapter (default when no Supabase env vars are configured)
// ============================================================================

export const mockAdapter: BuddySyncAdapter = {
  mode: 'mock',
  async createPair() {
    return { pairCode: generatePairCode(), slot: 'a' }
  },
  async joinPair(pairCode) {
    const clean = pairCode.trim().toUpperCase()
    const cfg = readBuddyConfig()
    return {
      pairCode: clean,
      slot: 'b',
      buddy: buildMockBuddySnapshot(cfg.mockPreset, Date.now(), readStoredAccessory()),
    }
  },
  async pushSnapshot() {
    // Local mock mode — no remote network request
  },
  async fetchBuddySnapshot() {
    const cfg = readBuddyConfig()
    return buildMockBuddySnapshot(cfg.mockPreset, Date.now(), readStoredAccessory())
  },
  async unlinkPair() {
    writeMockGymPact(null)
  },
  async sendGymRequest(_pairCode, slot, initiatorName, trainedToday, dateKey) {
    const pact = createGymPact({
      dateKey,
      initiatorSlot: slot,
      initiatorName,
      initiatorTrainedToday: trainedToday,
    })
    writeMockGymPact(pact)
    return pact
  },
  async respondGymRequest(_pairCode, slot, accept, trainedToday, dateKey) {
    const current = readMockGymPact(dateKey)
    if (!current) return null
    if (!accept) {
      writeMockGymPact(null)
      return null
    }
    const accepted: GymPact = {
      ...current,
      status: 'accepted',
      updatedAt: new Date().toISOString(),
    }
    const evaluated = evaluateGymPactState(accepted, slot, trainedToday, dateKey)
    writeMockGymPact(evaluated.pact)
    return evaluated.pact
  },
  async cancelGymRequest() {
    writeMockGymPact(null)
  },
  async syncGymPactState(_pairCode, slot, trainedToday, dateKey) {
    const current = readMockGymPact(dateKey)
    if (!isPactActiveForDate(current, dateKey)) {
      if (current) writeMockGymPact(null)
      return null
    }
    const cfg = readBuddyConfig()
    const mockBuddy = buildMockBuddySnapshot(cfg.mockPreset, Date.now(), readStoredAccessory())
    const buddySlot = slot === 'a' ? 'b' : 'a'
    const step1 = evaluateGymPactState(current, slot, trainedToday, dateKey)
    const step2 = evaluateGymPactState(step1.pact, buddySlot, mockBuddy.trainedToday, dateKey)
    if (step1.changed || step2.changed) {
      writeMockGymPact(step2.pact)
    }
    return step2.pact
  },
}

// ============================================================================
// Production Supabase REST Adapter (zero extra dependencies)
// Activated automatically when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY exist
// ============================================================================

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const env = import.meta.env as Record<string, string | undefined>
  const url = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '')
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim()
  if (!url || !anonKey) return null
  return { url, anonKey }
}

function createSupabaseAdapter(url: string, anonKey: string): BuddySyncAdapter {
  const isLegacyJwt = anonKey.startsWith('eyJ')
  const headers: Record<string, string> = {
    apikey: anonKey,
    ...(isLegacyJwt ? { Authorization: `Bearer ${anonKey}` } : {}),
    'Content-Type': 'application/json',
  }

  return {
    mode: 'supabase',
    async createPair(mySnapshot) {
      const pairCode = generatePairCode()
      const res = await fetch(`${url}/rest/v1/buddy_pairs`, {
        method: 'POST',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          pair_code: pairCode,
          slot_a_snapshot: mySnapshot,
          updated_at: new Date().toISOString(),
        }),
      })
      if (!res.ok) throw new Error(`Supabase createPair failed (${res.status})`)
      return { pairCode, slot: 'a' }
    },

    async joinPair(rawCode, mySnapshot) {
      const pairCode = rawCode.trim().toUpperCase()
      const getRes = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}&select=slot_a_snapshot,slot_b_snapshot`,
        { headers }
      )
      if (!getRes.ok) throw new Error(`Supabase joinPair lookup failed (${getRes.status})`)
      const rows = (await getRes.json()) as Array<{
        slot_a_snapshot: LemurminLiveSnapshot | null
        slot_b_snapshot: LemurminLiveSnapshot | null
      }>
      if (rows.length === 0) {
        throw new Error('PAIR_NOT_FOUND')
      }
      const patchRes = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=minimal' },
          body: JSON.stringify({
            slot_b_snapshot: mySnapshot,
            updated_at: new Date().toISOString(),
          }),
        }
      )
      if (!patchRes.ok) throw new Error(`Supabase joinPair patch failed (${patchRes.status})`)
      return {
        pairCode,
        slot: 'b',
        buddy: normalizeBuddySnapshot(rows[0].slot_a_snapshot),
      }
    },

    async pushSnapshot(pairCode, slot, mySnapshot) {
      const field = slot === 'a' ? 'slot_a_snapshot' : 'slot_b_snapshot'
      const res = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=minimal' },
          body: JSON.stringify({
            [field]: mySnapshot,
            updated_at: new Date().toISOString(),
          }),
        }
      )
      if (!res.ok) throw new Error(`Supabase pushSnapshot failed (${res.status})`)
    },

    async fetchBuddySnapshot(pairCode, slot) {
      const buddyCol = slot === 'a' ? 'slot_b_snapshot' : 'slot_a_snapshot'
      const res = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}&select=${buddyCol}`,
        { headers }
      )
      if (!res.ok) return null
      const rows = (await res.json()) as Array<Record<string, LemurminLiveSnapshot | null>>
      return normalizeBuddySnapshot(rows[0]?.[buddyCol])
    },

    async unlinkPair(pairCode, slot) {
      const field = slot === 'a' ? 'slot_a_snapshot' : 'slot_b_snapshot'
      await fetch(`${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`, {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          [field]: null,
          active_pact: null,
          updated_at: new Date().toISOString(),
        }),
      }).catch(() => undefined)
    },

    async sendGymRequest(pairCode, slot, initiatorName, trainedToday, dateKey) {
      const pact = createGymPact({
        dateKey,
        initiatorSlot: slot,
        initiatorName,
        initiatorTrainedToday: trainedToday,
      })
      const res = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=minimal' },
          body: JSON.stringify({
            active_pact: pact,
            updated_at: new Date().toISOString(),
          }),
        }
      )
      if (!res.ok) throw new Error(`Supabase sendGymRequest failed (${res.status})`)
      return pact
    },

    async respondGymRequest(pairCode, slot, accept, trainedToday, dateKey) {
      const getRes = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}&select=active_pact`,
        { headers }
      )
      if (!getRes.ok) throw new Error(`Supabase respondGymRequest fetch failed (${getRes.status})`)
      const rows = (await getRes.json()) as Array<{ active_pact?: unknown }>
      const current = normalizeGymPact(rows[0]?.active_pact)
      if (!isPactActiveForDate(current, dateKey)) return null

      let nextPact: GymPact | null = null
      if (accept) {
        const accepted: GymPact = {
          ...current,
          status: 'accepted',
          updatedAt: new Date().toISOString(),
        }
        nextPact = evaluateGymPactState(accepted, slot, trainedToday, dateKey).pact
      }

      const patchRes = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`,
        {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=minimal' },
          body: JSON.stringify({
            active_pact: nextPact,
            updated_at: new Date().toISOString(),
          }),
        }
      )
      if (!patchRes.ok) throw new Error(`Supabase respondGymRequest patch failed (${patchRes.status})`)
      return nextPact
    },

    async cancelGymRequest(pairCode) {
      await fetch(`${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`, {
        method: 'PATCH',
        headers: { ...headers, Prefer: 'return=minimal' },
        body: JSON.stringify({
          active_pact: null,
          updated_at: new Date().toISOString(),
        }),
      }).catch(() => undefined)
    },

    async syncGymPactState(pairCode, slot, trainedToday, dateKey) {
      const getRes = await fetch(
        `${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}&select=active_pact,slot_a_snapshot,slot_b_snapshot`,
        { headers }
      )
      if (!getRes.ok) return null
      const rows = (await getRes.json()) as Array<{
        active_pact?: unknown
        slot_a_snapshot?: LemurminLiveSnapshot | null
        slot_b_snapshot?: LemurminLiveSnapshot | null
      }>
      const row = rows[0]
      if (!row) return null
      const current = normalizeGymPact(row.active_pact)
      if (!isPactActiveForDate(current, dateKey)) {
        return null
      }

      const buddySnap = normalizeBuddySnapshot(
        slot === 'a' ? row.slot_b_snapshot : row.slot_a_snapshot
      )
      const buddySlot = slot === 'a' ? 'b' : 'a'
      const step1 = evaluateGymPactState(current, slot, trainedToday, dateKey)
      // Also incorporate buddy's snapshot trainedToday if same date
      const buddySameDayTrained =
        buddySnap && buddySnap.trainedToday && buddySnap.updatedAt.slice(0, 10) === dateKey
      const step2 = buddySameDayTrained
        ? evaluateGymPactState(step1.pact, buddySlot, true, dateKey)
        : step1

      if (step1.changed || step2.changed) {
        await fetch(`${url}/rest/v1/buddy_pairs?pair_code=eq.${encodeURIComponent(pairCode)}`, {
          method: 'PATCH',
          headers: { ...headers, Prefer: 'return=minimal' },
          body: JSON.stringify({
            active_pact: step2.pact,
            updated_at: new Date().toISOString(),
          }),
        }).catch(() => undefined)
      }
      return step2.pact
    },
  }
}

export function getBuddySyncAdapter(): BuddySyncAdapter {
  const env = getSupabaseEnv()
  if (env) return createSupabaseAdapter(env.url, env.anonKey)
  return mockAdapter
}
