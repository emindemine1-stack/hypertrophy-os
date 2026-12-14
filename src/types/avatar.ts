// ============================================================================
// HYPERTROPHY OS — Mascot Avatar & Gamification Schema
// 100% Read-Only Observer of Workout, Food, and Profile Context Data
// ============================================================================

export type AvatarPhysiqueLevel = 1 | 2 | 3 | 4 | 5 | 6 | 7

export interface AvatarWeekHistoryEntry {
  week: string // ISO week e.g. "2026-W51"
  score: number // 0–100
  workoutsCompleted: number
  foodDaysHit: number
  levelAfter: AvatarPhysiqueLevel
  recoveryProtected?: boolean
}

export interface AvatarState {
  weeklyGymGoal: number // default 3, adjustable 1–7
  weeklyFoodGoal: number // default 5, adjustable 1–7
  physiqueLevel: AvatarPhysiqueLevel // default 3
  streakWeeks: number // consecutive weeks with score >= 80
  lastEvaluatedWeek: string // ISO week e.g. "2026-W51"
  history: AvatarWeekHistoryEntry[]
}

export interface AvatarLevelMeta {
  level: AvatarPhysiqueLevel
  titleEn: string
  titleDe: string
  imagePath: string
}

export const AVATAR_LEVEL_META: Record<AvatarPhysiqueLevel, AvatarLevelMeta> = {
  1: { level: 1, titleEn: 'Withered', titleDe: 'Lauch', imagePath: './avatars/lemur-lvl1.jpg' },
  2: { level: 2, titleEn: 'Beginner', titleDe: 'Anfänger', imagePath: './avatars/lemur-lvl2.jpg' },
  3: { level: 3, titleEn: 'Athletic', titleDe: 'Athletisch', imagePath: './avatars/lemur-lvl3.jpg' },
  4: { level: 4, titleEn: 'Solid', titleDe: 'Stabil', imagePath: './avatars/lemur-lvl4.jpg' },
  5: { level: 5, titleEn: 'Muscular', titleDe: 'Breit', imagePath: './avatars/lemur-lvl5.jpg' },
  6: { level: 6, titleEn: 'Beast', titleDe: 'Kante', imagePath: './avatars/lemur-lvl6.jpg' },
  7: { level: 7, titleEn: 'Machine', titleDe: 'Maschine', imagePath: './avatars/lemur-lvl7.jpg' },
}
