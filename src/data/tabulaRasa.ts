// ============================================================================
// HYPERTROPHY — Clean-Slate Builder (Zero Pre-Generated Plans, 100% Manual)
// ============================================================================

import type {
  BiologicalSex,
  Exercise,
  ExerciseLog,
  HypertrophyStoreState,
  Program,
  SetLog,
  WorkoutLog,
  WorkoutTemplate,
} from '../types/hypertrophy'
import type { NutritionState, WeightLog } from '../types/nutrition'
import type {
  CoachingMode,
  DailyNeatLevel,
  MacroPreference,
  PersonalNutritionGoal,
  UserProfile,
} from '../types/personal'
import { computeAdaptiveExpenditure } from '../utils/nutritionEngine'
import {
  computeProfileMacros,
  neatLevelToFactor,
  personalGoalToExpenditureGoal,
  trainingFreqToFactor,
} from '../utils/personalEngine'
import { getTodayIso, SEED_FOOD_ITEMS } from './nutritionSeed'
import { SEED_EXERCISES, SEED_PROGRAM } from './seedData'
import { readWaterState, writeWaterState } from '../utils/waterStore'

export interface OnboardingPayload {
  display_name: string
  sex: BiologicalSex
  age: number
  height_cm: number
  weight_kg: number
  daily_neat_level: DailyNeatLevel
  goal: PersonalNutritionGoal
  weekly_rate_pct: number
  coaching_mode: CoachingMode
  macro_preference: MacroPreference
  kcal_delta?: number
  protein_per_kg?: number
  water_target_ml?: number
}

/**
 * Builds a clean active workout log from a user's manually created day template.
 * Strictly working sets only (no warm-up/feeder, no RPE/deload/strides bloat).
 */
export function buildCleanWorkoutLog(
  programId: string,
  template: WorkoutTemplate,
  exercises: Exercise[],
  history: WorkoutLog[] = []
): WorkoutLog {
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  const now = Date.now()
  const sortedHistory = [...history].sort((a, b) => (b.finished_at ?? 0) - (a.finished_at ?? 0))

  const exerciseLogs: ExerciseLog[] = template.exercises.map((te) => {
    const ex = exMap.get(te.exercise_id)
    const count = Math.max(1, te.working_sets)

    // Find last completed working sets for this exercise to prefill convenience values
    let prevSets: SetLog[] = []
    for (const h of sortedHistory) {
      const match = h.exercises.find((e) => e.exercise_id === te.exercise_id)
      if (match) {
        const done = match.sets.filter((s) => s.set_type === 'working' && s.completed)
        if (done.length > 0) {
          prevSets = done
          break
        }
      }
    }

    const sets: SetLog[] = Array.from({ length: count }, (_, idx) => {
      const prev = prevSets[idx] ?? prevSets[prevSets.length - 1]
      return {
        id: `set_${te.id}_${idx + 1}_${now.toString(36).slice(-4)}`,
        set_type: 'working',
        set_index: idx + 1,
        rep_format: 'range',
        technique_type: 'standard',
        weight: prev?.weight ?? '',
        reps: prev?.reps ?? String(te.target_reps_max || te.target_reps_min || 10),
        completed: false,
        rpe_actual: null,
        is_last_set: idx === count - 1,
        lsrpe: null,
      }
    })

    return {
      id: `exlog_${te.id}_${now.toString(36).slice(-4)}`,
      template_exercise_id: te.id,
      exercise_id: te.exercise_id,
      target_reps_min: te.target_reps_min,
      target_reps_max: te.target_reps_max,
      target_rpe: 8,
      rest_sec: te.rest_sec_override ?? ex?.default_rest_sec ?? 120,
      note: te.note ?? '',
      sets,
      lsrpe: null,
    }
  })

  return {
    id: `wl_${template.id}_${now.toString(36)}`,
    program_id: programId,
    workout_template_id: template.id,
    workout_name: template.name,
    week_number: 1,
    is_deload: false,
    started_at: now,
    finished_at: null,
    readiness: null,
    exercises: exerciseLogs,
  }
}

/**
 * Clean-slate initial state before onboarding.
 * Zero pre-generated workout plans, zero fake logs, zero clutter.
 */
