import {
  Activity,
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronUp,
  Compass,
  Copy,
  Download,
  Globe,
  HeartPulse,
  Info,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { getTodayIso } from '../data/nutritionSeed'
import { useLanguage } from '../i18n/LanguageContext'
import type { MacroProfile } from '../types/hypertrophy'
import type { NutritionState } from '../types/nutrition'
import type {
  CoachingMode,
  DailyNeatLevel,
  MacroPreference,
  NutritionContextFlags,
  PersonalNutritionGoal,
  UserProfile,
} from '../types/personal'
import { getGeminiApiKey, setGeminiApiKey } from '../utils/foodWaterfall'
import {
  getLocalizedHealthText,
  HEALTH_PROFILE_CHANGED_EVENT,
  readHealthProfile,
  type HealthCustomizationProfile,
} from '../utils/healthProfileStore'
import { calculateTrendWeight, shouldPauseCheckIn } from '../utils/personalEngine'
import { playUiTick, useSoundEnabled } from '../utils/soundEngine'
import { WeightTrendChart } from './WeightTrendChart'

const LAST_BACKUP_STORAGE_KEY = 'hypertrophy_os_last_backup_at'
const BACKUP_WARN_MS = 14 * 24 * 60 * 60 * 1000

function readLastBackupAt(): number | null {
  try {
    const raw = window.localStorage.getItem(LAST_BACKUP_STORAGE_KEY)
    if (!raw) return null
    const n = Number(raw)
    return Number.isFinite(n) && n > 0 ? n : null
  } catch {
    return null
  }
}

function writeLastBackupAt(ts: number): void {
  try {
    window.localStorage.setItem(LAST_BACKUP_STORAGE_KEY, String(ts))
  } catch {
    // ignore storage errors
  }
}

interface PersonalTabViewProps {
  profile: UserProfile
  nutrition: NutritionState
  macroProfile: MacroProfile
  loggedDaysCount?: number
  onLogDailyWeight: (weightKg: number) => void
  onUpdateNutritionGoal: (goal: PersonalNutritionGoal, weeklyRatePct: number) => void
  onUpdateCoachingMode: (
    mode: CoachingMode,
    macroPref: MacroPreference,
    collab?: { protein_g: number; fat_g: number; carbs_g: number }
  ) => void
  onUpdateBaselineActivity: (neat: DailyNeatLevel, freqPerWeek: number) => void
  onUpdateBodySettings: (patch: Partial<MacroProfile>) => void
  onUpdateContextFlags: (patch: Partial<NutritionContextFlags>) => void
  onApplyHabitsBackfill: (days: number, startKg: number, endKg: number, avgKcal: number) => void
  onStartAppTour: () => void
  onOpenHealthCheck?: () => void
  onCopyAiSummary: () => void
  onExportBackup: () => void
  onImportBackup: (rawJson: string) => void
  onResetTabulaRasa: () => void
}

export function PersonalTabView({
  profile,
  nutrition,
  macroProfile,
  loggedDaysCount = 0,
  onLogDailyWeight,
  onUpdateNutritionGoal,
  onUpdateCoachingMode,
  onUpdateBaselineActivity,
  onUpdateBodySettings,
  onUpdateContextFlags,
  onApplyHabitsBackfill,
  onStartAppTour,
  onOpenHealthCheck,
  onCopyAiSummary,
  onExportBackup,
  onImportBackup,
  onResetTabulaRasa,
}: PersonalTabViewProps) {
  const { lang, setLang, tr, locale } = useLanguage()
  const [soundEnabled, setSoundEnabledState] = useSoundEnabled()
  const today = getTodayIso()
  const [todayBaseMs] = useState(() => Date.now())
  const [calcOpen, setCalcOpen] = useState(false)
  const [contextOpen, setContextOpen] = useState(false)
  const [backfillOpen, setBackfillOpen] = useState(false)
  const [confirmReset, setConfirmReset] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [tdeePopoverOpen, setTdeePopoverOpen] = useState(false)
  const [lastBackupAt, setLastBackupAt] = useState<number | null>(() => readLastBackupAt())
  const [geminiKey, setGeminiKeyState] = useState(() => getGeminiApiKey())
  const [geminiSaved, setGeminiSaved] = useState(false)
  const [healthProfile, setHealthProfile] = useState<HealthCustomizationProfile | null>(() =>
    readHealthProfile()
  )
  const importFileRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    const sync = () => setHealthProfile(readHealthProfile())
    window.addEventListener(HEALTH_PROFILE_CHANGED_EVENT, sync)
    return () => window.removeEventListener(HEALTH_PROFILE_CHANGED_EVENT, sync)
  }, [])

  const backupWarningNeeded =
    loggedDaysCount >= 3 && (!lastBackupAt || todayBaseMs - lastBackupAt > BACKUP_WARN_MS)

  const handleExportWithTimestamp = () => {
    const now = Date.now()
    writeLastBackupAt(now)
    setLastBackupAt(now)
    onExportBackup()
  }

  const lastBackupLabel = lastBackupAt
    ? new Date(lastBackupAt).toLocaleDateString(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : tr('Nie', 'Never')

  const np = profile.nutrition_profile
  const exp = nutrition.expenditure

  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : '78.0'
  )

  const currentWeightKg = exp.trend_weight_kg || latestWeight?.scale_weight_kg || 78
  const [targetWeightText, setTargetWeightText] = useState(() => {
    const defaultDelta = np.goal === 'deficit' ? -4 : np.goal === 'surplus' ? 3 : -3
    return String(Math.max(40, Math.round((currentWeightKg + defaultDelta) * 2) / 2))
  })

  const [bfDays, setBfDays] = useState('21')
  const [bfStartKg, setBfStartKg] = useState(
    latestWeight ? String(Math.round((latestWeight.scale_weight_kg + 1) * 10) / 10) : '79.0'
  )
  const [bfEndKg, setBfEndKg] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : '78.0'
  )
  const [bfAvgKcal, setBfAvgKcal] = useState(String(exp.target_kcal))

  // Weight & Calorie Forecast (7,700 kcal ≈ 1 kg bodyweight change)
  const forecast = useMemo(() => {
    const parsedTarget = Number(targetWeightText.replace(',', '.'))
    const targetKg =
      Number.isFinite(parsedTarget) && parsedTarget >= 35 && parsedTarget <= 250
        ? Math.round(parsedTarget * 10) / 10
        : currentWeightKg

    const dailyDeltaKcal = exp.target_kcal - exp.current_tdee_kcal
    const weeklyDeltaKg = (dailyDeltaKcal * 7) / 7700

    const formatShortDate = (daysAhead: number) =>
      new Date(todayBaseMs + daysAhead * 86400000).toLocaleDateString(locale, {
        day: '2-digit',
        month: 'short',
      })

    const formatFullDate = (daysAhead: number) =>
      new Date(todayBaseMs + daysAhead * 86400000).toLocaleDateString(locale, {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })

    const milestones = [4, 8, 12].map((weeks) => ({
      weeks,
      dateLabel: formatShortDate(weeks * 7),
      projectedKg: Math.max(35, Math.round((currentWeightKg + weeklyDeltaKg * weeks) * 10) / 10),
    }))

    const diffKg = Math.round((targetKg - currentWeightKg) * 10) / 10
    const isReached = Math.abs(diffKg) < 0.15
    const sameDirection =
      !isReached &&
      Math.abs(dailyDeltaKcal) >= 25 &&
      Math.sign(diffKg) === Math.sign(dailyDeltaKcal)

    const currentGoalProjection = sameDirection
      ? (() => {
          const days = Math.min(730, Math.ceil((Math.abs(diffKg) * 7700) / Math.abs(dailyDeltaKcal)))
          return {
            days,
            weeks: Math.round((days / 7) * 10) / 10,
            dateLabel: formatFullDate(days),
          }
        })()
      : null

    // 3 Calorie Scenarios to reach targetKg (or cut/bulk reference if target === current)
    const isCuttingTarget = diffKg <= 0
    const scenarioDefs = isCuttingTarget
      ? [
          { id: 'gentle', label: tr('Sanft', 'Gentle'), delta: -300 },
          { id: 'moderate', label: tr('Standard', 'Moderate'), delta: -500 },
          { id: 'faster', label: tr('Zügig', 'Faster'), delta: -700 },
        ]
      : [
          { id: 'lean', label: 'Lean Bulk', delta: 200 },
          { id: 'moderate', label: tr('Standard', 'Moderate'), delta: 350 },
          { id: 'faster', label: tr('Zügig', 'Faster'), delta: 500 },
        ]

    const scenarios = scenarioDefs.map((s) => {
      const kcal = Math.max(1350, Math.round((exp.current_tdee_kcal + s.delta) / 10) * 10)
      const effectiveDelta = kcal - exp.current_tdee_kcal
      const wkKg = Math.round(((effectiveDelta * 7) / 7700) * 100) / 100
      const ratePct =
        Math.round(((wkKg / Math.max(40, currentWeightKg)) * 100) * 20) / 20
      const days =
        !isReached && Math.abs(effectiveDelta) >= 25
          ? Math.min(730, Math.ceil((Math.abs(diffKg) * 7700) / Math.abs(effectiveDelta)))
          : null
      return {
        ...s,
        kcal,
        effectiveDelta,
        wkKg,
        ratePct: Math.max(-1.0, Math.min(0.6, ratePct)),
        goalType: (effectiveDelta < 0 ? 'deficit' : 'surplus') as PersonalNutritionGoal,
        weeks: days ? Math.round((days / 7) * 10) / 10 : null,
        dateLabel: days ? formatShortDate(days) : null,
        fullDateLabel: days ? formatFullDate(days) : null,
        isCurrent: Math.abs(kcal - exp.target_kcal) <= 55,
      }
    })

    return {
      targetKg,
      diffKg,
      isReached,
      dailyDeltaKcal,
      weeklyDeltaKg: Math.round(weeklyDeltaKg * 100) / 100,
      milestones,
      currentGoalProjection,
      scenarios,
    }
  }, [targetWeightText, currentWeightKg, exp.target_kcal, exp.current_tdee_kcal, todayBaseMs, locale, tr])

  const neatOptions: Array<{ id: DailyNeatLevel; label: string; sub: string }> = [
    { id: 'low', label: tr('Sitzend', 'Sedentary'), sub: tr('<5k Schr.', '<5k') },
    { id: 'moderate', label: tr('Moderat', 'Moderate'), sub: '7–9k' },
    { id: 'high', label: tr('Aktiv', 'Active'), sub: '10–13k' },
    { id: 'very_high', label: tr('Sehr hoch', 'Very high'), sub: '14k+' },
  ]

  const trendSeries = useMemo(
    () =>
      calculateTrendWeight(
        nutrition.weight_logs.map((w) => ({ date: w.date, weight_kg: w.scale_weight_kg }))
      ),
    [nutrition.weight_logs]
  )

  const pauseStatus = useMemo(
    () => shouldPauseCheckIn(np.context_flags, today, lang),
    [np.context_flags, today, lang]
  )

  const handleStepRate = (delta: number) => {
    const next = Math.max(-1.0, Math.min(0.6, Math.round((np.weekly_rate_pct + delta) * 100) / 100))
    const inferredGoal: PersonalNutritionGoal =
      next < -0.05 ? 'deficit' : next > 0.05 ? 'surplus' : 'maintenance'
    onUpdateNutritionGoal(inferredGoal, next)
  }

  return (
    <div className="pb-28">
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">
              {tr('Profil', 'Profile')}
            </h1>
            <p className="text-xs text-[#8E8E8E] truncate">
              {profile.display_name ? `${profile.display_name} · ` : ''}
              {tr('Gewicht, Energie & Ziel', 'Weight, energy & goal')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="profile-tdee-calib-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setTdeePopoverOpen((v) => !v)
              }}
              className={`touch-btn px-2.5 h-8 rounded-full border font-tech text-[10px] inline-flex items-center gap-1 transition-colors ${
                tdeePopoverOpen
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                  : 'bg-[#161616] border-white/[0.12] text-[#CCCCCC]'
              }`}
            >
              <span>
                {exp.is_adaptive_active
                  ? tr('TDEE adaptiv', 'Adaptive TDEE')
                  : `TDEE Calib: ${exp.data_days_count}/14d`}
              </span>
              <Info className="w-3 h-3 opacity-70" />
            </button>
            <button
              id="profile-settings-btn"
              type="button"
              aria-label={tr('Einstellungen öffnen', 'Open settings')}
              onClick={() => {
                playUiTick()
                setSettingsOpen(true)
              }}
              className="relative touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF]"
            >
              <Settings className="w-4 h-4" />
              {backupWarningNeeded && (
                <span
                  aria-label={tr('Backup empfohlen', 'Backup recommended')}
                  className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-[#000000]"
                />
              )}
            </button>
          </div>
        </div>

        {/* TDEE Calibration Tap Popover */}
        {tdeePopoverOpen && (
          <div className="mt-2.5 rounded-2xl bg-[#111111] border border-white/[0.16] p-3 text-xs text-[#CCCCCC] space-y-1.5 animate-pop">
            <div className="flex items-center justify-between gap-2">
              <span className="font-tech text-[10px] uppercase tracking-[0.12em] text-[#FFFFFF]">
                {tr('14-Tage Adaptive TDEE Kalibrierung', '14-Day Adaptive TDEE Calibration')}
              </span>
              <button
                type="button"
                onClick={() => setTdeePopoverOpen(false)}
                aria-label={tr('Schließen', 'Close')}
                className="text-[#8E8E8E] hover:text-[#FFFFFF]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-[11px] text-[#9E9E9E] leading-relaxed">
              {exp.is_adaptive_active
                ? tr(
                    'Dein TDEE wird live aus deinem Gewichtstrend (EWMA) und deinen geloggten Kalorien berechnet.',
                    'Your TDEE is actively calculated from your EWMA weight trend and logged calorie intake.'
                  )
                : tr(
                    `Aktuell ${exp.data_days_count} von 14 Tagen gesammelt. Sobald 14 Tage Gewichts- & Kaloriendaten vorliegen, wechselt die App von der Formel auf deinen echten, adaptiven Energieverbrauch.`,
                    `Currently ${exp.data_days_count} of 14 days collected. Once 14 days of weight & calorie data are logged, the app switches from the starting formula to your true adaptive TDEE.`
                  )}
            </p>
          </div>
        )}
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* Energie-, Ziel- & Gewichts-Hub (mit immer sichtbarer Trendlinie!) */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E8E8E]">
              <Scale className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>{tr('Energie-, Ziel- & Gewichts-Hub', 'Energy, Goal & Weight Hub')}</span>
            </div>
            <span className="font-tech text-xs text-[#CCCCCC]">
              Trend {exp.trend_weight_kg.toFixed(1)} kg
            </span>
          </div>

          {/* Always-visible Weight Trend Line + Weigh-in Input */}
          <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.1] p-3 space-y-3">
            <WeightTrendChart
              points={trendSeries}
              fallbackWeightKg={exp.trend_weight_kg}
              weeklyRateKg={exp.weekly_rate_kg}
            />

            <div className="flex items-center gap-2 pt-1">
              <input
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                placeholder="78.0"
                aria-label={tr('Aktuelles Gewicht in kg', 'Current weight in kg')}
                className="flex-1 min-w-0 w-full h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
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
                {tr('Waage loggen', 'Log weight')}
              </button>
            </div>
          </div>

          {/* Goal Budget & Rate */}
          <div className="space-y-3 pt-1 n-divider">
            <div className="flex items-center justify-between pt-2">
              <div>
                <div className="text-xs text-[#8E8E8E]">
                  {tr('Zielbudget', 'Target budget')} · TDEE{' '}
                  {exp.current_tdee_kcal.toLocaleString(locale)} kcal
                </div>
                <div className="font-tech text-xl font-bold text-[#FFFFFF]">
                  {exp.target_kcal.toLocaleString(locale)} kcal/{tr('Tag', 'day')}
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
                  {np.weekly_rate_pct.toFixed(1)} %/{tr('Wo', 'wk')}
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
                  { id: 'deficit', label: tr('Defizit', 'Cut'), rate: -0.5, sub: tr('-0,5 %/Wo', '-0.5%/wk') },
                  { id: 'maintenance', label: tr('Erhalt', 'Maintain'), rate: 0, sub: tr('0,0 %/Wo', '0.0%/wk') },
                  { id: 'surplus', label: tr('Aufbau', 'Bulk'), rate: 0.25, sub: tr('+0,25 %/Wo', '+0.25%/wk') },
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
                <span>{tr('Coaching-Modus', 'Coaching mode')}</span>
                <span>
                  {np.coaching_mode === 'coached'
                    ? tr('Auto-Makros', 'Auto macros')
                    : tr('Eigenes Budget', 'Custom budget')}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'coached', label: 'Coached', desc: tr('Auto-Verteilung', 'Auto split') },
                    {
                      id: 'collaborative',
                      label: 'Collaborative',
                      desc: tr('Eigene Zielwerte', 'Custom targets'),
                    },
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
                    <div className="text-[10px] text-[#8E8E8E]">{tr('Fett (g)', 'Fat (g)')}</div>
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

              {(() => {
                const totalMacroKcal = Math.max(
                  1,
                  exp.target_protein_g * 4 + exp.target_carbs_g * 4 + exp.target_fat_g * 9
                )
                const pPct = Math.round(((exp.target_protein_g * 4) / totalMacroKcal) * 100)
                const fPct = Math.round(((exp.target_fat_g * 9) / totalMacroKcal) * 100)
                const cPct = Math.max(0, 100 - pPct - fPct)
                return (
                  <div className="rounded-2xl bg-[#161616] border border-white/[0.1] px-3 py-2.5 space-y-2">
                    <div className="flex items-center justify-between font-tech text-xs">
                      <span className="text-[#FFFFFF]">
                        {exp.target_protein_g}g P · {exp.target_carbs_g}g C · {exp.target_fat_g}g F
                      </span>
                      <span className="flex items-center gap-1 text-[10px] text-[#A3A3A3]">
                        <ShieldCheck className="w-3.5 h-3.5 text-[#FFFFFF]" />
                        {exp.fat_floor_protected
                          ? tr('Fett-Floor aktiv', 'Fat floor active')
                          : tr('Geschützt', 'Protected')}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full overflow-hidden flex bg-white/[0.08]">
                      <div className="bg-[#FFFFFF]" style={{ width: `${pPct}%` }} />
                      <div className="bg-[#8E8E8E]" style={{ width: `${cPct}%` }} />
                      <div className="bg-[#4D4D4D]" style={{ width: `${fPct}%` }} />
                    </div>
                    <div className="flex items-center justify-between font-tech text-[10px] text-[#7D7D7D]">
                      <span>P {pPct}%</span>
                      <span>C {cPct}%</span>
                      <span>F {fPct}% · BMR {exp.initial_bmr_kcal}</span>
                    </div>
                  </div>
                )
              })()}
            </div>

            {/* Weight & Calorie Forecast (Hochrechnung) */}
            <div className="space-y-3 pt-2 n-divider">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E8E8E]">
                  <Calendar className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>{tr('Gewichts-Hochrechnung', 'Weight forecast')}</span>
                </div>
                <span className="font-tech text-[11px] text-[#CCCCCC]">
                  {forecast.weeklyDeltaKg > 0 ? '+' : ''}
                  {forecast.weeklyDeltaKg.toLocaleString(locale, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}{' '}
                  kg/{tr('Wo', 'wk')}
                </span>
              </div>

              {/* 4 / 8 / 12 Weeks Projection with Current Target Calories */}
              <div className="grid grid-cols-3 gap-1.5 text-center">
                {forecast.milestones.map((m) => (
                  <div key={m.weeks} className="n-card-soft p-2.5 space-y-0.5">
                    <div className="text-[10px] text-[#8E8E8E]">
                      {tr(`In ${m.weeks} Wo.`, `In ${m.weeks} wk`)}
                    </div>
                    <div className="font-tech text-sm font-bold text-[#FFFFFF]">
                      {m.projectedKg.toLocaleString(locale, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 1,
                      })}{' '}
                      kg
                    </div>
                    <div className="text-[10px] text-[#6E6E6E]">{m.dateLabel}</div>
                  </div>
                ))}
              </div>

              {/* Interactive Target Weight Picker + Live ETA */}
              <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.1] p-3 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[#8E8E8E]">
                    {tr('Zielgewicht (kg)', 'Target weight (kg)')}
                  </span>
                  <div className="flex items-center h-9 rounded-full bg-[#151515] border border-white/[0.12] px-1 gap-1">
                    <button
                      type="button"
                      aria-label={tr('Zielgewicht verringern', 'Decrease target weight')}
                      onClick={() => {
                        const cur = Number(targetWeightText.replace(',', '.')) || currentWeightKg
                        setTargetWeightText(
                          String(Math.max(40, Math.round((cur - 0.5) * 10) / 10))
                        )
                      }}
                      className="touch-btn w-7 h-7 rounded-full bg-[#242424] text-xs font-bold text-[#FFFFFF]"
                    >
                      −
                    </button>
                    <input
                      type="text"
                      inputMode="decimal"
                      aria-label={tr('Zielgewicht in kg', 'Target weight in kg')}
                      value={targetWeightText}
                      placeholder={currentWeightKg.toFixed(1)}
                      onChange={(e) => setTargetWeightText(e.target.value)}
                      className="w-14 bg-transparent text-center font-tech text-xs font-bold text-[#FFFFFF] focus:outline-none"
                    />
                    <button
                      type="button"
                      aria-label={tr('Zielgewicht erhöhen', 'Increase target weight')}
                      onClick={() => {
                        const cur = Number(targetWeightText.replace(',', '.')) || currentWeightKg
                        setTargetWeightText(
                          String(Math.min(220, Math.round((cur + 0.5) * 10) / 10))
                        )
                      }}
                      className="touch-btn w-7 h-7 rounded-full bg-[#242424] text-xs font-bold text-[#FFFFFF]"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Live ETA with Current Calories */}
                <div className="text-xs text-[#CCCCCC] leading-relaxed">
                  {forecast.isReached ? (
                    <span>
                      {tr(
                        'Du bist aktuell genau bei deinem Zielgewicht.',
                        'You are right at your target weight.'
                      )}
                    </span>
                  ) : forecast.currentGoalProjection ? (
                    <span>
                      {tr('Mit aktuell', 'With current')}{' '}
                      <span className="font-tech font-bold text-[#FFFFFF]">
                        {exp.target_kcal.toLocaleString(locale)} kcal
                      </span>{' '}
                      ({forecast.dailyDeltaKcal > 0 ? '+' : ''}
                      {forecast.dailyDeltaKcal} kcal/{tr('Tag', 'day')}):{' '}
                      <span className="font-tech font-bold text-[#FFFFFF]">
                        {forecast.targetKg.toLocaleString(locale, {
                          minimumFractionDigits: 1,
                          maximumFractionDigits: 1,
                        })}{' '}
                        kg
                      </span>{' '}
                      {tr('ca. am', 'around')}{' '}
                      <span className="font-semibold text-[#FFFFFF]">
                        {forecast.currentGoalProjection.dateLabel}
                      </span>{' '}
                      (~{forecast.currentGoalProjection.weeks} {tr('Wo.', 'wks')}).
                    </span>
                  ) : (
                    <span className="text-[#9E9E9E]">
                      {tr(
                        'Wähle unten ein Kalorien-Szenario (oder passe Defizit/Aufbau an), um dein Zielgewicht zeitlich hochzurechnen.',
                        'Pick a calorie scenario below (or adjust cut/bulk) to project your target date.'
                      )}
                    </span>
                  )}
                </div>

                {/* 3 Clickable Calorie Scenarios (1-Tap Apply) */}
                {!forecast.isReached && (
                  <div className="space-y-1.5 pt-1">
                    {forecast.scenarios.map((sc) => (
                      <button
                        key={sc.id}
                        type="button"
                        onClick={() => onUpdateNutritionGoal(sc.goalType, sc.ratePct)}
                        className={`touch-btn w-full px-3 py-2 rounded-xl border flex items-center justify-between gap-2 text-left ${
                          sc.isCurrent
                            ? 'bg-white/[0.12] border-white/35 text-[#FFFFFF]'
                            : 'bg-[#141414] border-white/[0.08] text-[#CCCCCC]'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#FFFFFF]">
                            {sc.label}{' '}
                            <span className="font-tech text-[11px] text-[#9E9E9E]">
                              · {sc.kcal.toLocaleString(locale)} kcal/{tr('Tag', 'd')}
                            </span>
                          </div>
                          <div className="font-tech text-[10px] text-[#7D7D7D]">
                            {sc.effectiveDelta > 0 ? '+' : ''}
                            {sc.effectiveDelta} kcal · {sc.wkKg > 0 ? '+' : ''}
                            {sc.wkKg.toLocaleString(locale, {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })}{' '}
                            kg/{tr('Wo', 'wk')}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-tech text-xs font-bold text-[#FFFFFF]">
                            {sc.dateLabel ?? '—'}
                          </div>
                          <div className="font-tech text-[10px] text-[#8E8E8E]">
                            {sc.weeks ? `~${sc.weeks} ${tr('Wo.', 'wks')}` : ''}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* NEAT Selection */}
            <div className="space-y-2 pt-2 n-divider">
              <div className="flex items-center justify-between text-xs text-[#8E8E8E]">
                <span>{tr('Alltagsaktivität (NEAT)', 'Daily activity (NEAT)')}</span>
                <span className="font-tech">×{exp.neat_factor}</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {neatOptions.map((opt) => (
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

            {/* Collapsible Body Stats, g/kg Sliders & 10% Plateau Adjustment */}
            <div className="pt-2 n-divider">
              <button
                type="button"
                onClick={() => setCalcOpen((v) => !v)}
                className="touch-btn w-full flex items-center justify-between text-xs text-[#8E8E8E] py-1"
              >
                <span className="inline-flex items-center gap-1.5">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>
                    {tr('Körperdaten, g/kg & Plateau', 'Body stats, g/kg & Plateau')}
                    {macroProfile.plateau_active ? ` (${tr('Plateau aktiv', 'Plateau on')})` : ''}
                  </span>
                </span>
                {calcOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>

              {calcOpen && (
                <div className="pt-2.5 space-y-3.5 animate-pop">
                  {/* Height, Age, Sex */}
                  <div className="grid grid-cols-3 gap-2">
                    <div className="space-y-1">
                      <span className="text-[11px] text-[#8E8E8E] block">
                        {tr('Größe (cm)', 'Height (cm)')}
                      </span>
                      <div className="flex items-center h-9 rounded-full bg-[#000000] border border-white/[0.14] px-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBodySettings({
                              height_cm: Math.max(140, macroProfile.height_cm - 1),
                            })
                          }
                          className="w-6 h-6 rounded-full bg-[#1C1C1C] text-xs font-bold text-[#FFFFFF]"
                        >
                          −
                        </button>
                        <span className="flex-1 text-center font-tech text-xs font-bold text-[#FFFFFF]">
                          {macroProfile.height_cm}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBodySettings({
                              height_cm: Math.min(220, macroProfile.height_cm + 1),
                            })
                          }
                          className="w-6 h-6 rounded-full bg-[#1C1C1C] text-xs font-bold text-[#FFFFFF]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[#8E8E8E] block">
                        {tr('Alter', 'Age')}
                      </span>
                      <div className="flex items-center h-9 rounded-full bg-[#000000] border border-white/[0.14] px-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBodySettings({
                              age: Math.max(14, macroProfile.age - 1),
                            })
                          }
                          className="w-6 h-6 rounded-full bg-[#1C1C1C] text-xs font-bold text-[#FFFFFF]"
                        >
                          −
                        </button>
                        <span className="flex-1 text-center font-tech text-xs font-bold text-[#FFFFFF]">
                          {macroProfile.age}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateBodySettings({
                              age: Math.min(90, macroProfile.age + 1),
                            })
                          }
                          className="w-6 h-6 rounded-full bg-[#1C1C1C] text-xs font-bold text-[#FFFFFF]"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <span className="text-[11px] text-[#8E8E8E] block">
                        {tr('Geschlecht', 'Sex')}
                      </span>
                      <div className="grid grid-cols-2 gap-1 h-9 p-0.5 rounded-full bg-[#000000] border border-white/[0.14]">
                        {(
                          [
                            { id: 'male', label: 'M' },
                            { id: 'female', label: 'F' },
                          ] as const
                        ).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => onUpdateBodySettings({ sex: s.id })}
                            className={`rounded-full font-tech text-xs font-bold ${
                              macroProfile.sex === s.id
                                ? 'bg-[#FFFFFF] text-[#000000]'
                                : 'text-[#8E8E8E]'
                            }`}
                          >
                            {s.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Protein & Fat g/kg sliders */}
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <label className="space-y-1 block">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#8E8E8E]">Protein</span>
                        <span className="font-tech text-[#FFFFFF] font-bold">
                          {macroProfile.protein_per_kg} g/kg
                        </span>
                      </div>
                      <input
                        type="range"
                        min="1.6"
                        max="2.6"
                        step="0.1"
                        value={macroProfile.protein_per_kg}
                        onChange={(e) =>
                          onUpdateBodySettings({ protein_per_kg: Number(e.target.value) })
                        }
                        className="w-full accent-[#FFFFFF]"
                      />
                    </label>
                    <label className="space-y-1 block">
                      <div className="flex justify-between text-xs">
                        <span className="text-[#8E8E8E]">{tr('Fett', 'Fat')}</span>
                        <span className="font-tech text-[#FFFFFF] font-bold">
                          {macroProfile.fat_per_kg} g/kg
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.6"
                        max="1.2"
                        step="0.1"
                        value={macroProfile.fat_per_kg}
                        onChange={(e) =>
                          onUpdateBodySettings({ fat_per_kg: Number(e.target.value) })
                        }
                        className="w-full accent-[#9E9E9E]"
                      />
                    </label>
                  </div>

                  {/* 10% Plateau Adjustment Toggle */}
                  <div className="rounded-2xl bg-[#161616] border border-white/[0.1] p-3 space-y-2">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <Zap className="w-4 h-4 text-[#FFFFFF] shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#FFFFFF]">
                            {tr('10-%-Plateau-Anpassung', '10% plateau adjustment')}
                          </div>
                          <div className="text-[11px] text-[#8E8E8E]">
                            {tr('5 % Kalorien · 5 % Aktivität', '5% calories · 5% activity')}
                          </div>
                        </div>
                      </div>
                      <button
                        id="profile-plateau-toggle"
                        type="button"
                        role="switch"
                        aria-checked={macroProfile.plateau_active}
                        onClick={() =>
                          onUpdateBodySettings({ plateau_active: !macroProfile.plateau_active })
                        }
                        className={`w-11 h-6 rounded-full p-0.5 transition-colors border shrink-0 ${
                          macroProfile.plateau_active
                            ? 'bg-[#FFFFFF] border-[#FFFFFF]'
                            : 'bg-[#1C1C1C] border-white/[0.16]'
                        }`}
                      >
                        <span
                          className={`block w-4 h-4 rounded-full transition-transform ${
                            macroProfile.plateau_active
                              ? 'translate-x-5 bg-[#000000]'
                              : 'translate-x-0 bg-[#FFFFFF]'
                          }`}
                        />
                      </button>
                    </div>

                    {macroProfile.plateau_active && (
                      <div className="flex items-start gap-2 text-[11px] text-[#CCCCCC] pt-1 border-t border-white/[0.08]">
                        <Activity className="w-3.5 h-3.5 text-[#FFFFFF] mt-0.5 shrink-0" />
                        <span>
                          {np.goal === 'surplus'
                            ? tr(
                                '+5 % Kalorien im Budget aktiv · zusätzlich ~5 % weniger NEAT/Cardio für sauberen Aufbau.',
                                '+5% calories active in budget · reduce NEAT/cardio ~5% to restart lean gain.'
                              )
                            : tr(
                                '−5 % Kalorien im Budget aktiv · zusätzlich ~5 % mehr Alltagsaktivität (+1.500–2.000 Schritte/Tag).',
                                '−5% calories active in budget · add ~5% daily activity (+1,500–2,000 steps/day).'
                              )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Optional Context Flags & Backfill */}
            <div className="pt-2 n-divider">
              <button
                type="button"
                onClick={() => setContextOpen((v) => !v)}
                className="touch-btn w-full flex items-center justify-between text-xs text-[#8E8E8E] py-1"
              >
                <span>
                  {tr('Check-in Pause & Habits Backfill', 'Check-in pause & Habits Backfill')}
                  {pauseStatus.paused ? ` (${tr('aktiv', 'active')})` : ''}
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
                      <div>{tr('Kreatin gestartet', 'Started creatine')}</div>
                      <div className="text-[10px] opacity-75">
                        {np.context_flags.creatine_started_at
                          ? tr('Pausiert (14T)', 'Paused (14d)')
                          : tr('14 Tage Pause', '14-day pause')}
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
                        {np.context_flags.is_diet_break
                          ? tr('Aktiv', 'Active')
                          : tr('Check-in pausieren', 'Pause check-in')}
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
                      <div>{tr('Urlaub / Krank', 'Vacation / Sick')}</div>
                      <div className="text-[10px] opacity-75">
                        {np.context_flags.is_paused
                          ? tr('Pausiert', 'Paused')
                          : tr('Check-in pausieren', 'Pause check-in')}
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
                        <div className="text-[10px] opacity-75">
                          {tr('14–30 Tage nachtragen', 'Backfill 14–30 days')}
                        </div>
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
                          <span>{tr('Tage (14–30)', 'Days (14–30)')}</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={bfDays}
                            placeholder="21"
                            onChange={(e) => setBfDays(e.target.value.replace(/[^0-9]/g, '').slice(0, 2))}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>{tr('Ø kcal/Tag', 'Avg kcal/day')}</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={bfAvgKcal}
                            onChange={(e) => setBfAvgKcal(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>{tr('Startgewicht (kg)', 'Start weight (kg)')}</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={bfStartKg}
                            onChange={(e) => setBfStartKg(e.target.value)}
                            className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF]"
                          />
                        </label>
                        <label className="text-[11px] text-[#8E8E8E] space-y-1">
                          <span>{tr('Aktuell (kg)', 'Current (kg)')}</span>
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
                          const d = Number(bfDays) || 21
                          const s = Number(bfStartKg.replace(',', '.')) || 79
                          const e = Number(bfEndKg.replace(',', '.')) || 78
                          const k = Number(bfAvgKcal) || 2300
                          onApplyHabitsBackfill(Math.max(14, Math.min(30, d)), s, e, k)
                          setBackfillOpen(false)
                        }}
                        className="touch-btn w-full h-9 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold"
                      >
                        {tr('Backfill anwenden', 'Apply backfill')}
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Settings Modal / Sheet (Language, App Guide, Sound & Haptics, Gemini API Key, Backup & data) */}
      {settingsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={tr('Einstellungen', 'Settings')}
          className="fixed inset-0 z-50 bg-[#000000]/92 backdrop-blur-md flex justify-center animate-pop"
        >
          <div className="w-full max-w-md h-full bg-[#000000] flex flex-col sm:border-x sm:border-white/[0.1]">
            <header className="shrink-0 bg-[#000000]/95 border-b border-white/[0.08] px-4 pb-3 pt-safe-header flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#FFFFFF]" />
                <h2 className="text-base font-extrabold tracking-tight text-[#FFFFFF]">
                  {tr('Einstellungen', 'Settings')}
                </h2>
              </div>
              <button
                type="button"
                aria-label={tr('Schließen', 'Close')}
                onClick={() => {
                  playUiTick()
                  setSettingsOpen(false)
                }}
                className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF]"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5 pb-12">
              {/* Language Selector Card */}
              <section className="n-card p-4 space-y-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {tr('Sprache', 'Language')}
                    </div>
                    <div className="text-xs text-[#8E8E8E] truncate">
                      English · Deutsch · Русский · Türkçe
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.14]">
                  {(
                    [
                      { id: 'en', label: 'EN' },
                      { id: 'de', label: 'DE' },
                      { id: 'ru', label: 'RU' },
                      { id: 'tr', label: 'TR' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        playUiTick()
                        setLang(opt.id)
                      }}
                      className={`touch-btn h-8 rounded-full font-tech text-xs font-bold ${
                        lang === opt.id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </section>

              {/* App Explain / Guided Walkthrough Card */}
              <section className="n-card p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0">
                    <Compass className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {tr('App erklären', 'App Guide')}
                    </div>
                    <div className="text-xs text-[#8E8E8E]">
                      {tr(
                        'Interaktive Tour durch alle Tabs & Buttons',
                        'Interactive walkthrough of all tabs & buttons'
                      )}
                    </div>
                  </div>
                </div>
                <button
                  id="profile-explain-app-btn"
                  type="button"
                  onClick={() => {
                    playUiTick()
                    setSettingsOpen(false)
                    onStartAppTour()
                  }}
                  className="touch-btn px-3.5 h-8 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold shrink-0"
                >
                  {tr('Explain', 'Explain')}
                </button>
              </section>

              {/* Global Sound & Haptics Toggle Card */}
              <section className="n-card p-4 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0">
                    {soundEnabled ? (
                      <Volume2 className="w-4 h-4" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-[#7D7D7D]" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {tr('Sound & Haptik', 'Sound & Haptics')}
                    </div>
                    <div className="text-xs text-[#8E8E8E]">
                      {soundEnabled
                        ? tr('Mikro-Sounds & Vibration aktiv', 'Micro-sounds & haptics on')
                        : tr('Stummgeschaltet', 'Muted')}
                    </div>
                  </div>
                </div>
                <button
                  id="profile-sound-toggle"
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label={tr('Sound & Haptik umschalten', 'Toggle Sound & Haptics')}
                  onClick={() => {
                    const next = !soundEnabled
                    setSoundEnabledState(next)
                    if (next) playUiTick()
                  }}
                  className={`w-12 h-7 rounded-full p-1 transition-colors border shrink-0 ${
                    soundEnabled
                      ? 'bg-[#FFFFFF] border-[#FFFFFF]'
                      : 'bg-[#1C1C1C] border-white/[0.16]'
                  }`}
                >
                  <span
                    className={`block w-[18px] h-[18px] rounded-full transition-transform ${
                      soundEnabled ? 'translate-x-5 bg-[#000000]' : 'translate-x-0 bg-[#FFFFFF]'
                    }`}
                  />
                </button>
              </section>

              {/* AI Health Check (Healthmaxxing) */}
              {onOpenHealthCheck && (
                <section className="n-card p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#D71921] shrink-0">
                      <HeartPulse className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#FFFFFF] flex items-center gap-1.5">
                        <span className="truncate">
                          {tr('AI Gesundheits-Check', 'AI Health Check')}
                        </span>
                        {healthProfile && (
                          <span className="font-tech text-[10px] px-2 py-0.5 rounded-full bg-white/[0.12] text-[#FFFFFF] shrink-0">
                            {tr('Aktiv', 'Active')}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-[#8E8E8E] truncate">
                        {healthProfile
                          ? getLocalizedHealthText(healthProfile, lang)
                              .focusHighlights.slice(0, 2)
                              .join(' · ') ||
                            tr('Angepasste Kalorien & Mikros', 'Tailored calories & micros')
                          : tr(
                              'Krankheiten, Verletzungen & Mikros anpassen',
                              'Tailor for conditions, injuries & micros'
                            )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      playUiTick()
                      setSettingsOpen(false)
                      onOpenHealthCheck()
                    }}
                    className="touch-btn h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0"
                  >
                    {healthProfile ? tr('Bearbeiten', 'Edit') : tr('Öffnen', 'Open')}
                  </button>
                </section>
              )}

              {/* Optional Gemini API Key */}
              <section className="n-card p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0">
                      <KeyRound className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#FFFFFF]">
                        {tr('Gemini API-Key (Label-OCR)', 'Gemini API Key (Label OCR)')}
                      </div>
                      <div className="text-xs text-[#8E8E8E]">
                        {tr(
                          'Optional · nur lokal gespeichert für Nährwert-Foto-Scan',
                          'Optional · stored locally for nutrition label photo scan'
                        )}
                      </div>
                    </div>
                  </div>
                  {geminiKey.trim() !== '' && (
                    <span className="font-tech text-[10px] px-2 py-0.5 rounded-full bg-white/[0.1] text-[#CCCCCC] shrink-0">
                      {tr('AKTIV', 'ACTIVE')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    id="profile-gemini-api-key"
                    type="password"
                    value={geminiKey}
                    onChange={(e) => {
                      setGeminiKeyState(e.target.value)
                      setGeminiSaved(false)
                    }}
                    placeholder="AIza…"
                    autoComplete="off"
                    className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      playUiTick()
                      setGeminiApiKey(geminiKey)
                      setGeminiSaved(true)
                    }}
                    className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0"
                  >
                    {geminiSaved ? tr('Gespeichert', 'Saved') : tr('Speichern', 'Save')}
                  </button>
                </div>
              </section>

              {/* Simple JSON Backup (Export / Import + Last Backup + Reset) */}
              <section className="n-card p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-bold text-[#FFFFFF]">
                      {tr('Backup & Daten', 'Backup & data')}
                    </h2>
                    <p className="font-tech text-[11px] text-[#9E9E9E] mt-0.5">
                      {tr('Letztes Backup', 'Last backup')}: {lastBackupLabel}
                    </p>
                  </div>
                  {backupWarningNeeded && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/40 font-tech text-[10px] text-amber-300 shrink-0">
                      <AlertTriangle className="w-3 h-3" />
                      <span>{tr('> 14T', '> 14d')}</span>
                    </span>
                  )}
                </div>

                <p className="text-xs text-[#8E8E8E] leading-relaxed">
                  {tr(
                    'Alle Daten liegen lokal auf diesem Gerät. Exportiere oder importiere jederzeit dein JSON-Backup.',
                    'All data is stored locally on this device. Export or import your JSON backup anytime.'
                  )}
                </p>

                <button
                  type="button"
                  onClick={onCopyAiSummary}
                  className="touch-btn w-full h-11 rounded-full bg-[#181818] border border-white/[0.16] text-[#FFFFFF] text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{tr('Für Gemini / KI kopieren', 'Copy summary for Gemini / AI')}</span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={handleExportWithTimestamp}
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
                      <span>{tr('Alle Daten zurücksetzen', 'Reset all data')}</span>
                    </button>
                  ) : (
                    <div className="n-card-soft p-3 space-y-2.5 animate-pop">
                      <p className="text-xs text-[#CCCCCC]">
                        {tr(
                          'Alle lokalen Daten löschen und frisch starten?',
                          'Delete all local data and start fresh?'
                        )}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmReset(false)}
                          className="touch-btn h-9 rounded-full bg-[#222222] text-xs font-semibold text-[#FFFFFF]"
                        >
                          {tr('Abbrechen', 'Cancel')}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmReset(false)
                            setSettingsOpen(false)
                            onResetTabulaRasa()
                          }}
                          className="touch-btn h-9 rounded-full bg-[#D71921] text-xs font-bold text-[#FFFFFF]"
                        >
                          {tr('Zurücksetzen', 'Reset')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
