import type {
  Exercise,
  ExerciseLog,
  HypertrophyStoreState,
  MacroProfile,
  Program,
  SetLog,
  TemplateExercise,
  WorkoutLog,
  WorkoutTemplate,
} from '../types/hypertrophy'

// --- Evidence-Based Exercise Library ---

export const SEED_EXERCISES: Exercise[] = [
  {
    id: 'ex_incline_bb_press',
    name: 'Schrägbankdrücken (Langhantel)',
    category: 'compound',
    primary_muscle: 'Brust',
    secondary_muscles: [
      { muscle: 'Schultern (Vorne)', factor: 0.5 },
      { muscle: 'Trizeps', factor: 0.5 },
    ],
    default_rest_sec: 180,
    tempo: '2:0:1:0',
    grip_note: '1,4× Schulterbreite, Bank 30°',
    cues: [
      'Schulterblätter aktiv retrahieren & Brustbein hoch halten',
      'Kontrollierte Exzentrik bis 2 cm vor oberem Sternum',
    ],
    video_url: 'https://www.youtube.com/watch?v=SrqOu55lrYU&t=48s',
    video_timestamp_sec: 48,
    substitutions: [
      { exercise_id: 'ex_incline_db_press', reason: 'Gelenkschonend (Schulter/Handgelenk)' },
      { exercise_id: 'ex_machine_chest_press', reason: 'Rack besetzt / hohe Stabilität' },
    ],
  },
  {
    id: 'ex_incline_db_press',
    name: 'Schrägbankdrücken (Kurzhantel)',
    category: 'compound',
    primary_muscle: 'Brust',
    secondary_muscles: [
      { muscle: 'Schultern (Vorne)', factor: 0.5 },
      { muscle: 'Trizeps', factor: 0.5 },
    ],
    default_rest_sec: 150,
    tempo: '2:1:1:0',
    grip_note: '45° Ellbogenwinkel, Bank 30°',
    cues: [
      'Tiefen Stretch in der unteren Position 1 Sek. stabilisieren',
      'Kurzhanteln leicht bogenförmig zusammenführen',
    ],
    video_url: 'https://www.youtube.com/watch?v=8iPEnn-ltC8&t=35s',
    video_timestamp_sec: 35,
    substitutions: [
      { exercise_id: 'ex_incline_bb_press', reason: 'Schwerere Progression' },
      { exercise_id: 'ex_machine_chest_press', reason: 'Gerät besetzt' },
    ],
  },
  {
    id: 'ex_machine_chest_press',
    name: 'Brustpresse (Konvergierend)',
    category: 'compound',
    primary_muscle: 'Brust',
    secondary_muscles: [
      { muscle: 'Schultern (Vorne)', factor: 0.5 },
      { muscle: 'Trizeps', factor: 0.5 },
    ],
    default_rest_sec: 120,
    tempo: '2:1:1:0',
    grip_note: 'Sitz Stufe 4, Griffe auf Brustwarzenhöhe',
    cues: [
      'Rücken fest ins Polster drücken, kein Ausheben der Schultern',
      'Maximale Spannung am Stretch-Punkt halten',
    ],
    video_url: 'https://www.youtube.com/watch?v=xUm0BiZCWlQ&t=24s',
    video_timestamp_sec: 24,
    substitutions: [
      { exercise_id: 'ex_incline_db_press', reason: 'Maschine besetzt' },
    ],
  },
  {
    id: 'ex_chest_supported_row',
    name: 'Brustgestütztes T-Bar Rudern',
    category: 'compound',
    primary_muscle: 'Rücken',
    secondary_muscles: [
      { muscle: 'Bizeps', factor: 0.5 },
      { muscle: 'Schultern (Hinten)', factor: 0.5 },
    ],
    default_rest_sec: 150,
    tempo: '2:1:1:1',
    grip_note: 'Weiter neutraler Griff, Polster untere Brust',
    cues: [
      'Ellbogen nach hinten-außen führen, Schulterblätter voll zusammenziehen',
      'Protraktion am tiefsten Punkt kontrolliert zulassen',
    ],
    video_url: 'https://www.youtube.com/watch?v=H75imVjR_4o&t=62s',
    video_timestamp_sec: 62,
    substitutions: [
      { exercise_id: 'ex_cable_row', reason: 'T-Bar besetzt / unterer Rücken schonen' },
      { exercise_id: 'ex_lat_pulldown', reason: 'Vertikale Zug-Alternative' },
    ],
  },
  {
    id: 'ex_cable_row',
    name: 'Rudern am Kabelzug (Eng)',
    category: 'compound',
    primary_muscle: 'Rücken',
    secondary_muscles: [
      { muscle: 'Bizeps', factor: 0.5 },
      { muscle: 'Schultern (Hinten)', factor: 0.5 },
    ],
    default_rest_sec: 120,
    tempo: '2:0:1:1',
    grip_note: 'V-Griff neutral, Oberkörper aufrecht',
    cues: [
      'Aus den Ellbogen Richtung Hüfte ziehen, kein Schwung aus der LWS',
      '1 Sek. Peak-Kontraktion am Bauch',
    ],
    video_url: 'https://www.youtube.com/watch?v=GZbfZ033f74&t=30s',
    video_timestamp_sec: 30,
    substitutions: [
      { exercise_id: 'ex_chest_supported_row', reason: 'Mehr Bruststabilität' },
    ],
  },
  {
    id: 'ex_lat_pulldown',
    name: 'Latzug neutral eng',
    category: 'compound',
    primary_muscle: 'Rücken',
    secondary_muscles: [{ muscle: 'Bizeps', factor: 0.5 }],
    default_rest_sec: 120,
    tempo: '2:0:1:1',
    grip_note: 'Schulterbreiter Parallelgriff, Sitz Stufe 4',
    cues: [
      'Ellbogen vertikal Richtung Becken ziehen',
      'Oben komplett aushängen für maximalen Lat-Stretch',
    ],
    video_url: 'https://www.youtube.com/watch?v=CAwf7n6Luuc&t=55s',
    video_timestamp_sec: 55,
    substitutions: [
      { exercise_id: 'ex_chest_supported_row', reason: 'Turm besetzt' },
    ],
  },
  {
    id: 'ex_cable_lateral_raise',
    name: 'Kabel-Seitheben (Einarmig)',
    category: 'isolation',
    primary_muscle: 'Schultern (Seite)',
    secondary_muscles: [],
    default_rest_sec: 90,
    tempo: '2:0:1:1',
    grip_note: 'Kabelzug auf Handgelenkshöhe, 30° Scapula-Ebene',
    cues: [
      'Arm lang aus der Schulter herausführen, Trapezius entspannt lassen',
      'Am höchsten Punkt kurz kontrollieren, nicht fallen lassen',
    ],
    video_url: 'https://www.youtube.com/watch?v=PPrzBWZDOhA&t=74s',
    video_timestamp_sec: 74,
    substitutions: [
      { exercise_id: 'ex_db_lateral_raise', reason: 'Kabelzug besetzt' },
    ],
  },
  {
    id: 'ex_db_lateral_raise',
    name: 'Seitheben (Kurzhantel)',
    category: 'isolation',
    primary_muscle: 'Schultern (Seite)',
    secondary_muscles: [],
    default_rest_sec: 60,
    tempo: '2:0:1:0',
    grip_note: 'Leichte Vorneige, kleiner Finger nicht über Daumen',
    cues: [
      'Hanteln seitlich weg vom Körper schieben statt hochzureißen',
      'Konstante Spannung — unten nicht komplett ablegen',
    ],
    video_url: 'https://www.youtube.com/watch?v=3VcKaXpzqRo&t=40s',
    video_timestamp_sec: 40,
    substitutions: [
      { exercise_id: 'ex_cable_lateral_raise', reason: 'Besseres Widerstandsprofil im Stretch' },
    ],
  },
  {
    id: 'ex_incline_curl',
    name: 'Incline Kurzhantel-Curls',
    category: 'weak_point',
    primary_muscle: 'Bizeps',
    secondary_muscles: [],
    default_rest_sec: 60,
    tempo: '2:1:1:0',
    grip_note: 'Bank 45°, Handflächen supiniert',
    cues: [
      'Ellbogen fixiert hinter dem Oberkörper halten',
      'Volle Streckung unten für maximalen Dehnungsreiz am langen Kopf',
    ],
    video_url: 'https://www.youtube.com/watch?v=soxrZlIl35U&t=32s',
    video_timestamp_sec: 32,
    substitutions: [
      { exercise_id: 'ex_cable_row', reason: 'Bank besetzt' },
    ],
  },
  {
    id: 'ex_overhead_triceps',
    name: 'Trizeps-Überkopfstrecken (Seil)',
    category: 'isolation',
    primary_muscle: 'Trizeps',
    secondary_muscles: [],
    default_rest_sec: 60,
    tempo: '2:1:1:0',
    grip_note: 'Kabel tief, Ellbogen eng am Kopf',
    cues: [
      'Tiefen Stretch hinter dem Kopf voll ausnutzen',
      'Oberarme ruhig halten, sauber aus dem Ellbogen strecken',
    ],
    video_url: 'https://www.youtube.com/watch?v=YbX7Wd8jQ-Q&t=50s',
    video_timestamp_sec: 50,
    substitutions: [],
  },
  {
    id: 'ex_l_sit_hold',
    name: 'Hanging Knee / L-Sit Hold',
    category: 'isolation',
    primary_muscle: 'Core',
    secondary_muscles: [],
    default_rest_sec: 60,
    tempo: 'ISO',
    grip_note: 'Schulterbreiter Obergriff, Becken eingerollt',
    cues: [
      'Unteren Rücken aktiv runden (Posterior Pelvic Tilt)',
      'Ruhig atmen, Spannung konstant über die gesamte Haltezeit',
    ],
    video_url: 'https://www.youtube.com/watch?v=IUZJoSP66HI&t=20s',
    video_timestamp_sec: 20,
    substitutions: [],
  },
  {
    id: 'ex_rdl',
    name: 'Rumänisches Kreuzheben (RDL)',
    category: 'compound',
    primary_muscle: 'Hamstrings',
    secondary_muscles: [
      { muscle: 'Glutes', factor: 0.5 },
      { muscle: 'Rücken', factor: 0.5 },
    ],
    default_rest_sec: 180,
    tempo: '3:1:1:0',
    grip_note: 'Zughilfen ab Arbeitssatz, Stange eng am Schienbein',
    cues: [
      'Hüfte horizontal nach hinten schieben bis maximaler Hamstring-Stretch',
      'Knie leicht gebeugt fixieren, neutraler Rücken',
    ],
    video_url: 'https://www.youtube.com/watch?v=JCXUYuzwNrM&t=44s',
    video_timestamp_sec: 44,
    substitutions: [],
  },
  {
    id: 'ex_walking_lunges',
    name: 'Kurzhantel Walking Lunges',
    category: 'compound',
    primary_muscle: 'Quads',
    secondary_muscles: [{ muscle: 'Glutes', factor: 0.5 }],
    default_rest_sec: 120,
    tempo: '2:0:1:0',
    grip_note: 'Oberkörper leicht vorgeneigt, kontrollierter Schritt',
    cues: [
      'Knie stabil über Fußspitze führen, hinteres Knie sanft tippen',
      'Gleichmäßige Schrittlänge (Strides pro Seite)',
    ],
    video_url: 'https://www.youtube.com/watch?v=L8fvypPrzzs&t=28s',
    video_timestamp_sec: 28,
    substitutions: [],
  },
]

