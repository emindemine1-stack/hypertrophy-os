// ============================================================================
// HYPERTROPHY OS — Lemurmin Live-State & 1v1 Buddy Sync Schema
// Privacy-First: ONLY LemurminLiveSnapshot (~150 bytes) is ever synced.
// NEVER includes weight, calories, macros, TDEE, or raw workout/food logs.
// ============================================================================

import type { AvatarPhysiqueLevel } from './avatar'

export type SkyMode = 'day' | 'night' | 'storm'
export type EmoteType = 'alert' | 'annoyed' | 'pump' | 'none'
export type PropType = 'shaker' | 'dumbbell' | 'sweat'
export type DebuffType = 'no_legs_10d' | 'no_back_10d'
export type LemurminAccessory =
  | 'none'
  | 'shades'
  | 'headband'
  | 'beanie'
  | 'headphones'
  | 'crown'

export interface LemurminLiveSnapshot {
  displayName: string
  level: AvatarPhysiqueLevel
  weeklyScore: number
  streak: number
  skyMode: SkyMode
  emote: EmoteType
  props: PropType[]
  debuffs: DebuffType[]
  accessory: LemurminAccessory
  statusTag: string
  activeToday: boolean
  updatedAt: string // ISO
}

export interface LemurminLiveInputs {
  displayName: string
  level: AvatarPhysiqueLevel
  weeklyScore: number
  streak: number
  accessory?: LemurminAccessory
  fallbackStatusTag: string
  /** Local weekday: 0 = Sun, 1 = Mon ... 6 = Sat */
  localWeekday: number
  /** Local hour: 0..23 */
  localHour: number
  trainedToday: boolean
  workoutsLast10d: number
  quadSetsLast10d: number
  backSetsLast10d: number
  consecutiveFoodHits: number
  nowIso?: string
}

export type BuddySlot = 'a' | 'b'
export type MockBuddyPreset = 'pump' | 'crunchtime' | 'no_legs' | 'streak'

export interface BuddyPairConfig {
  pairCode: string | null
  slot: BuddySlot | null
  mockEnabled: boolean
  mockPreset: MockBuddyPreset
  showBuddyInScene: boolean
  customDisplayName: string
  cachedBuddySnapshot: LemurminLiveSnapshot | null
}

export interface BuddySyncAdapter {
  readonly mode: 'mock' | 'supabase'
  createPair(mySnapshot: LemurminLiveSnapshot): Promise<{ pairCode: string; slot: BuddySlot }>
  joinPair(
    pairCode: string,
    mySnapshot: LemurminLiveSnapshot
  ): Promise<{ pairCode: string; slot: BuddySlot; buddy: LemurminLiveSnapshot | null }>
  pushSnapshot(pairCode: string, slot: BuddySlot, mySnapshot: LemurminLiveSnapshot): Promise<void>
  fetchBuddySnapshot(pairCode: string, slot: BuddySlot): Promise<LemurminLiveSnapshot | null>
  unlinkPair(pairCode: string, slot: BuddySlot): Promise<void>
}

export interface FriendEntry {
  friendCode: string
  addedAt: string
  snapshot: LemurminLiveSnapshot | null
}

export interface FriendsState {
  myFriendCode: string
  friends: FriendEntry[]
  selectedStageFriendCode: string | null
}
