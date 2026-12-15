// ============================================================================
// HYPERTROPHY OS — Multi-Friend Lemurmin Sync Adapter (Privacy-First)
// Uses Supabase `lemur_profiles` when VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY
// are present; gracefully falls back to local demo lookup otherwise.
// Only syncs LemurminLiveSnapshot (~150 bytes). Zero sensitive health/food data.
// ============================================================================

import type {
  FriendEntry,
  FriendsState,
  LemurminAccessory,
  LemurminLiveSnapshot,
} from '../types/lemurmin'
import { normalizeBuddySnapshot } from './buddySync'

const FRIENDS_STORAGE_KEY = 'hypertrophy_os_friends_v1'
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateFriendCode(): string {
  let suffix = ''
  for (let i = 0; i < 4; i++) {
    suffix += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]
  }
  return `LEM-${suffix}`
}

export function normalizeFriendCode(raw: string): string {
  const clean = raw.trim().toUpperCase().replace(/\s+/g, '')
  if (/^[A-Z0-9]{4}$/.test(clean)) return `LEM-${clean}`
  return clean
}

export function readFriendsState(): FriendsState {
  try {
    const raw = window.localStorage.getItem(FRIENDS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<FriendsState>
      const myFriendCode =
        typeof parsed.myFriendCode === 'string' && parsed.myFriendCode.trim().length >= 4
          ? parsed.myFriendCode.trim().toUpperCase()
          : generateFriendCode()
      const friends: FriendEntry[] = Array.isArray(parsed.friends)
        ? parsed.friends
            .filter(
              (f): f is FriendEntry =>
                Boolean(f) && typeof f.friendCode === 'string' && f.friendCode.trim().length >= 4
            )
            .map((f) => ({
              friendCode: normalizeFriendCode(f.friendCode),
              addedAt: typeof f.addedAt === 'string' ? f.addedAt : new Date().toISOString(),
              snapshot: normalizeBuddySnapshot(f.snapshot),
            }))
        : []
      const selectedStageFriendCode =
        typeof parsed.selectedStageFriendCode === 'string' &&
        friends.some((f) => f.friendCode === parsed.selectedStageFriendCode)
          ? parsed.selectedStageFriendCode
          : null

      const state: FriendsState = { myFriendCode, friends, selectedStageFriendCode }
      if (!parsed.myFriendCode) {
        writeFriendsState(state)
      }
      return state
    }
  } catch {
    // ignore storage errors
  }

  const initial: FriendsState = {
    myFriendCode: generateFriendCode(),
    friends: [],
    selectedStageFriendCode: null,
  }
  writeFriendsState(initial)
  return initial
}

