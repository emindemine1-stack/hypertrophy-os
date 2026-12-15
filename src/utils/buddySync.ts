// ============================================================================
// HYPERTROPHY OS — Privacy-First 1v1 Buddy Sync Adapter
// Only syncs LemurminLiveSnapshot (~150 bytes). Zero sensitive body/food data.
// Automatically uses Supabase when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
// are configured; otherwise falls back seamlessly to the local Mock Adapter.
// ============================================================================

import type {
  BuddyPairConfig,
  BuddySyncAdapter,
  LemurminAccessory,
  LemurminLiveSnapshot,
  MockBuddyPreset,
} from '../types/lemurmin'
import { normalizeLemurminAccessory, readStoredAccessory } from './lemurminLiveEngine'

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
  return {
    ...snap,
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
  switch (preset) {
    case 'crunchtime':
      return {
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
        activeToday: false,
        updatedAt,
      }
    case 'no_legs':
      return {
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
        activeToday: false,
        updatedAt,
      }
    case 'streak':
      return {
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
        activeToday: true,
        updatedAt,
      }
    case 'pump':
    default:
      return {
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
        activeToday: true,
        updatedAt,
      }
  }
}

// ============================================================================
// Local Mock Adapter (default when no Supabase env vars are configured)
// ============================================================================

const mockAdapter: BuddySyncAdapter = {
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
    // Local mock mode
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
          updated_at: new Date().toISOString(),
        }),
      }).catch(() => undefined)
    },
  }
}

export function getBuddySyncAdapter(): BuddySyncAdapter {
  const env = getSupabaseEnv()
  if (env) return createSupabaseAdapter(env.url, env.anonKey)
  return mockAdapter
}