export function createTabulaRasaState(): HypertrophyStoreState {
  const today = getTodayIso()
  const emptyProgram: Program = {
    id: 'prog_user',
    name: 'Mein Plan',
    periodization_type: 'step',
    current_week_number: 1,
    workout_groups: [],
    weeks: SEED_PROGRAM.weeks.map((w) => ({ ...w, is_deload: false })),
    workouts: [],
  }

  const baseExpenditure = computeAdaptiveExpenditure({
    weightLogs: [],
    heightCm: 178,
    age: 26,
    sex: 'male',
    neatFactor: 1.32,
    trainingFactor: 0.23,
    targetGoal: 'maintain',
    targetRatePctPerWeek: 0,
    existingCheckins: [],
    lastCheckinDate: null,
  })

  const emptyNutrition: NutritionState = {
    food_cache: [...SEED_FOOD_ITEMS],
    food_logs: [],
    weight_logs: [],
    expenditure: baseExpenditure,
    nlp_cache: {},
    off_write_queue: [],
  }

  const emptyProfile: UserProfile = {
    display_name: '',
    nutrition_profile: {
      goal: 'maintenance',
      weekly_rate_pct: 0,
      coaching_mode: 'coached',
      macro_preference: 'balanced',
      collaborative_macros: {
        protein_g: baseExpenditure.target_protein_g,
        fat_g: baseExpenditure.target_fat_g,
        carbs_g: baseExpenditure.target_carbs_g,
      },
      baseline_activity: {
        daily_neat_level: 'moderate',
        training_frequency_per_week: 3,
      },
      weight_history: [],
      context_flags: {
        creatine_started_at: null,
        carb_shift_at: null,
        is_diet_break: false,
        is_paused: false,
      },
    },
    training_profile: {
      one_rep_maxes: {
        incline_bench: { lift_key: 'incline_bench', label: 'Schrägbank', e1rm_kg: 0, source_weight_kg: 0, source_reps: 5, updated_at: today },
        bench: { lift_key: 'bench', label: 'Bankdrücken', e1rm_kg: 0, source_weight_kg: 0, source_reps: 5, updated_at: today },
        squat: { lift_key: 'squat', label: 'Kniebeuge', e1rm_kg: 0, source_weight_kg: 0, source_reps: 5, updated_at: today },
        deadlift: { lift_key: 'deadlift', label: 'Kreuzheben', e1rm_kg: 0, source_weight_kg: 0, source_reps: 5, updated_at: today },
        rdl: { lift_key: 'rdl', label: 'RDL', e1rm_kg: 0, source_weight_kg: 0, source_reps: 6, updated_at: today },
        ohp: { lift_key: 'ohp', label: 'Überkopfdrücken', e1rm_kg: 0, source_weight_kg: 0, source_reps: 5, updated_at: today },
        tbar_row: { lift_key: 'tbar_row', label: 'Rudern', e1rm_kg: 0, source_weight_kg: 0, source_reps: 6, updated_at: today },
      },
      weak_points: [],
      exercise_preferences: [],
      split_config: {
        days_per_week: 3,
        split_label: 'Eigener Split',
        active_weekdays: ['Mo', 'Mi', 'Fr'],
      },
    },
    recovery_state: {
      baseline_rhr_bpm: 58,
      target_sleep_cycles: 5,
      history: [],
    },
    intra_workout_preset: {
      name: 'Intra',
      eaas_g: 0,
      carbs_g: 0,
      sodium_mg: 0,
      potassium_mg: 0,
      magnesium_mg: 0,
    },
  }

  return {
    version: 4,
    onboarding_completed: false,
    language: 'en',
    program: emptyProgram,
    exercises: [...SEED_EXERCISES],
    active_workout: null,
    workout_history: [],
    macro_profile: {
      bodyweight_kg: 75,
      height_cm: 178,
      age: 26,
      sex: 'male',
      activity_factor: 1.5,
      goal: 'maintain',
      plateau_active: false,
      protein_per_kg: 2.1,
      fat_per_kg: 0.8,
    },
    nutrition: emptyNutrition,
    user_profile: emptyProfile,
  }
}

