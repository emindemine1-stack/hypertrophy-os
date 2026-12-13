// ============================================================================
// HYPERTROPHY OS — Personal Tab ("Single Source of Truth") Schema
// Connects Workout Planning, Adaptive Nutrition, Recovery & Intra Presets
// ============================================================================

import type { MuscleGroup } from './hypertrophy'

export type PersonalNutritionGoal = 'surplus' | 'maintenance' | 'deficit'
export type CoachingMode = 'coached' | 'collaborative'
export type MacroPreference = 'balanced' | 'high_carb' | 'lower_carb'
export type DailyNeatLevel = 'low' | 'moderate' | 'high' | 'very_high'

export interface BaselineActivity {
  daily_neat_level: DailyNeatLevel
  training_frequency_per_week: number // 2..6
}

export interface WeightHistoryPoint {
  date: string // YYYY-MM-DD
  weight_kg: number
  trend_weight: number // EWMA smoothed signal
}

export interface NutritionContextFlags {
  creatine_started_at?: string | null // ISO YYYY-MM-DD — pauses check-ins for 14 days
  carb_shift_at?: string | null // ISO YYYY-MM-DD — pauses check-ins for 14 days
  is_diet_break: boolean
  is_paused: boolean // Vacation / Illness pause
}

export interface CollaborativeMacroTargets {
  protein_g: number
  fat_g: number
  carbs_g: number
}

export interface NutritionProfile {
  goal: PersonalNutritionGoal
  weekly_rate_pct: number // e.g. -0.5, 0, +0.25 (neutral, no pressure)
  coaching_mode: CoachingMode
  macro_preference: MacroPreference
  collaborative_macros: CollaborativeMacroTargets
  baseline_activity: BaselineActivity
  weight_history: WeightHistoryPoint[]
  context_flags: NutritionContextFlags
}

// --- Training Setup & Strength Profile ---

export type MainLiftKey =
  | 'squat'
  | 'bench'
  | 'deadlift'
  | 'ohp'
  | 'incline_bench'
  | 'rdl'
  | 'tbar_row'

export interface OneRepMaxEntry {
  lift_key: MainLiftKey
  label: string
  exercise_id?: string // Links directly to Workout Tracker exercise cards for %1RM display
  e1rm_kg: number
  source_weight_kg: number
  source_reps: number
  updated_at: string // YYYY-MM-DD
}

export interface ExercisePreference {
  exercise_id: string
  feel_rating: 1 | 2 | 3 | 4 | 5
  joint_pain_note?: string
  preferred_substitution_id?: string
}

export interface SplitConfig {
  days_per_week: number // 2..6
  split_label: string // e.g. "2-Tage Push/Pull", "4-Tage Upper/Lower", "5-Tage Hypertrophy"
  active_weekdays: string[] // e.g. ['Mo', 'Di', 'Do', 'Fr']
}

export interface TrainingProfile {
  one_rep_maxes: Record<MainLiftKey, OneRepMaxEntry>
  weak_points: MuscleGroup[] // 2–3 priority muscles prioritized in Volume Tracker
  exercise_preferences: ExercisePreference[]
  split_config: SplitConfig
}

// --- Recovery History & Intra-Workout Preset ---

export interface RecoveryLogEntry {
  id: string
  date: string // YYYY-MM-DD
  sleep_cycles: number // Target orientation: 5 cycles × 90 min = 7.5 h
  stress_level: 1 | 2 | 3 | 4 | 5 // 1 = niedrig, 5 = sehr hoch
  resting_heart_rate?: number | null // optional bpm
  soreness_joint_score: 1 | 2 | 3 | 4 | 5 // 1 = frisch, 5 = starker Kater / Gelenkstress
  note?: string
}

export interface RecoveryState {
  baseline_rhr_bpm: number
  target_sleep_cycles: number // default 5 (7.5h)
  history: RecoveryLogEntry[]
}

export interface IntraWorkoutPreset {
  name: string
  eaas_g: number // default 6g
  carbs_g: number // default 25g (20–30g)
  sodium_mg: number // default 400mg
  potassium_mg: number // default 200mg
  magnesium_mg: number // default 60mg
}

// --- Unified Single Source of Truth Root ---

export interface UserProfile {
  display_name: string
  nutrition_profile: NutritionProfile
  training_profile: TrainingProfile
  recovery_state: RecoveryState
  intra_workout_preset: IntraWorkoutPreset
}