// --- Program & Periodization Seed ---

export const SEED_PROGRAM: Program = {
  id: 'prog_hypertrophy_ul_1',
  name: 'Hypertrophy Upper/Lower',
  periodization_type: 'wave',
  current_week_number: 2,
  workout_groups: [
    {
      id: 'grp_upper_lower',
      name: 'Ober- & Unterkörper Split',
      description: 'Zusammengehöriger Haupt-Split',
    },
  ],
  weeks: [
    {
      week_number: 1,
      label: 'Woche 1',
      block_name: 'Block 1 · Volumen',
      wave_label: 'Wave 1 · Accumulation',
      is_deload: false,
      volume_targets: {
        Brust: { min: 10, max: 16 },
        Rücken: { min: 12, max: 18 },
        'Schultern (Seite)': { min: 10, max: 16 },
        Bizeps: { min: 8, max: 14 },
        Trizeps: { min: 8, max: 14 },
        Quads: { min: 10, max: 16 },
        Hamstrings: { min: 8, max: 14 },
        Glutes: { min: 6, max: 12 },
        Core: { min: 6, max: 12 },
      },
    },
    {
      week_number: 2,
      label: 'Woche 2',
      block_name: 'Block 1 · Volumen',
      wave_label: 'Wave 2 · Overload',
      is_deload: false,
      volume_targets: {
        Brust: { min: 10, max: 16 },
        Rücken: { min: 12, max: 18 },
        'Schultern (Seite)': { min: 10, max: 16 },
        Bizeps: { min: 8, max: 14 },
        Trizeps: { min: 8, max: 14 },
        Quads: { min: 10, max: 16 },
        Hamstrings: { min: 8, max: 14 },
        Glutes: { min: 6, max: 12 },
        Core: { min: 6, max: 12 },
      },
    },
    {
      week_number: 3,
      label: 'Woche 3',
      block_name: 'Block 2 · Intensität',
      wave_label: 'Wave 3 · Peak / Overreach',
      is_deload: false,
      volume_targets: {
        Brust: { min: 10, max: 16 },
        Rücken: { min: 12, max: 18 },
        'Schultern (Seite)': { min: 10, max: 16 },
        Bizeps: { min: 8, max: 14 },
        Trizeps: { min: 8, max: 14 },
        Quads: { min: 10, max: 16 },
        Hamstrings: { min: 8, max: 14 },
        Glutes: { min: 6, max: 12 },
        Core: { min: 6, max: 12 },
      },
    },
    {
      week_number: 4,
      label: 'Woche 4 (Deload)',
      block_name: 'Deload · Resensitization',
      wave_label: 'Mini-Deload (-20 % Vol.)',
      is_deload: true,
      volume_targets: {
        Brust: { min: 6, max: 10 },
        Rücken: { min: 8, max: 12 },
        'Schultern (Seite)': { min: 6, max: 10 },
        Bizeps: { min: 4, max: 8 },
        Trizeps: { min: 4, max: 8 },
        Quads: { min: 6, max: 10 },
        Hamstrings: { min: 4, max: 8 },
        Glutes: { min: 4, max: 8 },
        Core: { min: 4, max: 8 },
      },
    },
  ],
  workouts: [
    {
      id: 'wk_upper_a',
      group_id: 'grp_upper_lower',
      day_index: 1,
      day_label: 'Tag 1 (Mo)',
      name: 'Upper Body A · Hypertrophy',
      exercises: [
        {
          id: 'te_1',
          exercise_id: 'ex_incline_bb_press',
          superset_badge: null,
          warmup_sets: 2,
          feeder_sets: 1,
          working_sets: 4,
          rep_format: 'range',
          target_reps_min: 6,
          target_reps_max: 8,
          target_rpe: 8,
          technique_type: 'standard',
        },
        {
          id: 'te_2',
          exercise_id: 'ex_chest_supported_row',
          superset_badge: 'A1',
          warmup_sets: 1,
          feeder_sets: 1,
          working_sets: 3,
          rep_format: 'range',
          target_reps_min: 8,
          target_reps_max: 10,
          target_rpe: 8.5,
          technique_type: 'standard',
          last_set_technique: 'cluster',
          intra_rest_sec: 20,
          rest_sec_override: 0,
        },
        {
          id: 'te_3',
          exercise_id: 'ex_cable_lateral_raise',
          superset_badge: 'A2',
          warmup_sets: 0,
          feeder_sets: 1,
          working_sets: 3,
          rep_format: 'range',
          target_reps_min: 12,
          target_reps_max: 15,
          target_rpe: 9,
          technique_type: 'standard',
          last_set_technique: 'dropset',
          rest_sec_override: 90,
        },
        {
          id: 'te_4',
          exercise_id: 'ex_incline_curl',
          superset_badge: null,
          warmup_sets: 0,
          feeder_sets: 1,
          working_sets: 3,
          rep_format: 'amrap',
          target_reps_min: 10,
          target_reps_max: 14,
          target_rpe: 9.5,
          technique_type: 'myo_reps',
          intra_rest_sec: 5,
        },
        {
          id: 'te_5',
          exercise_id: 'ex_l_sit_hold',
          superset_badge: null,
          warmup_sets: 0,
          feeder_sets: 0,
          working_sets: 2,
          rep_format: 'hold_sec',
          target_reps_min: 35,
          target_reps_max: 45,
          target_rpe: 8,
          technique_type: 'standard',
        },
      ],
    },
    {
      id: 'wk_lower_b',
      group_id: 'grp_upper_lower',
      day_index: 2,
      day_label: 'Tag 2 (Di)',
      name: 'Lower Body B · Posterior & Quads',
      exercises: [
        {
          id: 'te_b1',
          exercise_id: 'ex_rdl',
          superset_badge: null,
          warmup_sets: 2,
          feeder_sets: 1,
          working_sets: 4,
          rep_format: 'range',
          target_reps_min: 6,
          target_reps_max: 8,
          target_rpe: 8,
          technique_type: 'standard',
        },
        {
          id: 'te_b2',
          exercise_id: 'ex_walking_lunges',
          superset_badge: null,
          warmup_sets: 0,
          feeder_sets: 1,
          working_sets: 3,
          rep_format: 'strides',
          target_reps_min: 12,
          target_reps_max: 16,
          target_rpe: 8.5,
          technique_type: 'standard',
        },
      ],
    },
    {
      id: 'wk_arms_iso',
      group_id: null, // Isolierter 3. Trainingstag (eigenständig, außerhalb des Ober-/Unterkörper-Splits)
      day_index: 5,
      day_label: 'Tag 3 (Fr)',
      name: 'Arme & Weak Points (Isoliert)',
      exercises: [
        {
          id: 'te_iso_1',
          exercise_id: 'ex_incline_curl',
          superset_badge: 'A1',
          warmup_sets: 1,
          feeder_sets: 0,
          working_sets: 3,
          rep_format: 'partials_21s',
          target_reps_min: 21,
          target_reps_max: 21,
          target_rpe: 9,
          technique_type: 'standard',
          rest_sec_override: 0,
        },
        {
          id: 'te_iso_2',
          exercise_id: 'ex_overhead_triceps',
          superset_badge: 'A2',
          warmup_sets: 0,
          feeder_sets: 1,
          working_sets: 3,
          rep_format: 'range',
          target_reps_min: 10,
          target_reps_max: 12,
          target_rpe: 9,
          technique_type: 'standard',
          last_set_technique: 'dropset',
          rest_sec_override: 75,
        },
        {
          id: 'te_iso_3',
          exercise_id: 'ex_cable_lateral_raise',
          superset_badge: null,
          warmup_sets: 0,
          feeder_sets: 0,
          working_sets: 3,
          rep_format: 'amrap',
          target_reps_min: 12,
          target_reps_max: 15,
          target_rpe: 9.5,
          technique_type: 'myo_reps',
          intra_rest_sec: 5,
        },
      ],
    },
  ],
}

