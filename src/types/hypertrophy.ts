// ============================================================================
// HYPERTROPHY OS — Domain Schema (Strict Separation: Templates vs. Execution Logs)
// ============================================================================

export type PeriodizationType = 'block' | 'wave' | 'step'

export type ExerciseCategory = 'compound' | 'isolation' | 'weak_point'

export type MuscleGroup =
  | 'Brust'
  | 'Rücken'
  | 'Schultern (Vorne)'
  | 'Schultern (Seite)'
  | 'Schultern (Hinten)'
  | 'Bizeps'
  | 'Trizeps'
  | 'Quads'
  | 'Hamstrings'
  | 'Glutes'
  | 'Waden'
  | 'Core'

export type SetType = 'warmup' | 'feeder' | 'working'

export type RepFormat =
  | 'fixed'
  | 'range'
  | 'amrap'
  | 'partials_21s'
  | 'hold_sec'
  | 'strides'

export type TechniqueType =
  | 'standard'
  | 'dropset'
  | 'cluster'
  | 'myo_reps'
  | 'rest_pause'

export type SupersetLabel = 'A1' | 'A2' | 'B1' | 'B2'

// --- 1. PLANNING LAYER (Templates & Library) ---

export interface SecondaryMuscle {
  muscle: MuscleGroup
  /** Fractional volume factor, e.g. 0.5 indirect sets per working set */
  factor: number
}

export interface ExerciseSubstitution {
  exercise_id: string
  reason: string
}

export interface Exercise {
  id: string
  name: string
  category: ExerciseCategory
  primary_muscle: MuscleGroup
  secondary_muscles: SecondaryMuscle[]
  default_rest_sec: number
  tempo: string // e.g. "2:0:1:0"
  grip_note: string
  cues: string[]
  video_url: string
  video_timestamp_sec: number
  substitutions: ExerciseSubstitution[]
}

export interface MuscleVolumeTarget {
  min: number // MEV
  max: number // MRV
}

export interface TrainingWeek {
  week_number: number
  label: string
  block_name: string
  wave_label: string
  is_deload: boolean
  volume_targets: Partial<Record<MuscleGroup, MuscleVolumeTarget>>
}

export interface TemplateExercise {
  id: string
  exercise_id: string
  superset_badge?: SupersetLabel | null
  warmup_sets: number
  feeder_sets: number
  working_sets: number
  rep_format: RepFormat
  target_reps_min: number
  target_reps_max: number
  target_rpe: number
  technique_type: TechniqueType
  /** Optional technique applied only to the final working set if standard on earlier sets */
  last_set_technique?: TechniqueType
  intra_rest_sec?: number
  rest_sec_override?: number
  note?: string
}

export interface WorkoutGroup {
  id: string
  name: string
  description?: string
}

export interface WorkoutTemplate {
  id: string
  group_id: string | null
  day_index: number
  day_label: string
  name: string
  exercises: TemplateExercise[]
}

export interface Program {
  id: string
  name: string
  periodization_type: PeriodizationType
  current_week_number: number
  workout_groups: WorkoutGroup[]
  weeks: TrainingWeek[]
  workouts: WorkoutTemplate[]
}

// --- 2. EXECUTION LAYER (Active & Historical Logs) ---

export interface ReadinessCheck {
  id: string
  timestamp: number
  sleep_cycles: 3 | 4 | 5
  soreness_level: 1 | 2 | 3
  joint_pain_flag: boolean
}

export interface DropsetSubLog {
  suggested_weight: number
  weight: string
  reps: string
  completed: boolean
}

export interface SetLog {
  id: string
  set_type: SetType
  set_index: number
  rep_format: RepFormat
  technique_type: TechniqueType
  intra_rest_sec?: number
  weight: string
  reps: string
  completed: boolean
  completed_at?: number
  rpe_actual: number | null
  is_last_set: boolean
  lsrpe: number | null
  dropset?: DropsetSubLog
}

export interface ExerciseLog {
  id: string
  template_exercise_id: string
  exercise_id: string
  original_exercise_id?: string
  is_swapped?: boolean
  superset_badge?: SupersetLabel | null
  target_reps_min: number
  target_reps_max: number
  target_rpe: number
  rest_sec: number
  note?: string
  sets: SetLog[]
  lsrpe: number | null
}

export interface WorkoutLog {
  id: string
  program_id: string
  workout_template_id: string
  workout_name: string
  week_number: number
  is_deload: boolean
  started_at: number
  finished_at: number | null
  readiness: ReadinessCheck | null
  exercises: ExerciseLog[]
}

// --- 3. NUTRITION & MACRO PROFILE ---

export type MacroGoal = 'bulk' | 'maintain' | 'cut'
export type BiologicalSex = 'male' | 'female'

export interface MacroProfile {
  bodyweight_kg: number
  height_cm: number
  age: number
  sex: BiologicalSex
  activity_factor: number
  goal: MacroGoal
  plateau_active: boolean
  protein_per_kg: number
  fat_per_kg: number
}

import type { AvatarState } from './avatar'
import type { NutritionState } from './nutrition'
import type { UserProfile } from './personal'

export type AppLanguage = 'de' | 'en' | 'ru' | 'tr'

// --- 4. ROOT PERSISTED STATE ---

export interface HypertrophyStoreState {
  version: number
  language?: AppLanguage
  onboarding_completed?: boolean
  program: Program
  exercises: Exercise[]
  active_workout: WorkoutLog | null
  workout_history: WorkoutLog[]
  macro_profile: MacroProfile
  nutrition?: NutritionState
  user_profile?: UserProfile
  avatar?: AvatarState
}

export type MainViewTab = 'workout' | 'food' | 'volume' | 'avatar' | 'personal'
