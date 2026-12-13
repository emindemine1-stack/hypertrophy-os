import {
  Activity,
  Calculator,
  Calendar,
  Dumbbell,
  Flame,
  HeartPulse,
  Moon,
  PauseCircle,
  Plus,
  RefreshCw,
  Scale,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Target,
  Zap,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { getTodayIso } from '../data/nutritionSeed'
import type { Exercise, MuscleGroup, ReadinessCheck } from '../types/hypertrophy'
import type { NutritionState } from '../types/nutrition'
import type {
  CoachingMode,
  DailyNeatLevel,
  ExercisePreference,
  IntraWorkoutPreset,
  MacroPreference,
  MainLiftKey,
  NutritionContextFlags,
  PersonalNutritionGoal,
  RecoveryLogEntry,
  UserProfile,
} from '../types/personal'
import {
  buildIntraPresetFood,
  calculateTrendWeight,
  estimate1RM,
  evaluateRecoveryDeloadFlag,
  shouldPauseCheckIn,
} from '../utils/personalEngine'

interface PersonalTabViewProps {
  profile: UserProfile
  nutrition: NutritionState
  exercises: Exercise[]
  activeWorkoutName: string
  activeReadiness: ReadinessCheck | null
  isDeload: boolean
  onLogDailyWeight: (weightKg: number) => void
  onUpdateNutritionGoal: (goal: PersonalNutritionGoal, weeklyRatePct: number) => void
  onUpdateCoachingMode: (
    mode: CoachingMode,
    macroPref: MacroPreference,
    collab?: { protein_g: number; fat_g: number; carbs_g: number }
  ) => void
  onUpdateBaselineActivity: (neat: DailyNeatLevel, freqPerWeek: number) => void
  onUpdateContextFlags: (patch: Partial<NutritionContextFlags>) => void
  onApplyHabitsBackfill: (days: number, startKg: number, endKg: number, avgKcal: number) => void
  onUpdateOneRepMax: (liftKey: MainLiftKey, weightKg: number, reps: number) => void
  onToggleWeakPoint: (muscle: MuscleGroup) => void
  onUpdateSplitConfig: (daysPerWeek: number, weekdays: string[], splitLabel: string) => void
  onSaveExercisePreference: (pref: ExercisePreference) => void
  onLogRecovery: (entry: Omit<RecoveryLogEntry, 'id'>) => void
  onToggleDeload: () => void
  onUpdateIntraPreset: (preset: IntraWorkoutPreset) => void
  onTransferIntraToFoodLog: () => void
}

const ALL_WEEKDAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
const WEAK_POINT_OPTIONS: MuscleGroup[] = [
  'Brust',
  'Rücken',
  'Schultern (Seite)',
  'Schultern (Hinten)',
  'Bizeps',
  'Trizeps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Waden',
]

const NEAT_OPTIONS: Array<{ id: DailyNeatLevel; label: string; sub: string }> = [
  { id: 'low', label: 'Sitzend', sub: '<5k Schr.' },
  { id: 'moderate', label: 'Moderat', sub: '7–9k' },
  { id: 'high', label: 'Aktiv', sub: '10–13k' },
  { id: 'very_high', label: 'Sehr hoch', sub: '14k+' },
]

export function PersonalTabView({
  profile,
  nutrition,
  exercises,
  activeWorkoutName,
  activeReadiness,
  isDeload,
  onLogDailyWeight,
  onUpdateNutritionGoal,
  onUpdateCoachingMode,
  onUpdateBaselineActivity,
  onUpdateContextFlags,
  onApplyHabitsBackfill,
  onUpdateOneRepMax,
  onToggleWeakPoint,
  onUpdateSplitConfig,
  onSaveExercisePreference,
  onLogRecovery,
  onToggleDeload,
  onUpdateIntraPreset,
  onTransferIntraToFoodLog,
}: PersonalTabViewProps) {
  const today = getTodayIso()
  const np = profile.nutrition_profile
  const tp = profile.training_profile
  const rec = profile.recovery_state
  const exp = nutrition.expenditure

  // Section 1: Weight & Habits Backfill state
  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : '82.0'
  )
  const [backfillOpen, setBackfillOpen] = useState(false)
  const [bfDays, setBfDays] = useState(21)
  const [bfStartKg, setBfStartKg] = useState('83.4')
  const [bfEndKg, setBfEndKg] = useState(latestWeight ? String(latestWeight.scale_weight_kg) : '81.9')
  const [bfAvgKcal, setBfAvgKcal] = useState('2420')

  // Section 2: 1RM Calculator & Feel Manager state
  const liftKeys = Object.keys(tp.one_rep_maxes) as MainLiftKey[]
  const [selectedLift, setSelectedLift] = useState<MainLiftKey>('incline_bench')
  const activeLift = tp.one_rep_maxes[selectedLift] ?? tp.one_rep_maxes.incline_bench
  const [rmWeight, setRmWeight] = useState(String(activeLift.source_weight_kg))
  const [rmReps, setRmReps] = useState(String(activeLift.source_reps))

  const [prefExId, setPrefExId] = useState(exercises[0]?.id ?? 'ex_incline_bb')
  const [prefFeel, setPrefFeel] = useState<1 | 2 | 3 | 4 | 5>(4)
  const [prefNote, setPrefNote] = useState('')
  const [prefSubId, setPrefSubId] = useState('')
  const [prefFormOpen, setPrefFormOpen] = useState(false)

  // Section 3: Daily Recovery Log state
  const latestRec = rec.history[0]
  const [recSleep, setRecSleep] = useState(latestRec ? latestRec.sleep_cycles : 5)
  const [recStress, setRecStress] = useState<1 | 2 | 3 | 4 | 5>(
    latestRec ? latestRec.stress_level : 2
  )
  const [recRhr, setRecRhr] = useState(
    latestRec?.resting_heart_rate ? String(latestRec.resting_heart_rate) : String(rec.baseline_rhr_bpm)
  )
  const [recSoreness, setRecSoreness] = useState<1 | 2 | 3 | 4 | 5>(
    latestRec ? latestRec.soreness_joint_score : 2
  )

  // Derived logic calculations
  const trendSeries = useMemo(
    () =>
      calculateTrendWeight(
        nutrition.weight_logs.map((w) => ({ date: w.date, weight_kg: w.scale_weight_kg }))
      ),
    [nutrition.weight_logs]
  )

  const pauseStatus = useMemo(
    () => shouldPauseCheckIn(np.context_flags, today),
    [np.context_flags, today]
  )

  const rmPreview = useMemo(() => {
    const w = Number(rmWeight.replace(',', '.')) || 0
    const r = Number(rmReps) || 1
    return estimate1RM(w, r)
  }, [rmWeight, rmReps])

  const recoveryEval = useMemo(
    () =>
      evaluateRecoveryDeloadFlag(
        rec.history,
        rec.baseline_rhr_bpm,
        exp.sustained_deficit_kcal,
        activeReadiness
      ),
    [rec.history, rec.baseline_rhr_bpm, exp.sustained_deficit_kcal, activeReadiness]
  )

  const intraSummary = useMemo(
    () => buildIntraPresetFood(profile.intra_workout_preset),
    [profile.intra_workout_preset]
  )

  const exerciseMap = useMemo(() => new Map(exercises.map((e) => [e.id, e])), [exercises])

  // SVG Chart coordinates (last 21 days)
  const chartPoints = trendSeries.slice(-21)
  const svgW = 320
  const svgH = 128
  const padX = 14
  const padY = 16
  const allVals = chartPoints.flatMap((p) => [p.weight_kg, p.trend_weight])
  const minV = allVals.length > 0 ? Math.min(...allVals) - 0.3 : 80
  const maxV = allVals.length > 0 ? Math.max(...allVals) + 0.3 : 84
  const xOf = (i: number) =>
    padX + (chartPoints.length > 1 ? (i / (chartPoints.length - 1)) * (svgW - padX * 2) : 0)
  const yOf = (v: number) =>
    svgH - padY - ((v - minV) / Math.max(0.2, maxV - minV)) * (svgH - padY * 2)
  const trendPolyline = chartPoints
    .map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.trend_weight).toFixed(1)}`)
    .join(' ')
  const scalePolyline = chartPoints
    .map((p, i) => `${xOf(i).toFixed(1)},${yOf(p.weight_kg).toFixed(1)}`)
    .join(' ')

  const handleSelectLift = (key: MainLiftKey) => {
    setSelectedLift(key)
    const found = tp.one_rep_maxes[key]
    if (found) {
      setRmWeight(String(found.source_weight_kg))
      setRmReps(String(found.source_reps))
    }
  }

  const handleStepRate = (delta: number) => {
    const next = Math.max(-1.0, Math.min(0.6, Math.round((np.weekly_rate_pct + delta) * 100) / 100))
    const inferredGoal: PersonalNutritionGoal =
      next < -0.05 ? 'deficit' : next > 0.05 ? 'surplus' : 'maintenance'
    onUpdateNutritionGoal(inferredGoal, next)
  }

  const handleToggleWeekday = (day: string) => {
    const cur = tp.split_config.active_weekdays
    const next = cur.includes(day) ? cur.filter((d) => d !== day) : [...cur, day]
    const ordered = ALL_WEEKDAYS.filter((d) => next.includes(d))
    if (ordered.length < 2) return
    onUpdateSplitConfig(ordered.length, ordered, `${ordered.length}-Tage Split (${ordered.join('/')})`)
  }

  return (
    <div className="px-3.5 pt-safe pb-28 space-y-4">
      {/* Header */}
      <header className="pt-3 flex items-start justify-between gap-2">
        <div>
          <div className="font-tech text-[11px] tracking-[0.14em] text-[#8E8E8E]">
            SYS.05 // PERSONAL HUB · SINGLE SOURCE OF TRUTH
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
            Profil & Steuerzentrale
          </h1>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-[#161616] border border-white/[0.12] font-tech text-[10px] text-[#CCCCCC] shrink-0">
          {exp.is_adaptive_active ? 'TDEE ADAPTIV' : `${exp.data_days_count}/14 TAGE`}
        </span>
      </header>

      {/* ===================================================================== */}
      {/* SEKTION 1: ENERGIE-, ZIEL- & GEWICHTS-HUB                             */}
      {/* ===================================================================== */}
      <section className="n-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-[11px] tracking-wider text-[#8E8E8E] uppercase">
            <Scale className="w-3.5 h-3.5 text-[#FFFFFF]" />
            <span>01 // ENERGIE-, ZIEL- & GEWICHTS-HUB</span>
          </div>
          <span className="font-tech text-[11px] text-[#CCCCCC]">
            TREND {exp.trend_weight_kg.toFixed(2)} KG
          </span>
        </div>

        {/* Weight Input + EWMA Trend Chart (Signal vs Noise) */}
        <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.1] p-3 space-y-2.5">
          <div className="flex items-center justify-between font-tech text-[10px] text-[#8E8E8E]">
            <span>SIGNAL VS. RAUSCHEN ({chartPoints.length} TAGE)</span>
            <span>— EWMA-TREND · • WAAGE</span>
          </div>
          <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-32 overflow-visible">
            <polyline
              fill="none"
              stroke="rgba(255,255,255,0.22)"
              strokeWidth="1.4"
              strokeDasharray="3 3"
              points={scalePolyline}
            />
            <polyline
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={trendPolyline}
            />
            {chartPoints.map((p, i) => (
              <circle
                key={p.date}
                cx={xOf(i)}
                cy={yOf(p.weight_kg)}
                r="2.6"
                fill="rgba(255,255,255,0.48)"
              />
            ))}
          </svg>
          <div className="flex items-center gap-2 pt-1">
            <input
              type="text"
              inputMode="decimal"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              placeholder="81.9"
              className="flex-1 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = Number(weightInput.replace(',', '.'))
                if (Number.isFinite(parsed) && parsed >= 35 && parsed <= 250) {
                  onLogDailyWeight(Math.round(parsed * 100) / 100)
                }
              }}
              className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold shrink-0"
            >
              WAAGE LOGGEN
            </button>
          </div>
        </div>

        {/* Goal & Coaching Mode Card (Strictly Neutral, Zero Pressure) */}
        <div className="space-y-3 pt-1 n-divider">
          <div className="flex items-center justify-between pt-2">
            <div>
              <div className="font-tech text-[10px] text-[#8E8E8E]">
                ZIELBUDGET · TDEE {exp.current_tdee_kcal.toLocaleString('de-DE')} KCAL
              </div>
              <div className="font-tech text-xl font-bold text-[#FFFFFF]">
                {exp.target_kcal.toLocaleString('de-DE')} kcal/Tag
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleStepRate(-0.1)}
                className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] font-tech text-xs font-bold text-[#FFFFFF]"
              >
                −
              </button>
              <span className="font-tech text-xs font-bold px-2 text-[#CCCCCC]">
                {np.weekly_rate_pct > 0 ? '+' : ''}
                {np.weekly_rate_pct.toFixed(1)} %/Wo
              </span>
              <button
                type="button"
                onClick={() => handleStepRate(0.1)}
                className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] font-tech text-xs font-bold text-[#FFFFFF]"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: 'deficit', label: 'DEFIZIT', rate: -0.5, sub: '-0,5 %/Wo' },
                { id: 'maintenance', label: 'ERHALT', rate: 0, sub: '0,0 %/Wo' },
                { id: 'surplus', label: 'AUFBAU', rate: 0.25, sub: '+0,25 %/Wo' },
              ] as const
            ).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onUpdateNutritionGoal(g.id, g.rate)}
                className={`touch-btn py-2 rounded-2xl border font-tech text-center ${
                  np.goal === g.id
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                }`}
              >
                <div className="text-[11px] font-bold">{g.label}</div>
                <div className="text-[10px] opacity-75">{g.sub}</div>
              </button>
            ))}
          </div>

          {/* Coached vs Collaborative Mode */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-tech text-[10px] text-[#8E8E8E]">
              <span>COACHING-MODUS</span>
              <span>{np.coaching_mode === 'coached' ? 'AUTO-MAKROS' : 'EIGENES BUDGET'}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(
                [
                  { id: 'coached', label: 'COACHED', desc: 'Auto-Verteilung' },
                  { id: 'collaborative', label: 'COLLABORATIVE', desc: 'Eigene Zielwerte' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onUpdateCoachingMode(m.id, np.macro_preference, {
                      protein_g: exp.target_protein_g,
                      fat_g: exp.target_fat_g,
                      carbs_g: exp.target_carbs_g,
                    })
                  }
                  className={`touch-btn px-3 py-2 rounded-2xl border text-left ${
                    np.coaching_mode === m.id
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                  }`}
                >
                  <div className="font-tech text-[11px] font-bold">{m.label}</div>
                  <div className="text-[10px] opacity-75">{m.desc}</div>
                </button>
              ))}
            </div>

            {np.coaching_mode === 'coached' ? (
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'balanced', label: 'Balanced' },
                    { id: 'high_carb', label: 'High-Carb' },
                    { id: 'lower_carb', label: 'Lower-Carb' },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onUpdateCoachingMode('coached', p.id)}
                    className={`touch-btn py-1.5 rounded-full font-tech text-[11px] font-bold border ${
                      np.macro_preference === p.id
                        ? 'bg-white/[0.16] border-white/40 text-[#FFFFFF]'
                        : 'bg-[#141414] border-white/[0.08] text-[#8E8E8E]'
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <div className="n-card-soft p-2.5 text-center space-y-1">
                  <div className="font-tech text-[10px] text-[#8E8E8E]">PROTEIN (G)</div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCoachingMode('collaborative', np.macro_preference, {
                          ...np.collaborative_macros,
                          protein_g: Math.max(100, exp.target_protein_g - 5),
                        })
                      }
                      className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                    >
                      −
                    </button>
                    <span className="font-tech text-xs font-bold">{exp.target_protein_g}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCoachingMode('collaborative', np.macro_preference, {
                          ...np.collaborative_macros,
                          protein_g: exp.target_protein_g + 5,
                        })
                      }
                      className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="n-card-soft p-2.5 text-center space-y-1">
                  <div className="font-tech text-[10px] text-[#8E8E8E]">FETT (G)</div>
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCoachingMode('collaborative', np.macro_preference, {
                          ...np.collaborative_macros,
                          fat_g: Math.max(40, exp.target_fat_g - 5),
                        })
                      }
                      className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                    >
                      −
                    </button>
                    <span className="font-tech text-xs font-bold">{exp.target_fat_g}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateCoachingMode('collaborative', np.macro_preference, {
                          ...np.collaborative_macros,
                          fat_g: exp.target_fat_g + 5,
                        })
                      }
                      className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="n-card-soft p-2.5 text-center space-y-1">
                  <div className="font-tech text-[10px] text-[#8E8E8E]">CARBS (AUTO)</div>
                  <div className="font-tech text-sm font-bold text-[#FFFFFF] pt-0.5">
                    {exp.target_carbs_g}g
                  </div>
                </div>
              </div>
            )}

            {/* Macro Summary + Protection Status */}
            <div className="flex items-center justify-between rounded-2xl bg-[#161616] border border-white/[0.1] px-3 py-2 font-tech text-xs">
              <span className="text-[#FFFFFF]">
                {exp.target_protein_g}g P · {exp.target_carbs_g}g C · {exp.target_fat_g}g F
              </span>
              <span className="flex items-center gap-1 text-[10px] text-[#A3A3A3]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#FFFFFF]" />
                {exp.fat_floor_protected ? 'Fett-Floor aktiv' : 'Fett & P geschützt'}
              </span>
            </div>
          </div>

          {/* Separate Baseline Activity: Daily NEAT vs Resistance Training Frequency */}
          <div className="space-y-2 pt-2 n-divider">
            <div className="flex items-center justify-between font-tech text-[10px] text-[#8E8E8E]">
              <span>BASELINE: NEAT (ALLTAG) VS. KRAFTTRAINING</span>
              <span>
                ×{exp.neat_factor} + {exp.training_factor}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1">
              {NEAT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateBaselineActivity(opt.id, np.baseline_activity.training_frequency_per_week)
                  }
                  className={`touch-btn py-1.5 rounded-xl border text-center ${
                    np.baseline_activity.daily_neat_level === opt.id
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.08] text-[#9E9E9E]'
                  }`}
                >
                  <div className="font-tech text-[10px] font-bold">{opt.label}</div>
                  <div className="text-[9px] opacity-75">{opt.sub}</div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Context & Pause Bar + Habits Backfill */}
        <div className="space-y-2.5 pt-2 n-divider">
          <div className="flex items-center justify-between">
            <span className="font-tech text-[10px] tracking-wider text-[#8E8E8E] uppercase">
              KONTEXT- & AUSZEIT-LEISTE (CHECK-IN SCHUTZ)
            </span>
            <button
              type="button"
              onClick={() => setBackfillOpen((v) => !v)}
              className="touch-btn px-2.5 py-1 rounded-full bg-white/[0.1] text-[#FFFFFF] font-tech text-[10px] font-bold flex items-center gap-1"
            >
              <RefreshCw className="w-3 h-3" />
              <span>HABITS BACKFILL</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() =>
                onUpdateContextFlags({
                  creatine_started_at: np.context_flags.creatine_started_at ? null : today,
                })
              }
              className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                np.context_flags.creatine_started_at
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                  : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
              }`}
            >
              <div className="font-tech text-[11px]">KREATIN GESTARTET</div>
              <div className="text-[10px] opacity-75">
                {np.context_flags.creatine_started_at ? `Aktiv ab ${np.context_flags.creatine_started_at}` : '14 Tage Pause'}
              </div>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateContextFlags({
                  carb_shift_at: np.context_flags.carb_shift_at ? null : today,
                })
              }
              className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                np.context_flags.carb_shift_at
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                  : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
              }`}
            >
              <div className="font-tech text-[11px]">DIÄT- / CARB-WECHSEL</div>
              <div className="text-[10px] opacity-75">
                {np.context_flags.carb_shift_at ? `Aktiv ab ${np.context_flags.carb_shift_at}` : '14 Tage Pause'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onUpdateContextFlags({ is_diet_break: !np.context_flags.is_diet_break })}
              className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                np.context_flags.is_diet_break
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                  : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
              }`}
            >
              <div className="font-tech text-[11px]">DIET BREAK</div>
              <div className="text-[10px] opacity-75">
                {np.context_flags.is_diet_break ? 'Aktiv (Erhalt)' : 'Pause auf Erhalt'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => onUpdateContextFlags({ is_paused: !np.context_flags.is_paused })}
              className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                np.context_flags.is_paused
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                  : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
              }`}
            >
              <div className="font-tech text-[11px]">URLAUB / KRANKHEIT</div>
              <div className="text-[10px] opacity-75">
                {np.context_flags.is_paused ? 'Check-ins pausiert' : 'Algorithmus pausieren'}
              </div>
            </button>
          </div>

          {pauseStatus.paused && (
            <div className="rounded-2xl bg-[#161616] border border-white/[0.16] p-3 flex items-start gap-2 text-xs animate-pop">
              <PauseCircle className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" />
              <div className="text-[#CCCCCC] leading-relaxed">{pauseStatus.reason}</div>
            </div>
          )}

          {backfillOpen && (
            <div className="n-card-soft p-3 space-y-2.5 animate-pop">
              <div className="font-tech text-[11px] font-bold text-[#FFFFFF]">
                HABITS BACKFILL (14–30 TAGE ALT-DATEN)
              </div>
              <p className="text-xs text-[#9E9E9E]">
                Trage deine letzten {bfDays} Tage nach, damit der adaptive TDEE sofort präzise
                startet — ganz ohne 2 Wochen Wartezeit.
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {[14, 21, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setBfDays(d)}
                    className={`touch-btn h-8 rounded-full font-tech text-xs font-bold border ${
                      bfDays === d
                        ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                        : 'bg-[#0D0D0D] border-white/[0.12] text-[#9E9E9E]'
                    }`}
                  >
                    {d} TAGE
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div>
                  <label className="font-tech text-[10px] text-[#8E8E8E]">START (KG)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={bfStartKg}
                    onChange={(e) => setBfStartKg(e.target.value)}
                    className="w-full h-9 px-2.5 mt-0.5 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                  />
                </div>
                <div>
                  <label className="font-tech text-[10px] text-[#8E8E8E]">HEUTE (KG)</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={bfEndKg}
                    onChange={(e) => setBfEndKg(e.target.value)}
                    className="w-full h-9 px-2.5 mt-0.5 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                  />
                </div>
                <div>
                  <label className="font-tech text-[10px] text-[#8E8E8E]">Ø KCAL/TAG</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={bfAvgKcal}
                    onChange={(e) => setBfAvgKcal(e.target.value)}
                    className="w-full h-9 px-2.5 mt-0.5 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const s = Number(bfStartKg.replace(',', '.')) || 83
                  const e = Number(bfEndKg.replace(',', '.')) || 82
                  const k = Number(bfAvgKcal) || 2400
                  onApplyHabitsBackfill(bfDays, s, e, k)
                  setBackfillOpen(false)
                }}
                className="touch-btn w-full h-10 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold"
              >
                {bfDays} TAGE NACHTRAGEN & TDEE BERECHNEN
              </button>
            </div>
          )}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SEKTION 2: TRAININGS-SETUP & KRAFTWERTE                               */}
      {/* ===================================================================== */}
      <section className="n-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-[11px] tracking-wider text-[#8E8E8E] uppercase">
            <Dumbbell className="w-3.5 h-3.5 text-[#FFFFFF]" />
            <span>02 // TRAININGS-SETUP & KRAFTWERTE</span>
          </div>
          <span className="font-tech text-[10px] text-[#8E8E8E]">SYNC → WORKOUT</span>
        </div>

        {/* 1RM Overview & Sub-Maximal Calculator (<= 6 Reps / AMRAP) */}
        <div className="n-card-soft p-3.5 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-tech text-xs font-bold text-[#FFFFFF]">
              <Calculator className="w-3.5 h-3.5" />
              <span>1RM-RECHNER (OHNE MAXIMALVERSUCH)</span>
            </div>
            <span className="font-tech text-sm font-bold text-[#FFFFFF]">
              e1RM {rmPreview.e1rm_kg} kg
            </span>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {liftKeys.map((key) => {
              const entry = tp.one_rep_maxes[key]
              const active = selectedLift === key
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleSelectLift(key)}
                  className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[11px] whitespace-nowrap border ${
                    active
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                      : 'bg-[#0E0E0E] border-white/[0.1] text-[#9E9E9E]'
                  }`}
                >
                  {entry.label.split(' ')[0]} · {entry.e1rm_kg}kg
                </button>
              )
            })}
          </div>

          <div className="grid grid-cols-3 gap-2 items-end">
            <div>
              <label className="font-tech text-[10px] text-[#8E8E8E]">GEWICHT (KG)</label>
              <input
                type="text"
                inputMode="decimal"
                value={rmWeight}
                onChange={(e) => setRmWeight(e.target.value)}
                className="w-full h-10 px-3 mt-1 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-center text-[#FFFFFF]"
              />
            </div>
            <div>
              <label className="font-tech text-[10px] text-[#8E8E8E]">REPS (≤ 6 / AMRAP)</label>
              <input
                type="text"
                inputMode="numeric"
                value={rmReps}
                onChange={(e) => setRmReps(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full h-10 px-3 mt-1 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-center text-[#FFFFFF]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                const w = Number(rmWeight.replace(',', '.'))
                const r = Number(rmReps)
                if (w > 0 && r >= 1) onUpdateOneRepMax(selectedLift, w, r)
              }}
              className="touch-btn h-10 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold"
            >
              ÜBERNEHMEN
            </button>
          </div>

          <p className="text-[11px] text-[#9E9E9E]">{rmPreview.method_note}</p>

          {/* %1RM Training Zones */}
          <div className="grid grid-cols-5 gap-1 pt-1">
            {rmPreview.zones.map((z) => (
              <div
                key={z.pct}
                className="rounded-xl bg-[#0D0D0D] border border-white/[0.08] py-1.5 text-center font-tech"
              >
                <div className="text-[10px] text-[#8E8E8E]">{z.pct}%</div>
                <div className="text-xs font-bold text-[#FFFFFF]">{z.kg}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Weak-Point Picker (2–3 Priority Muscles synced to Volume Tracker) */}
        <div className="space-y-2 pt-2 n-divider">
          <div className="flex items-center justify-between font-tech text-[11px]">
            <span className="flex items-center gap-1.5 text-[#CCCCCC]">
              <Target className="w-3.5 h-3.5" />
              WEAK POINTS ({tp.weak_points.length}/3 PRIORISIERT IM VOLUMEN)
            </span>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {WEAK_POINT_OPTIONS.map((muscle) => {
              const selected = tp.weak_points.includes(muscle)
              return (
                <button
                  key={muscle}
                  type="button"
                  onClick={() => onToggleWeakPoint(muscle)}
                  className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[11px] border ${
                    selected
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                      : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                  }`}
                >
                  {selected ? '★ ' : ''}
                  {muscle}
                </button>
              )
            })}
          </div>
        </div>

        {/* Split & Training Weekdays Picker */}
        <div className="space-y-2 pt-2 n-divider">
          <div className="flex items-center justify-between font-tech text-[11px] text-[#CCCCCC]">
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" />
              SPLIT // {tp.split_config.days_per_week} TAGE / WOCHE
            </span>
            <span className="text-[10px] text-[#8E8E8E]">{tp.split_config.split_label}</span>
          </div>
          <div className="grid grid-cols-7 gap-1">
            {ALL_WEEKDAYS.map((day) => {
              const active = tp.split_config.active_weekdays.includes(day)
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleToggleWeekday(day)}
                  className={`touch-btn h-9 rounded-full font-tech text-xs font-bold border ${
                    active
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.1] text-[#7D7D7D]'
                  }`}
                >
                  {day}
                </button>
              )
            })}
          </div>
        </div>

        {/* "Feel" & Joint Manager (Preferred Substitutions synced to Workout Swap Sheet) */}
        <div className="space-y-2.5 pt-2 n-divider">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-tech text-[11px] text-[#CCCCCC]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              „FEEL“ & GELENK-MANAGER
            </span>
            <button
              type="button"
              onClick={() => setPrefFormOpen((v) => !v)}
              className="touch-btn px-2.5 py-1 rounded-full bg-white/[0.1] text-[#FFFFFF] font-tech text-[10px] font-bold flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>NOTIZ / TAUSCH</span>
            </button>
          </div>

          {prefFormOpen && (
            <div className="n-card-soft p-3 space-y-2.5 animate-pop">
              <select
                value={prefExId}
                onChange={(e) => setPrefExId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF]"
              >
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
              <div className="flex items-center justify-between">
                <span className="font-tech text-[10px] text-[#8E8E8E]">FEEL-RATING (1–5)</span>
                <div className="flex gap-1">
                  {([1, 2, 3, 4, 5] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setPrefFeel(r)}
                      className={`w-7 h-7 rounded-full font-tech text-xs font-bold ${
                        prefFeel === r ? 'bg-[#FFFFFF] text-[#000000]' : 'bg-[#0D0D0D] text-[#8E8E8E]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>
              <select
                value={prefSubId}
                onChange={(e) => setPrefSubId(e.target.value)}
                className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF]"
              >
                <option value="">Bevorzugte Alternative (optional)</option>
                {exercises
                  .filter((e) => e.id !== prefExId)
                  .map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      Alternative: {ex.name}
                    </option>
                  ))}
              </select>
              <input
                type="text"
                value={prefNote}
                onChange={(e) => setPrefNote(e.target.value)}
                placeholder="Gelenk-Notiz (z. B. Kurzhantel statt SZ bei Ellbogen)"
                className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF]"
              />
              <button
                type="button"
                onClick={() => {
                  onSaveExercisePreference({
                    exercise_id: prefExId,
                    feel_rating: prefFeel,
                    joint_pain_note: prefNote.trim() || undefined,
                    preferred_substitution_id: prefSubId || undefined,
                  })
                  setPrefNote('')
                  setPrefSubId('')
                  setPrefFormOpen(false)
                }}
                className="touch-btn w-full h-9 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold"
              >
                SPEICHERN & IM WORKOUT PRIORISIEREN
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            {tp.exercise_preferences.map((pref) => {
              const ex = exerciseMap.get(pref.exercise_id)
              const sub = pref.preferred_substitution_id
                ? exerciseMap.get(pref.preferred_substitution_id)
                : null
              if (!ex) return null
              return (
                <div
                  key={pref.exercise_id}
                  className="n-card-soft p-3 space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#FFFFFF] truncate">{ex.name}</span>
                    <span className="font-tech text-[11px] px-2 py-0.5 rounded-full bg-white/[0.1] text-[#FFFFFF] shrink-0">
                      FEEL {pref.feel_rating}/5
                    </span>
                  </div>
                  {pref.joint_pain_note && (
                    <p className="text-[#9E9E9E]">{pref.joint_pain_note}</p>
                  )}
                  {sub && (
                    <div className="font-tech text-[10px] text-[#CCCCCC]">
                      ⇄ BEVORZUGTER TAUSCH: {sub.name}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* SEKTION 3: REGENERATION, SCHLAF & DELOAD-RADAR                        */}
      {/* ===================================================================== */}
      <section className="n-card p-4 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-[11px] tracking-wider text-[#8E8E8E] uppercase">
            <HeartPulse className="w-3.5 h-3.5 text-[#FFFFFF]" />
            <span>03 // REGENERATION, SCHLAF & DELOAD-RADAR</span>
          </div>
          <span className="font-tech text-[10px] text-[#CCCCCC]">
            Ø {recoveryEval.avg_sleep_cycles} / 5 ZYK
          </span>
        </div>

        {/* Cross-Module Smart Status Banner (Workout + Food + Recovery) */}
        <div
          className={`rounded-2xl p-3.5 space-y-2 border ${
            recoveryEval.status === 'deload_recommended'
              ? 'bg-[#1A0809] border-[#D71921]'
              : 'bg-[#161616] border-white/[0.14]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-tech text-[10px] text-[#CCCCCC] uppercase">
                SMART STATUS BANNER // WORKOUT × FOOD × RECOVERY
              </div>
              <div className="text-sm font-bold text-[#FFFFFF] mt-0.5">
                {recoveryEval.headline}
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[#FFFFFF] shrink-0 mt-0.5" />
          </div>
          <p className="text-xs text-[#CCCCCC] leading-relaxed">{recoveryEval.summary}</p>
          {recoveryEval.deficit_note && (
            <p className="text-xs text-[#A3A3A3] pt-1.5 border-t border-dashed border-white/[0.12]">
              {recoveryEval.deficit_note}
            </p>
          )}
          {recoveryEval.liss_note && (
            <div className="flex items-start gap-2 text-xs text-[#CCCCCC] pt-1.5 border-t border-dashed border-white/[0.12]">
              <Activity className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0 mt-0.5" />
              <span>{recoveryEval.liss_note}</span>
            </div>
          )}
          {recoveryEval.suggest_deload && !isDeload && (
            <button
              type="button"
              onClick={onToggleDeload}
              className="touch-btn w-full h-10 rounded-full bg-[#D71921] text-[#FFFFFF] font-tech text-xs font-bold uppercase mt-1"
            >
              DELOAD-MODUS JETZT AKTIVIEREN (-20 % VOLUMEN)
            </button>
          )}
        </div>

        {/* Visual 5-Cycle Sleep Gauge (5 × 90 Min = 7.5 h) */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-tech text-[11px]">
            <span className="flex items-center gap-1.5 text-[#CCCCCC]">
              <Moon className="w-3.5 h-3.5" />
              SCHLAFZYKLEN (ZIEL: 5 ZYKLEN = 7,5 STD.)
            </span>
            <span className="text-[#FFFFFF] font-bold">
              {recSleep} Zyklen ({(recSleep * 1.5).toFixed(1)} h)
            </span>
          </div>
          <div className="grid grid-cols-5 gap-1.5">
            {[1, 2, 3, 4, 5].map((cyc) => (
              <button
                key={cyc}
                type="button"
                onClick={() => setRecSleep(cyc)}
                className={`touch-btn h-8 rounded-full font-tech text-xs font-bold border ${
                  cyc <= recSleep
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.1] text-[#7D7D7D]'
                }`}
              >
                {cyc}
              </button>
            ))}
          </div>
        </div>

        {/* Stress, Resting HR, Soreness/Joint Quick Log */}
        <div className="grid grid-cols-3 gap-2">
          <div className="n-card-soft p-2.5 space-y-1.5 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">STRESS (1–5)</div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setRecStress(Math.max(1, recStress - 1) as 1 | 2 | 3 | 4 | 5)}
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                −
              </button>
              <span className="font-tech text-sm font-bold">{recStress}</span>
              <button
                type="button"
                onClick={() => setRecStress(Math.min(5, recStress + 1) as 1 | 2 | 3 | 4 | 5)}
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>

          <div className="n-card-soft p-2.5 space-y-1.5 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">RUHEPULS (OPT.)</div>
            <input
              type="text"
              inputMode="numeric"
              value={recRhr}
              onChange={(e) => setRecRhr(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="54"
              className="w-full h-6 bg-transparent text-center font-tech text-sm font-bold text-[#FFFFFF] focus:outline-none"
            />
          </div>

          <div className="n-card-soft p-2.5 space-y-1.5 text-center">
            <div className="font-tech text-[10px] text-[#8E8E8E]">KATER/GELENK</div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setRecSoreness(Math.max(1, recSoreness - 1) as 1 | 2 | 3 | 4 | 5)}
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                −
              </button>
              <span className="font-tech text-sm font-bold">{recSoreness}</span>
              <button
                type="button"
                onClick={() => setRecSoreness(Math.min(5, recSoreness + 1) as 1 | 2 | 3 | 4 | 5)}
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onLogRecovery({
              date: today,
              sleep_cycles: recSleep,
              stress_level: recStress,
              resting_heart_rate: recRhr ? Number(recRhr) : null,
              soreness_joint_score: recSoreness,
            })
          }
          className="touch-btn w-full h-10 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold tracking-wider uppercase"
        >
          RECOVERY-CHECK HEUTE SPEICHERN
        </button>
      </section>

      {/* ===================================================================== */}
      {/* SEKTION 4: INTRA-WORKOUT & SUPPLEMENT-PRESETS                         */}
      {/* ===================================================================== */}
      <section className="n-card p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-tech text-[11px] tracking-wider text-[#8E8E8E] uppercase">
            <Flame className="w-3.5 h-3.5 text-[#FFFFFF]" />
            <span>04 // INTRA-WORKOUT & SUPPLEMENT-PRESET</span>
          </div>
          <span className="font-tech text-xs font-bold text-[#FFFFFF]">
            {intraSummary.totalKcal} KCAL
          </span>
        </div>

        <div className="text-xs text-[#A3A3A3]">
          Aktiver Tag: <strong className="text-[#FFFFFF]">{activeWorkoutName}</strong> · Formel
          wird automatisch mit dem Food-Log synchronisiert.
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="n-card-soft p-2.5 text-center space-y-1.5">
            <div className="font-tech text-[10px] text-[#8E8E8E]">EAAs (G)</div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    eaas_g: Math.max(0, profile.intra_workout_preset.eaas_g - 2),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                −
              </button>
              <span className="font-tech text-sm font-bold">
                {profile.intra_workout_preset.eaas_g}g
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    eaas_g: Math.min(25, profile.intra_workout_preset.eaas_g + 2),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>

          <div className="n-card-soft p-2.5 text-center space-y-1.5">
            <div className="font-tech text-[10px] text-[#8E8E8E]">CARBS (G)</div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    carbs_g: Math.max(0, profile.intra_workout_preset.carbs_g - 5),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                −
              </button>
              <span className="font-tech text-sm font-bold">
                {profile.intra_workout_preset.carbs_g}g
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    carbs_g: Math.min(80, profile.intra_workout_preset.carbs_g + 5),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>

          <div className="n-card-soft p-2.5 text-center space-y-1.5">
            <div className="font-tech text-[10px] text-[#8E8E8E]">NATRIUM (MG)</div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    sodium_mg: Math.max(0, profile.intra_workout_preset.sodium_mg - 100),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                −
              </button>
              <span className="font-tech text-sm font-bold">
                {profile.intra_workout_preset.sodium_mg}
              </span>
              <button
                type="button"
                onClick={() =>
                  onUpdateIntraPreset({
                    ...profile.intra_workout_preset,
                    sodium_mg: Math.min(1500, profile.intra_workout_preset.sodium_mg + 100),
                  })
                }
                className="w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
              >
                +
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onTransferIntraToFoodLog}
          className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5"
        >
          <Zap className="w-4 h-4" />
          <span>
            HEUTE INS FOOD-LOG ÜBERNEHMEN ({profile.intra_workout_preset.eaas_g}G EAA +{' '}
            {profile.intra_workout_preset.carbs_g}G CARBS)
          </span>
        </button>
      </section>
    </div>
  )
}
