import {
  ChevronDown,
  ChevronUp,
  Download,
  RefreshCw,
  RotateCcw,
  Scale,
  ShieldCheck,
  Upload,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { getTodayIso } from '../data/nutritionSeed'
import type { NutritionState } from '../types/nutrition'
import type {
  CoachingMode,
  DailyNeatLevel,
  MacroPreference,
  NutritionContextFlags,
  PersonalNutritionGoal,
  UserProfile,
} from '../types/personal'
import { calculateTrendWeight, shouldPauseCheckIn } from '../utils/personalEngine'

interface PersonalTabViewProps {
  profile: UserProfile
  nutrition: NutritionState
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
  onExportBackup: () => void
  onImportBackup: (rawJson: string) => void
  onResetTabulaRasa: () => void
}

const NEAT_OPTIONS: Array<{ id: DailyNeatLevel; label: string; sub: string }> = [
  { id: 'low', label: 'Sitzend', sub: '<5k Schr.' },
  { id: 'moderate', label: 'Moderat', sub: '7–9k' },
  { id: 'high', label: 'Aktiv', sub: '10–13k' },
  { id: 'very_high', label: 'Sehr hoch', sub: '14k+' },
]

export function PersonalTabView({
  profile,
  nutrition,
  onLogDailyWeight,
  onUpdateNutritionGoal,
  onUpdateCoachingMode,
  onUpdateBaselineActivity,
  onUpdateContextFlags,
  onApplyHabitsBackfill,
  onExportBackup,
  onImportBackup,
  onResetTabulaRasa,
}: PersonalTabViewProps) {
  const today = getTodayIso()
  const [contextOpen, setContextOpen] = useState(false)
  const [backfillOpen, setBackfillOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const importFileRef = useRef<HTMLInputElement | null>(null)

  const np = profile.nutrition_profile
  const exp = nutrition.expenditure

  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : '78.0'
  )

  const [bfDays, setBfDays] = useState(21)
  const [bfStartKg, setBfStartKg] = useState(
    latestWeight ? String(Math.round((latestWeight.scale_weight_kg + 1) * 10) / 10) : '79.0'
  )
  const [bfEndKg, setBfEndKg] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : '78.0'
  )
  const [bfAvgKcal, setBfAvgKcal] = useState(String(exp.target_kcal))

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

  // SVG Chart coordinates (last 21 days)
  const chartPoints = trendSeries.slice(-21)
  const svgW = 320
  const svgH = 120
  const padX = 12
  const padY = 14
  const allVals = chartPoints.flatMap((p) => [p.weight_kg, p.trend_weight])
  const minV = allVals.length > 0 ? Math.min(...allVals) - 0.3 : 75
  const maxV = allVals.length > 0 ? Math.max(...allVals) + 0.3 : 80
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

  const handleStepRate = (delta: number) => {
    const next = Math.max(-1.0, Math.min(0.6, Math.round((np.weekly_rate_pct + delta) * 100) / 100))
    const inferredGoal: PersonalNutritionGoal =
      next < -0.05 ? 'deficit' : next > 0.05 ? 'surplus' : 'maintenance'
    onUpdateNutritionGoal(inferredGoal, next)
  }

  return (
    <div className="pb-28">
      {/* iOS Safe-Area Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Profil</h1>
            <p className="text-xs text-[#8E8E8E]">
              {profile.display_name ? `${profile.display_name} · ` : ''}Energie, Ziel & Backup
            </p>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-[#161616] border border-white/[0.12] font-tech text-[10px] text-[#CCCCCC] shrink-0">
            {exp.is_adaptive_active ? 'TDEE adaptiv' : `${exp.data_days_count}/14 Tage`}
          </span>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* Energie-, Ziel- & Gewichts-Hub */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E8E8E]">
              <Scale className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>Energie-, Ziel- & Gewichts-Hub</span>
            </div>
            <span className="font-tech text-xs text-[#CCCCCC]">
              Trend {exp.trend_weight_kg.toFixed(1)} kg
            </span>
          </div>

          {/* Weight Input + EWMA Trend Chart */}
          <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.1] p-3 space-y-2.5">
            <div className="flex items-center justify-between text-[11px] text-[#8E8E8E]">
              <span>
                Gewichtstrend ({chartPoints.length} {chartPoints.length === 1 ? 'Tag' : 'Tage'})
              </span>
              <span>— Trend · • Waage</span>
            </div>
            {chartPoints.length >= 2 ? (
              <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-28 overflow-visible">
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
            ) : (
              <div className="py-4 text-center space-y-1">
                <div className="font-tech text-lg font-bold text-[#FFFFFF]">
                  {exp.trend_weight_kg.toFixed(1)} kg
                </div>
                <p className="text-xs text-[#8E8E8E]">
                  Ab Tag 2 erscheint hier deine geglättete Trendlinie.
                </p>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="78.0"
                aria-label="Aktuelles Gewicht in kg"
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
                className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0"
              >
                Waage loggen
              </button>
            </div>
          </div>

          {/* Goal Budget & Rate */}
          <div className="space-y-3 pt-1 n-divider">
            <div className="flex items-center justify-between pt-2">
              <div>
                <div className="text-xs text-[#8E8E8E]">
                  Zielbudget · TDEE {exp.current_tdee_kcal.toLocaleString('de-DE')} kcal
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
                  { id: 'deficit', label: 'Defizit', rate: -0.5, sub: '-0,5 %/Wo' },
                  { id: 'maintenance', label: 'Erhalt', rate: 0, sub: '0,0 %/Wo' },
                  { id: 'surplus', label: 'Aufbau', rate: 0.25, sub: '+0,25 %/Wo' },
                ] as const
              ).map((g) => (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => onUpdateNutritionGoal(g.id, g.rate)}
                  className={`touch-btn py-2 rounded-2xl border text-center ${
                    np.goal === g.id
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                  }`}
                >
                  <div className="text-xs font-bold">{g.label}</div>
                  <div className="text-[10px] opacity-75">{g.sub}</div>
                </button>
              ))}
            </div>

            {/* Coaching Mode */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#8E8E8E]">
                <span>Coaching-Modus</span>
                <span>{np.coaching_mode === 'coached' ? 'Auto-Makros' : 'Eigenes Budget'}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'coached', label: 'Coached', desc: 'Auto-Verteilung' },
                    { id: 'collaborative', label: 'Collaborative', desc: 'Eigene Zielwerte' },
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
                    <div className="text-xs font-bold">{m.label}</div>
                    <div className="text-[11px] opacity-75">{m.desc}</div>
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
                      className={`touch-btn py-1.5 rounded-full text-xs font-semibold border ${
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
                    <div className="text-[10px] text-[#8E8E8E]">Protein (g)</div>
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
                    <div className="text-[10px] text-[#8E8E8E]">Fett (g)</div>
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
                    <div className="text-[10px] text-[#8E8E8E]">Carbs (Auto)</div>
                    <div className="font-tech text-sm font-bold text-[#FFFFFF] pt-0.5">
                      {exp.target_carbs_g}g
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl bg-[#161616] border border-white/[0.1] px-3 py-2 font-tech text-xs">
                <span className="text-[#FFFFFF]">
                  {exp.target_protein_g}g P · {exp.target_carbs_g}g C · {exp.target_fat_g}g F
                </span>
                <span className="flex items-center gap-1 text-[10px] text-[#A3A3A3]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  {exp.fat_floor_protected ? 'Fett-Floor aktiv' : 'Geschützt'}
                </span>
              </div>
            </div>

            {/* NEAT Selection */}
            <div className="space-y-2 pt-2 n-divider">
              <div className="flex items-center justify-between text-xs text-[#8E8E8E]">
                <span>Alltagsaktivität (NEAT)</span>
                <span className="font-tech">×{exp.neat_factor}</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {NEAT_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onUpdateBaselineActivity(
                        opt.id,
                        np.baseline_activity.training_frequency_per_week
                      )
                    }
                    className={`touch-btn py-1.5 rounded-xl border text-center ${
                      np.baseline_activity.daily_neat_level === opt.id
                        ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                        : 'bg-[#161616] border-white/[0.08] text-[#9E9E9E]'
                    }`}
                  >
                    <div className="text-[11px] font-bold">{opt.label}</div>
                    <div className="text-[9px] opacity-75">{opt.sub}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Optional Context Flags & Backfill (Collapsed by default to stay ultra-clean) */}
            <div className="pt-2 n-divider">
              <button
                type="button"
                onClick={() => setContextOpen((v) => !v)}
                className="touch-btn w-full flex items-center justify-between text-xs text-[#8E8E8E] py-1"
              >
                <span>
                  Check-in Pause & Habits Backfill{pauseStatus.paused ? ' (aktiv)' : ''}
                </span>
                {contextOpen ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>

              {contextOpen && (
                <div className="pt-2.5 space-y-2.5 animate-pop">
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
                      <div>Kreatin gestartet</div>
                      <div className="text-[10px] opacity-75">
                        {np.context_flags.creatine_started_at ? 'Pausiert (14T)' : '14 Tage Pause'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateContextFlags({
                          is_diet_break: !np.context_flags.is_diet_break,
                        })
                      }
                      className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                        np.context_flags.is_diet_break
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                          : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
                      }`}
                    >
                      <div>Diet Break</div>
                      <div className="text-[10px] opacity-75">
                        {np.context_flags.is_diet_break ? 'Aktiv' : 'Check-in pausieren'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateContextFlags({
                          is_paused: !np.context_flags.is_paused,
                        })
                      }
                      className={`touch-btn px-3 py-2 rounded-2xl border text-left text-xs ${
                        np.context_flags.is_paused
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                          : 'bg-[#161616] border-white/[0.1] text-[#CCCCCC]'
                      }`}
                    >
                      <div>Urlaub / Krank</div>
                      <div className="text-[10px] opacity-75">
                        {np.context_flags.is_paused ? 'Pausiert' : 'Check-in pausieren'}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setBackfillOpen((v) => !v)}
                      className="touch-btn px-3 py-2 rounded-2xl border bg-[#161616] border-white/[0.1] text-[#CCCCCC] text-left text-xs flex items-center gap-1.5"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" />
                      <div>
                        <div>Habits Backfill</div>
                        <div className="text-[10px] opacity-75">14–30 Tage nachtragen</div>
                      </div>
                    </button>
                  </div>

                  {pauseStatus.paused && pauseStatus.reason && (
                    <div className="rounded-2xl bg-[#161616] border border-white/[0.14] p-2.5 text-xs text-[#CCCCCC]">
                      {pauseStatus.reason}
                    </div>
                  )}

                  {backfillOpen && (
                    <div className="n-card-soft p-3 space-y-2.5 animate-pop">
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>Tage (14–30)</span>
                          <input
                            type="number"
                            min={14}
                            max={30}
                            value={bfDays}
                            onChange={(e) => setBfDays(Number(e.target.value) || 21)}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>Ø kcal/Tag</span>
                          <input
                            type="number"
                            value={bfAvgKcal}
                            onChange={(e) => setBfAvgKcal(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>Startgewicht (kg)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={bfStartKg}
                            onChange={(e) => setBfStartKg(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>Aktuell (kg)</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={bfEndKg}
                            onChange={(e) => setBfEndKg(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const s = Number(bfStartKg.replace(',', '.')) || 79
                          const e = Number(bfEndKg.replace(',', '.')) || 78
                          const k = Number(bfAvgKcal) || 2300
                          onApplyHabitsBackfill(Math.max(14, Math.min(30, bfDays)), s, e, k)
                          setBackfillOpen(false)
                        }}
                        className="touch-btn w-full h-9 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold"
                      >
                        Backfill anwenden
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Simple JSON Backup (Export / Import + Reset) */}
        <section className="n-card p-4 space-y-3.5">
          <div>
            <h2 className="text-sm font-bold text-[#FFFFFF]">Backup & Daten</h2>
            <p className="text-xs text-[#8E8E8E] mt-0.5 leading-relaxed">
              Alle Daten liegen lokal auf diesem Gerät. Exportiere oder importiere jederzeit dein
              JSON-Backup.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onExportBackup}
              className="touch-btn h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-4 h-4" />
              <span>Export (.json)</span>
            </button>

            <input
              ref={importFileRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (!f) return
                f.text().then((txt) => onImportBackup(txt))
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={() => importFileRef.current?.click()}
              className="touch-btn h-11 rounded-full bg-[#161616] border border-white/[0.15] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Import (.json)</span>
            </button>
          </div>

          <div className="pt-2.5 n-divider">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="touch-btn w-full h-10 rounded-full bg-[#141414] border border-white/[0.1] text-xs text-[#8E8E8E] flex items-center justify-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Alle Daten zurücksetzen</span>
              </button>
            ) : (
              <div className="n-card-soft p-3 space-y-2.5 animate-pop">
                <p className="text-xs text-[#CCCCCC]">
                  Alle lokalen Daten löschen und frisch starten?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="touch-btn h-9 rounded-full bg-[#222222] text-xs font-semibold text-[#FFFFFF]"
                  >
                    Abbrechen
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmReset(false)
                      onResetTabulaRasa()
                    }}
                    className="touch-btn h-9 rounded-full bg-[#D71921] text-xs font-bold text-[#FFFFFF]"
                  >
                    Zurücksetzen
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}