/**
 * Builds clean personalized state from the 2-step setup wizard.
 * Workouts remain intentionally empty — the user builds their own split manually.
 */
export function buildUserStateFromOnboarding(payload: OnboardingPayload): HypertrophyStoreState {
  const today = getTodayIso()
  const base = createTabulaRasaState()

  const initialWeightLog: WeightLog = {
    id: `wl_init_${today}`,
    date: today,
    scale_weight_kg: payload.weight_kg,
    trend_weight_kg: payload.weight_kg,
    timestamp: Date.now(),
  }

  const neatFactor = neatLevelToFactor(payload.daily_neat_level)
  const trainingFactor = trainingFreqToFactor(3)
  const expGoal = personalGoalToExpenditureGoal(payload.goal)

  const expBase = computeAdaptiveExpenditure({
    weightLogs: [initialWeightLog],
    heightCm: payload.height_cm,
    age: payload.age,
    sex: payload.sex,
    neatFactor,
    trainingFactor,
    targetGoal: expGoal,
    targetRatePctPerWeek: payload.weekly_rate_pct,
    existingCheckins: [],
    lastCheckinDate: null,
  })

  const nextNutritionProfile = {
    ...base.user_profile!.nutrition_profile,
    goal: payload.goal,
    weekly_rate_pct: payload.weekly_rate_pct,
    coaching_mode: payload.coaching_mode,
    macro_preference: payload.macro_preference,
    collaborative_macros: {
      protein_g: expBase.target_protein_g,
      fat_g: expBase.target_fat_g,
      carbs_g: expBase.target_carbs_g,
    },
    baseline_activity: {
      daily_neat_level: payload.daily_neat_level,
      training_frequency_per_week: 3,
    },
    weight_history: [
      { date: today, weight_kg: payload.weight_kg, trend_weight: payload.weight_kg },
    ],
  }

  const kcalDelta =
    typeof payload.kcal_delta === 'number' && Number.isFinite(payload.kcal_delta)
      ? Math.max(-400, Math.min(600, Math.round(payload.kcal_delta)))
      : 0
  const adjustedTargetKcal = Math.max(1350, Math.round((expBase.target_kcal + kcalDelta) / 5) * 5)

  const protectedMacros = computeProfileMacros(
    nextNutritionProfile,
    adjustedTargetKcal,
    payload.weight_kg
  )

  if (
    typeof payload.water_target_ml === 'number' &&
    Number.isFinite(payload.water_target_ml) &&
    payload.water_target_ml >= 1500
  ) {
    const currentWater = readWaterState()
    writeWaterState({
      ...currentWater,
      customTargetMl: Math.round(payload.water_target_ml),
    })
  }

  const nutrition: NutritionState = {
    ...base.nutrition!,
    food_logs: [],
    weight_logs: [initialWeightLog],
    expenditure: {
      ...expBase,
      target_kcal: adjustedTargetKcal,
      target_protein_g: protectedMacros.protein_g,
      target_fat_g: protectedMacros.fat_g,
      target_carbs_g: protectedMacros.carbs_g,
      fat_floor_protected: protectedMacros.fat_floor_protected,
      protein_protected: protectedMacros.protein_protected,
    },
  }

  const user_profile: UserProfile = {
    ...base.user_profile!,
    display_name: payload.display_name.trim(),
    nutrition_profile: nextNutritionProfile,
  }

  return {
    version: 4,
    onboarding_completed: true,
    program: {
      ...base.program,
      name: payload.display_name.trim() ? `${payload.display_name.trim()}s Plan` : 'Mein Plan',
      workouts: [],
    },
    exercises: [...SEED_EXERCISES],
    active_workout: null,
    workout_history: [],
    macro_profile: {
      bodyweight_kg: payload.weight_kg,
      height_cm: payload.height_cm,
      age: payload.age,
      sex: payload.sex,
      activity_factor: Math.min(1.75, Math.max(1.35, neatFactor + trainingFactor)),
      goal: expGoal,
      plateau_active: false,
      protein_per_kg: payload.protein_per_kg ?? 2.1,
      fat_per_kg: 0.8,
    },
    nutrition,
    user_profile,
  }
}