export function writeFriendsState(state: FriendsState): void {
  try {
    window.localStorage.setItem(FRIENDS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // ignore storage quota errors
  }
}

function getSupabaseEnv(): { url: string; anonKey: string } | null {
  const env = import.meta.env as Record<string, string | undefined>
  const url = (env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || '')
    .trim()
    .replace(/\/+$/, '')
  const anonKey = (env.VITE_SUPABASE_ANON_KEY || env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim()
  if (!url || !anonKey) return null
  return { url, anonKey }
}

function buildSupabaseHeaders(anonKey: string): Record<string, string> {
  const isLegacyJwt = anonKey.startsWith('eyJ')
  return {
    apikey: anonKey,
    ...(isLegacyJwt ? { Authorization: `Bearer ${anonKey}` } : {}),
    'Content-Type': 'application/json',
  }
}

export function isFriendsCloudEnabled(): boolean {
  return getSupabaseEnv() !== null
}

function buildDemoFriendSnapshot(friendCode: string): LemurminLiveSnapshot {
  const hash = Array.from(friendCode).reduce((acc, ch) => acc + ch.charCodeAt(0), 0)
  const accessories: LemurminAccessory[] = ['shades', 'headband', 'beanie', 'headphones', 'crown', 'cap', 'cowboy', 'wizard', 'halo', 'ninja', 'party']
  const names = ['Alex', 'Milo', 'Lukas', 'Sami', 'Kaan']
  const levels = [2, 3, 4, 5, 6] as const
  const scores = [48, 65, 82, 91, 74]
  const activeToday = hash % 2 === 0

  return {
    displayName: names[hash % names.length],
    level: levels[hash % levels.length],
    weeklyScore: scores[hash % scores.length],
    streak: (hash % 4) + 1,
    skyMode: 'day',
    emote: activeToday ? 'pump' : 'none',
    props: activeToday ? ['sweat', 'shaker'] : ['shaker'],
    debuffs: [],
    accessory: accessories[hash % accessories.length],
    statusTag: activeToday ? 'Trained today' : '3d Protein Streak',
    trainedToday: activeToday,
    activeToday,
    updatedAt: new Date(Date.now() - ((hash % 18) + 2) * 60000).toISOString(),
  }
}

export async function publishMyFriendProfile(
  friendCode: string,
  snapshot: LemurminLiveSnapshot
): Promise<boolean> {
  const env = getSupabaseEnv()
  if (!env) return false

  try {
    const res = await fetch(`${env.url}/rest/v1/lemur_profiles?on_conflict=friend_code`, {
      method: 'POST',
      headers: {
        ...buildSupabaseHeaders(env.anonKey),
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify({
        friend_code: normalizeFriendCode(friendCode),
        snapshot,
        updated_at: new Date().toISOString(),
      }),
    })
    return res.ok
  } catch {
    return false
  }
}

export async function lookupFriendProfile(
  rawCode: string
): Promise<{ friendCode: string; snapshot: LemurminLiveSnapshot }> {
  const friendCode = normalizeFriendCode(rawCode)
  const env = getSupabaseEnv()
  if (!env) {
    return { friendCode, snapshot: buildDemoFriendSnapshot(friendCode) }
  }

  const res = await fetch(
    `${env.url}/rest/v1/lemur_profiles?friend_code=eq.${encodeURIComponent(friendCode)}&select=friend_code,snapshot,updated_at`,
    { headers: buildSupabaseHeaders(env.anonKey) }
  )

  if (!res.ok) {
    if (res.status === 404 || res.status === 401 || res.status === 403) {
      throw new Error('TABLE_NOT_READY')
    }
    throw new Error(`LOOKUP_FAILED_${res.status}`)
  }

  const rows = (await res.json()) as Array<{
    friend_code: string
    snapshot: LemurminLiveSnapshot | null
  }>

  const snap = normalizeBuddySnapshot(rows[0]?.snapshot)
  if (!snap) {
    throw new Error('FRIEND_NOT_FOUND')
  }

  return { friendCode, snapshot: snap }
}

export async function fetchAllFriendProfiles(
  friendCodes: string[]
): Promise<Record<string, LemurminLiveSnapshot>> {
  const cleanCodes = Array.from(new Set(friendCodes.map(normalizeFriendCode))).filter(
    (c) => c.length >= 4
  )
  if (cleanCodes.length === 0) return {}

  const env = getSupabaseEnv()
  if (!env) {
    const out: Record<string, LemurminLiveSnapshot> = {}
    for (const c of cleanCodes) out[c] = buildDemoFriendSnapshot(c)
    return out
  }

  const inList = cleanCodes.map((c) => `"${c.replace(/"/g, '')}"`).join(',')
  const res = await fetch(
    `${env.url}/rest/v1/lemur_profiles?friend_code=in.(${encodeURIComponent(inList)})&select=friend_code,snapshot`,
    { headers: buildSupabaseHeaders(env.anonKey) }
  )

  if (!res.ok) return {}

  const rows = (await res.json()) as Array<{
    friend_code: string
    snapshot: LemurminLiveSnapshot | null
  }>

  const map: Record<string, LemurminLiveSnapshot> = {}
  for (const row of rows) {
    const snap = normalizeBuddySnapshot(row.snapshot)
    if (snap) {
      map[normalizeFriendCode(row.friend_code)] = snap
    }
  }
  return map
}