export function getEffectiveWorkingSets(plannedSets: number, isDeload: boolean): number {
  if (!isDeload) return plannedSets
  return Math.max(1, Math.round(plannedSets * 0.8))
}

export function buildExerciseLogFromTemplate(
  te: TemplateExercise,
  exercise: Exercise,
  isDeload: boolean
): ExerciseLog {
  const workingCount = getEffectiveWorkingSets(te.working_sets, isDeload)
  const sets: SetLog[] = []

  for (let i = 1; i <= te.warmup_sets; i++) {
    sets.push({
      id: `${te.id}_wu_${i}`,
      set_type: 'warmup',
      set_index: i,
      rep_format: 'fixed',
      technique_type: 'standard',
      weight: '',
      reps: i === 1 ? '12' : '8',
      completed: false,
      rpe_actual: null,
      is_last_set: false,
      lsrpe: null,
    })
  }

  for (let i = 1; i <= te.feeder_sets; i++) {
    sets.push({
      id: `${te.id}_fd_${i}`,
      set_type: 'feeder',
      set_index: i,
      rep_format: 'fixed',
      technique_type: 'standard',
      weight: '',
      reps: '4',
      completed: false,
      rpe_actual: null,
      is_last_set: false,
      lsrpe: null,
    })
  }

  for (let i = 1; i <= workingCount; i++) {
    const isLast = i === workingCount
    const tech = isLast && te.last_set_technique ? te.last_set_technique : te.technique_type
    sets.push({
      id: `${te.id}_wk_${i}`,
      set_type: 'working',
      set_index: i,
      rep_format: te.rep_format,
      technique_type: tech,
      intra_rest_sec:
        tech === 'cluster'
          ? te.intra_rest_sec ?? 20
          : tech === 'myo_reps'
            ? te.intra_rest_sec ?? 5
            : tech === 'rest_pause'
              ? te.intra_rest_sec ?? 15
              : undefined,
      weight: '',
      reps: '',
      completed: false,
      rpe_actual: null,
      is_last_set: isLast,
      lsrpe: null,
      dropset:
        tech === 'dropset'
          ? { suggested_weight: 0, weight: '', reps: '', completed: false }
          : undefined,
    })
  }

  return {
    id: `exlog_${te.id}`,
    template_exercise_id: te.id,
    exercise_id: exercise.id,
    superset_badge: te.superset_badge ?? null,
    target_reps_min: te.target_reps_min,
    target_reps_max: te.target_reps_max,
    target_rpe: isDeload ? Math.min(7.5, te.target_rpe) : te.target_rpe,
    rest_sec:
      te.rest_sec_override !== undefined
        ? te.rest_sec_override
        : te.superset_badge === 'A1' || te.superset_badge === 'B1'
          ? 0
          : exercise.default_rest_sec,
    sets,
    lsrpe: null,
  }
}

