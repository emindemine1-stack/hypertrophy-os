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
  | 'cap'
  | 'cowboy'
  | 'wizard'
  | 'halo'
  | 'ninja'
  | 'party'

export type GymPactStatus = 'pending' | 'accepted' | 'declined' | 'completed'

export interface GymPact {
  id: string
  dateKey: string // local 'YYYY-MM-DD'
  initiatorSlot: BuddySlot
  initiatorName: string
  status: GymPactStatus
  slotATrained: boolean
  slotBTrained: boolean
  bonusPoints: number // default 10
  createdAt: string // ISO
  updatedAt: string // ISO
}

export interface PokeCounter {
  dateKey: string // local 'YYYY-MM-DD'
  todayCount: number
  weekKey: string // ISO week 'YYYY-WXX'
  weekCount: number
}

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
  /** True ONLY when at least 1 workout is logged for today's local dateKey */
  trainedToday: boolean
  activeToday: boolean
  /** How many times this user poked their buddy today & this ISO week */
  pokesSent?: PokeCounter
  /** True when the user has met their weeklyGymGoal (required to claim +5 Poke Winner pts) */
  gymGoalMet?: boolean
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
  sendGymRequest(
    pairCode: string,
    slot: BuddySlot,
    initiatorName: string,
    trainedToday: boolean,
    dateKey: string
  ): Promise<GymPact>
  respondGymRequest(
    pairCode: string,
    slot: BuddySlot,
    accept: boolean,
    trainedToday: boolean,
    dateKey: string
  ): Promise<GymPact | null>
  cancelGymRequest(pairCode: string): Promise<void>
  syncGymPactState(
    pairCode: string,
    slot: BuddySlot,
    trainedToday: boolean,
    dateKey: string
  ): Promise<GymPact | null>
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
