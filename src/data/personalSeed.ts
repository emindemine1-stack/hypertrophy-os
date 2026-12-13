import type { WeightLog } from '../types/nutrition'
import type { UserProfile } from '../types/personal'
import { getTodayIso } from './nutritionSeed'

function daysAgoIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export function createInitialUserProfile(weightLogs?: WeightLog[]): UserProfile {
  const today = getTodayIso()
  const historyPoints = (weightLogs ?? []).map((w) => ({
    date: w.date,
    weight_kg: w.scale_weight_kg,
    trend_weight: w.trend_weight_kg,
  }))

  return {
    display_name: 'Athlet // Single-User',
    nutrition_profile: {
      goal: 'deficit',
      weekly_rate_pct: -0.5,
      coaching_mode: 'coached',
      macro_preference: 'balanced',
      collaborative_macros: {
        protein_g: 175,
        fat_g: 65,
        carbs_g: 270,
      },
      baseline_activity: {
        daily_neat_level: 'moderate',
        training_frequency_per_week: 4,
      },
      weight_history: historyPoints,
      context_flags: {
        creatine_started_at: null,
        carb_shift_at: null,
        is_diet_break: false,
        is_paused: false,
      },
    },
    training_profile: {
      one_rep_maxes: {
        incline_bench: {
          lift_key: 'incline_bench',
          label: 'Schrägbankdrücken (LH)',
          exercise_id: 'ex_incline_bb',
          e1rm_kg: 100.0,
          source_weight_kg: 87.5,
          source_reps: 5,
          updated_at: daysAgoIso(3),
        },
        bench: {
          lift_key: 'bench',
          label: 'Bankdrücken (Flach)',
          e1rm_kg: 112.5,
          source_weight_kg: 97.5,
          source_reps: 5,
          updated_at: daysAgoIso(7),
        },
        squat: {
          lift_key: 'squat',
          label: 'Kniebeuge (Back Squat)',
          e1rm_kg: 145.0,
          source_weight_kg: 125.0,
          source_reps: 5,
          updated_at: daysAgoIso(5),
        },
        deadlift: {
          lift_key: 'deadlift',
          label: 'Kreuzheben (Konventionell)',
          e1rm_kg: 175.0,
          source_weight_kg: 155.0,
          source_reps: 4,
          updated_at: daysAgoIso(9),
        },
        rdl: {
          lift_key: 'rdl',
          label: 'Rumänisches Kreuzheben (RDL)',
          exercise_id: 'ex_rdl',
          e1rm_kg: 137.5,
          source_weight_kg: 117.5,
          source_reps: 6,
          updated_at: daysAgoIso(4),
        },
        ohp: {
          lift_key: 'ohp',
          label: 'Überkopfdrücken (OHP)',
          e1rm_kg: 67.5,
          source_weight_kg: 57.5,
          source_reps: 5,
          updated_at: daysAgoIso(10),
        },
        tbar_row: {
          lift_key: 'tbar_row',
          label: 'T-Bar Rudern (Brustgestützt)',
          exercise_id: 'ex_tbar_row',
          e1rm_kg: 85.0,
          source_weight_kg: 72.5,
          source_reps: 6,
          updated_at: daysAgoIso(3),
        },
      },
      weak_points: ['Schultern (Seite)', 'Bizeps', 'Rücken'],
      exercise_preferences: [
        {
          exercise_id: 'ex_incline_bb',
          feel_rating: 3,
          joint_pain_note: 'Bei schwerem Volumen leichtes Ziehen vorne in der Schulter',
          preferred_substitution_id: 'ex_incline_db',
        },
        {
          exercise_id: 'ex_tbar_row',
          feel_rating: 5,
          joint_pain_note: 'Sehr guter Lat-/Trapezius-Feel, keine Beschwerden',
          preferred_substitution_id: 'ex_cable_row',
        },
        {
          exercise_id: 'ex_incline_curl',
          feel_rating: 4,
          joint_pain_note: 'Kurzhanteln deutlich schonender für Ellbogen als SZ-Stange',
        },
      ],
      split_config: {
        days_per_week: 4,
        split_label: '4-Tage Upper/Lower + Weak Points',
        active_weekdays: ['Mo', 'Di', 'Do', 'Fr'],
      },
    },
    recovery_state: {
      baseline_rhr_bpm: 54,
      target_sleep_cycles: 5,
      history: [
        {
          id: 'rec_3',
          date: daysAgoIso(2),
          sleep_cycles: 5,
          stress_level: 2,
          resting_heart_rate: 54,
          soreness_joint_score: 2,
          note: 'Solider Schlaf, gute Spannung im Oberkörper.',
        },
        {
          id: 'rec_2',
          date: daysAgoIso(1),
          sleep_cycles: 4.5,
          stress_level: 3,
          resting_heart_rate: 56,
          soreness_joint_score: 3,
          note: 'Leichter Kater in Hamstrings nach Lower B.',
        },
        {
          id: 'rec_1',
          date: today,
          sleep_cycles: 5,
          stress_level: 2,
          resting_heart_rate: 55,
          soreness_joint_score: 2,
          note: 'Frisch aufgewacht, bereit für Upper Body A.',
        },
      ],
    },
    intra_workout_preset: {
      name: 'Intra-Workout Formel',
      eaas_g: 6,
      carbs_g: 25,
      sodium_mg: 400,
      potassium_mg: 200,
      magnesium_mg: 60,
    },
  }
}