export function buildActiveWorkoutFromTemplate(
  program: Program,
  template: WorkoutTemplate,
  exercises: Exercise[],
  weekNumber: number,
  isDeload: boolean
): WorkoutLog {
  const exMap = new Map(exercises.map((e) => [e.id, e]))
  return {
    id: `wlog_${Date.now().toString(36)}`,
    program_id: program.id,
    workout_template_id: template.id,
    workout_name: template.name,
    week_number: weekNumber,
    is_deload: isDeload,
    started_at: Date.now(),
    finished_at: null,
    readiness: null,
    exercises: template.exercises
      .map((te) => {
        const ex = exMap.get(te.exercise_id)
        if (!ex) return null
        return buildExerciseLogFromTemplate(te, ex, isDeload)
      })
      .filter((x): x is ExerciseLog => x !== null),
  }
}

// Prior-Week Seed History so every working set immediately displays an Overload Target
const ONE_WEEK_MS = 7 * 24 * 60 * 60 * 1000

export function createSeedHistory(): WorkoutLog[] {
  const finishedW1 = Date.now() - ONE_WEEK_MS
  return [
    {
      id: 'hist_w1_upper_a',
      program_id: SEED_PROGRAM.id,
      workout_template_id: 'wk_upper_a',
      workout_name: 'Upper Body A · Hypertrophy',
      week_number: 1,
      is_deload: false,
      started_at: finishedW1 - 56 * 60 * 1000,
      finished_at: finishedW1,
      readiness: {
        id: 'rd_w1',
        timestamp: finishedW1 - 58 * 60 * 1000,
        sleep_cycles: 5,
        soreness_level: 1,
        joint_pain_flag: false,
      },
      exercises: [
        {
          id: 'h_ex_1',
          template_exercise_id: 'te_1',
          exercise_id: 'ex_incline_bb_press',
          superset_badge: null,
          target_reps_min: 6,
          target_reps_max: 8,
          target_rpe: 8,
          rest_sec: 180,
          lsrpe: 8,
          sets: [
            { id: 'hs1', set_type: 'working', set_index: 1, rep_format: 'range', technique_type: 'standard', weight: '80', reps: '8', completed: true, rpe_actual: 7.5, is_last_set: false, lsrpe: null },
            { id: 'hs2', set_type: 'working', set_index: 2, rep_format: 'range', technique_type: 'standard', weight: '80', reps: '8', completed: true, rpe_actual: 8, is_last_set: false, lsrpe: null },
            { id: 'hs3', set_type: 'working', set_index: 3, rep_format: 'range', technique_type: 'standard', weight: '80', reps: '7', completed: true, rpe_actual: 8, is_last_set: false, lsrpe: null },
            { id: 'hs4', set_type: 'working', set_index: 4, rep_format: 'range', technique_type: 'standard', weight: '80', reps: '7', completed: true, rpe_actual: 8, is_last_set: true, lsrpe: 8 },
          ],
        },
        {
          id: 'h_ex_2',
          template_exercise_id: 'te_2',
          exercise_id: 'ex_chest_supported_row',
          superset_badge: 'A1',
          target_reps_min: 8,
          target_reps_max: 10,
          target_rpe: 8.5,
          rest_sec: 0,
          lsrpe: 8.5,
          sets: [
            { id: 'hs5', set_type: 'working', set_index: 1, rep_format: 'range', technique_type: 'standard', weight: '65', reps: '10', completed: true, rpe_actual: 8, is_last_set: false, lsrpe: null },
            { id: 'hs6', set_type: 'working', set_index: 2, rep_format: 'range', technique_type: 'standard', weight: '65', reps: '9', completed: true, rpe_actual: 8.5, is_last_set: false, lsrpe: null },
            { id: 'hs7', set_type: 'working', set_index: 3, rep_format: 'range', technique_type: 'cluster', intra_rest_sec: 20, weight: '65', reps: '9', completed: true, rpe_actual: 8.5, is_last_set: true, lsrpe: 8.5 },
          ],
        },
        {
          id: 'h_ex_3',
          template_exercise_id: 'te_3',
          exercise_id: 'ex_cable_lateral_raise',
          superset_badge: 'A2',
          target_reps_min: 12,
          target_reps_max: 15,
          target_rpe: 9,
          rest_sec: 90,
          lsrpe: 9,
          sets: [
            { id: 'hs8', set_type: 'working', set_index: 1, rep_format: 'range', technique_type: 'standard', weight: '12.5', reps: '15', completed: true, rpe_actual: 8.5, is_last_set: false, lsrpe: null },
            { id: 'hs9', set_type: 'working', set_index: 2, rep_format: 'range', technique_type: 'standard', weight: '12.5', reps: '14', completed: true, rpe_actual: 9, is_last_set: false, lsrpe: null },
            { id: 'hs10', set_type: 'working', set_index: 3, rep_format: 'range', technique_type: 'dropset', weight: '12.5', reps: '13', completed: true, rpe_actual: 9.5, is_last_set: true, lsrpe: 9.5, dropset: { suggested_weight: 8.5, weight: '8.5', reps: '10', completed: true } },
          ],
        },
        {
          id: 'h_ex_4',
          template_exercise_id: 'te_4',
          exercise_id: 'ex_incline_curl',
          superset_badge: null,
          target_reps_min: 10,
          target_reps_max: 14,
          target_rpe: 9.5,
          rest_sec: 60,
          lsrpe: 9.5,
          sets: [
            { id: 'hs11', set_type: 'working', set_index: 1, rep_format: 'amrap', technique_type: 'myo_reps', intra_rest_sec: 5, weight: '14', reps: '13', completed: true, rpe_actual: 9, is_last_set: false, lsrpe: null },
            { id: 'hs12', set_type: 'working', set_index: 2, rep_format: 'amrap', technique_type: 'myo_reps', intra_rest_sec: 5, weight: '14', reps: '12', completed: true, rpe_actual: 9.5, is_last_set: false, lsrpe: null },
            { id: 'hs13', set_type: 'working', set_index: 3, rep_format: 'amrap', technique_type: 'myo_reps', intra_rest_sec: 5, weight: '14', reps: '11', completed: true, rpe_actual: 9.5, is_last_set: true, lsrpe: 9.5 },
          ],
        },
        {
          id: 'h_ex_5',
          template_exercise_id: 'te_5',
          exercise_id: 'ex_l_sit_hold',
          superset_badge: null,
          target_reps_min: 35,
          target_reps_max: 45,
          target_rpe: 8,
          rest_sec: 60,
          lsrpe: 8,
          sets: [
            { id: 'hs14', set_type: 'working', set_index: 1, rep_format: 'hold_sec', technique_type: 'standard', weight: '0', reps: '40', completed: true, rpe_actual: 8, is_last_set: false, lsrpe: null },
            { id: 'hs15', set_type: 'working', set_index: 2, rep_format: 'hold_sec', technique_type: 'standard', weight: '0', reps: '38', completed: true, rpe_actual: 8, is_last_set: true, lsrpe: 8 },
          ],
        },
      ],
    },
  ]
}

export const DEFAULT_MACRO_PROFILE: MacroProfile = {
  bodyweight_kg: 82,
  height_cm: 180,
  age: 28,
  sex: 'male',
  activity_factor: 1.55,
  goal: 'cut',
  plateau_active: false,
  protein_per_kg: 2.1,
  fat_per_kg: 0.8,
}

import { createInitialNutritionState } from './nutritionSeed'
import { createInitialUserProfile } from './personalSeed'

export function createInitialStoreState(): HypertrophyStoreState {
  const week2 = SEED_PROGRAM.weeks[1]
  const upperA = SEED_PROGRAM.workouts[0]
  const nutrition = createInitialNutritionState()
  return {
    version: 2,
    program: SEED_PROGRAM,
    exercises: SEED_EXERCISES,
    active_workout: buildActiveWorkoutFromTemplate(
      SEED_PROGRAM,
      upperA,
      SEED_EXERCISES,
      week2.week_number,
      week2.is_deload
    ),
    workout_history: createSeedHistory(),
    macro_profile: { ...DEFAULT_MACRO_PROFILE },
    nutrition,
    user_profile: createInitialUserProfile(nutrition.weight_logs),
  }
}
