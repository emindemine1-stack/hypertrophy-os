import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Droplets,
  HeartPulse,
  Minus,
  Pill,
  Plus,
  RefreshCw,
  RotateCcw,
  Scale,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import {
  computeDailyExtendedMicros,
  EXTENDED_MICRO_DEFS,
  EXTENDED_MICRO_GROUPS,
} from '../data/extendedMicros'
import { computeDailyFattyAcids, FATTY_ACID_DEFS } from '../data/fattyAcids'
import { getTodayIso, MICRONUTRIENT_TARGETS, SEED_FOOD_ITEMS } from '../data/nutritionSeed'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMicroLabel } from '../i18n/translations'
import type {
  ExpenditureGoal,
  FoodItem,
  FoodLogEntry,
  NutritionState,
  OfflineContributionJob,
  ReviewFoodDraft,
} from '../types/nutrition'
import {
  buildSuppStackLogEntries,
  loadDailySuppStack,
  saveDailySuppStack,
  sumSuppStack,
  type SuppStackItem,
} from '../utils/dailySuppStack'
import { ensureSeedLoaded } from '../utils/foodWaterfall'
import {
  clearHealthProfile,
  getLocalizedHealthText,
  HEALTH_PROFILE_CHANGED_EVENT,
  readHealthProfile,
  type CoreMicroKey,
  type HealthCustomizationProfile,
} from '../utils/healthProfileStore'
import { sumDailyNutrients } from '../utils/nutritionEngine'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import {
  addWaterToState,
  computeAutoWaterTargetMl,
  formatLiters,
  getEffectiveWaterTargetMl,
  readWaterState,
  writeWaterState,
  type WaterTrackerState,
} from '../utils/waterStore'
import { AiFoodAssistantModal } from './AiFoodAssistantModal'
import { CopyYesterdayModal } from './CopyYesterdayModal'
import { QuickMacroModal } from './QuickMacroModal'
import { SuppStackModal } from './SuppStackModal'
import { WeightTrendChart } from './WeightTrendChart'

interface FoodLogViewProps {
  nutrition: NutritionState
  checkInPauseNote?: string | null
  onAddFoodEntries: (
    entries: FoodLogEntry[],
    newItemsToCache: FoodItem[],
    nlpCacheEntry?: { etag: string; items: ReviewFoodDraft[] }
  ) => void
  onDeleteFoodEntry: (entryId: string) => void
  onLogDailyWeight: (scaleWeightKg: number) => void
  onRunWeeklyCheckIn: () => void
  onChangeGoal: (goal: ExpenditureGoal, ratePct: number) => void
  onQueueOffContribution: (job: OfflineContributionJob) => void
  onOpenHealthCheck?: () => void
  onNotify: (msg: string) => void
}

type SubSection = 'diary' | 'micros' | 'tdee'

export function FoodLogView({
  nutrition,
  checkInPauseNote,
  onAddFoodEntries,
  onDeleteFoodEntry,
  onLogDailyWeight,
  onRunWeeklyCheckIn,
  onChangeGoal,
  onOpenHealthCheck,
  onNotify,
}: FoodLogViewProps) {
  const { lang, tr, locale } = useLanguage()
  const today = getTodayIso()
  const [subSection, setSubSection] = useState<SubSection>('diary')

  // Daily-logging state
  const [suppStack, setSuppStack] = useState<SuppStackItem[]>(() => loadDailySuppStack())
  const [suppStackModalOpen, setSuppStackModalOpen] = useState(false)
  const [copyYesterdayOpen, setCopyYesterdayOpen] = useState(false)
  const [quickMacroOpen, setQuickMacroOpen] = useState(false)
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false)
  const [waterState, setWaterState] = useState<WaterTrackerState>(() => readWaterState())
  const [editingWaterTarget, setEditingWaterTarget] = useState(false)
  const [healthProfile, setHealthProfile] = useState<HealthCustomizationProfile | null>(() =>
    readHealthProfile()
  )
  const [healthDetailsOpen, setHealthDetailsOpen] = useState(false)

  // Preload local DE food seed once in memory for instant 0-ms barcode lookup inside AI Log
  useEffect(() => {
    void ensureSeedLoaded()
  }, [])

  // Sync health profile & water target when updated via HealthCheckModal
  useEffect(() => {
    const sync = () => {
      setHealthProfile(readHealthProfile())
      setWaterState(readWaterState())
    }
    window.addEventListener(HEALTH_PROFILE_CHANGED_EVENT, sync)
    return () => window.removeEventListener(HEALTH_PROFILE_CHANGED_EVENT, sync)
  }, [])

  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const todayWeightLog = useMemo(
    () => nutrition.weight_logs.find((w) => w.date === today) ?? null,
    [nutrition.weight_logs, today]
  )
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : String(nutrition.expenditure.trend_weight_kg)
  )
  const [editingTodayWeight, setEditingTodayWeight] = useState(false)

  const todayLogs = useMemo(
    () => nutrition.food_logs.filter((l) => l.date === today),
    [nutrition.food_logs, today]
  )

  const yesterdayIso = useMemo(() => {
    const [y, m, d] = today.split('-').map(Number)
    const dt = new Date(y, m - 1, d - 1)
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
  }, [today])

  const yesterdayLogs = useMemo(
    () => nutrition.food_logs.filter((l) => l.date === yesterdayIso),
    [nutrition.food_logs, yesterdayIso]
  )

  const suppStackTotals = useMemo(() => sumSuppStack(suppStack), [suppStack])
  const stackLoggedToday = useMemo(
    () => todayLogs.some((entry) => entry.food_item_id.startsWith('supp_stack_')),
    [todayLogs]
  )
  const dailyTotals = useMemo(() => sumDailyNutrients(todayLogs), [todayLogs])
  const extendedMicroTotals = useMemo(() => computeDailyExtendedMicros(todayLogs), [todayLogs])
  const fattyAcidSummary = useMemo(() => computeDailyFattyAcids(todayLogs), [todayLogs])
  const [showAllMicros, setShowAllMicros] = useState(false)
  const [expandedMicroKey, setExpandedMicroKey] = useState<string | null>(null)
  const exp = nutrition.expenditure

  // Merge user food_cache with latest SEED_FOOD_ITEMS so newly added caffeine items always resolve
  const mergedCatalog = useMemo(() => {
    const map = new Map<string, FoodItem>()
    for (const s of SEED_FOOD_ITEMS) map.set(s.id, s)
    for (const c of nutrition.food_cache) {
      const existing = map.get(c.id)
      map.set(c.id, {
        ...c,
        nutrients_per_100g: {
          ...c.nutrients_per_100g,
          caffeine_mg:
            c.nutrients_per_100g.caffeine_mg ?? existing?.nutrients_per_100g.caffeine_mg ?? 0,
        },
      })
    }
    return Array.from(map.values())
  }, [nutrition.food_cache])

  const kcalDiff = dailyTotals.kcal - exp.target_kcal
  const kcalPct = Math.min(100, Math.round((dailyTotals.kcal / Math.max(1, exp.target_kcal)) * 100))

  const trendPoints = useMemo(
    () =>
      nutrition.weight_logs.map((w) => ({
        date: w.date,
        weight_kg: w.scale_weight_kg,
        trend_weight: w.trend_weight_kg,
      })),
    [nutrition.weight_logs]
  )

  const handleLogSuppStack = (itemsToLog: SuppStackItem[] = suppStack) => {
    if (itemsToLog.length === 0) {
      playUiTick()
      setSuppStackModalOpen(true)
      return
    }
    if (stackLoggedToday && itemsToLog === suppStack) {
      playUiTick()
      onNotify(
        tr(
          'Daily Supp Stack heute bereits geloggt · Zahnrad zum Bearbeiten',
          'Daily Supp Stack already logged today · tap gear to edit'
        )
      )
      return
    }
    const entries = buildSuppStackLogEntries(itemsToLog, today)
    onAddFoodEntries(entries, [])
    playSetComplete()
    const totals = sumSuppStack(itemsToLog)
    onNotify(
      `Supp Stack · +${Math.round(totals.p)}g P · ${totals.kcal} kcal (${itemsToLog.length})`
    )
  }

  const handleSaveSuppStack = (nextItems: SuppStackItem[]) => {
    setSuppStack(nextItems)
    saveDailySuppStack(nextItems)
    setSuppStackModalOpen(false)
    onNotify(tr('Daily Supp Stack gespeichert', 'Daily Supp Stack saved'))
  }

  const handleSaveAndLogSuppStack = (nextItems: SuppStackItem[]) => {
    setSuppStack(nextItems)
    saveDailySuppStack(nextItems)
    setSuppStackModalOpen(false)
    if (nextItems.length > 0) {
      const entries = buildSuppStackLogEntries(nextItems, today)
      onAddFoodEntries(entries, [])
      const totals = sumSuppStack(nextItems)
      onNotify(
        `Supp Stack · +${Math.round(totals.p)}g P · ${totals.kcal} kcal (${nextItems.length})`
      )
    }
  }

  const handleCopyYesterdayConfirm = (selectedEntries: FoodLogEntry[]) => {
    const now = Date.now()
    const cloned: FoodLogEntry[] = selectedEntries.map((e, idx) => ({
      ...e,
      id: `fl_copy_${now.toString(36)}_${idx}`,
      date: today,
      timestamp: now + idx,
    }))
    onAddFoodEntries(cloned, [])
    setCopyYesterdayOpen(false)
    onNotify(
      `${cloned.length} ${tr('Einträge von gestern kopiert', 'entries copied from yesterday')}`
    )
  }

  const handleQuickMacroLog = (entry: FoodLogEntry) => {
    onAddFoodEntries([entry], [])
    setQuickMacroOpen(false)
    onNotify(
      `${entry.name} · ${entry.computed_nutrients.kcal} kcal · P ${entry.computed_nutrients.protein_g}g`
    )
  }

  const currentWeightForWater =
    latestWeight?.scale_weight_kg ?? nutrition.expenditure.trend_weight_kg
  const waterTodayMl = waterState.byDateMl[today] ?? 0
  const waterTargetMl = getEffectiveWaterTargetMl(waterState, currentWeightForWater)
  const waterPct = Math.min(100, Math.round((waterTodayMl / Math.max(1, waterTargetMl)) * 100))

  const handleAddWater = (deltaMl: number, silentNotify = false) => {
    if (deltaMl > 0) {
      playSetComplete()
    } else {
      playUiTick()
    }
    setWaterState((prev) => addWaterToState(prev, today, deltaMl))
    if (!silentNotify && deltaMl > 0) {
      onNotify(`${tr('Wasser', 'Water')} · +${formatLiters(deltaMl)}`)
    }
  }

  const handleAdjustWaterTarget = (deltaMl: number) => {
    playUiTick()
    setWaterState((prev) => {
      const base = getEffectiveWaterTargetMl(prev, currentWeightForWater)
      const nextTarget = Math.max(1000, Math.min(8000, base + deltaMl))
      const next: WaterTrackerState = { ...prev, customTargetMl: nextTarget }
      writeWaterState(next)
      return next
    })
  }

  const handleResetWaterTargetAuto = () => {
    playUiTick()
    setWaterState((prev) => {
      const next: WaterTrackerState = { ...prev, customTargetMl: null }
      writeWaterState(next)
      return next
    })
  }

  const handleAiAssistantLog = (
    entries: FoodLogEntry[],
    cachedItems: FoodItem[],
    waterMl = 0
  ) => {
    if (entries.length > 0) {
      onAddFoodEntries(entries, cachedItems)
    }
    if (waterMl > 0) {
      handleAddWater(waterMl, true)
    }
    if (entries.length > 0 && waterMl > 0) {
      const totals = sumDailyNutrients(entries)
      onNotify(
        `${tr('KI-Chat', 'AI Ask')} · +${totals.kcal} kcal · +${Math.round(totals.protein_g)}g P · +${formatLiters(waterMl)} ${tr('Wasser', 'Water')}`
      )
    } else if (waterMl > 0) {
      onNotify(`${tr('Wasser', 'Water')} · +${formatLiters(waterMl)}`)
    } else if (entries.length > 0) {
      const totals = sumDailyNutrients(entries)
      onNotify(
        `${tr('KI-Chat', 'AI Ask')} · ${entries.length} ${tr(
          entries.length === 1 ? 'Eintrag' : 'Einträge',
          entries.length === 1 ? 'item' : 'items'
        )} · +${totals.kcal} kcal · +${Math.round(totals.protein_g)}g P`
      )
    }
  }

  return (
    <div className="pb-28">
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Food</h1>
            <p className="text-xs text-[#8E8E8E]">
              {tr('Ernährung, Mikros & Trend', 'Nutrition, micros & trend')}
            </p>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-[#8E8E8E]">TDEE</div>
            <div className="font-tech text-sm font-bold text-[#FFFFFF]">
              {exp.current_tdee_kcal.toLocaleString(locale)} kcal
            </div>
          </div>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* Phase 4 Compact Daily Quick-Action Bar: Daily Supp Stack + Copy Yesterday */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          <div className="inline-flex items-center rounded-full bg-[#121212] border border-white/[0.14] p-0.5 shrink-0">
            <button
              id="food-supp-stack-btn"
              type="button"
              onClick={() => handleLogSuppStack()}
              className={`touch-btn h-8 px-3 rounded-full font-tech text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap ${
                stackLoggedToday && suppStack.length > 0
                  ? 'bg-[#1A1A1A] text-[#CCCCCC]'
                  : 'bg-[#000000] text-[#FFFFFF]'
              }`}
            >
              {stackLoggedToday && suppStack.length > 0 ? (
                <Check className="w-3.5 h-3.5 text-[#D71921] shrink-0" strokeWidth={2.8} />
              ) : (
                <Pill className="w-3.5 h-3.5 text-[#D71921] shrink-0" />
              )}
              <span>
                {suppStack.length === 0
                  ? `Supp Stack · ${tr('Setup', 'Setup')}`
                  : stackLoggedToday
                    ? `Supp Stack · ${tr('Geloggt', 'Logged')}`
                    : suppStackTotals.p > 0
                      ? `Supp Stack · +${Math.round(suppStackTotals.p)}g P`
                      : `Supp Stack · +${suppStackTotals.kcal} kcal`}
              </span>
            </button>
            <button
              id="food-supp-stack-edit-btn"
              type="button"
              aria-label={tr('Supp Stack bearbeiten', 'Edit Supp Stack')}
              onClick={() => {
                playUiTick()
                setSuppStackModalOpen(true)
              }}
              className="touch-btn w-8 h-8 rounded-full flex items-center justify-center text-[#8E8E8E] hover:text-[#FFFFFF] shrink-0"
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>

          {yesterdayLogs.length > 0 && (
            <button
              id="food-copy-yesterday-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setCopyYesterdayOpen(true)
              }}
              className="touch-btn h-9 px-3 rounded-full bg-[#121212] border border-white/[0.14] font-tech text-[11px] font-bold text-[#E5E5E5] hover:border-white/[0.26] flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5 text-[#9E9E9E]" />
              <span>{tr('Gestern kopieren', 'Copy Yesterday')}</span>
            </button>
          )}
        </div>

        {/* Non-Shaming Macro Dashboard */}
        <section aria-label={tr('Tages-Makros', 'Daily macros')} className="n-card p-4 space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-[#8E8E8E]">{tr('Energie heute', 'Energy today')}</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span
                  id="food-today-kcal"
                  className="font-tech text-2xl font-bold text-[#FFFFFF]"
                >
                  {dailyTotals.kcal.toLocaleString(locale)}
                </span>
                <span className="font-tech text-xs text-[#7D7D7D]">
                  / {exp.target_kcal.toLocaleString(locale)} kcal
                </span>
              </div>
            </div>
            <div className="rounded-full bg-[#1C1C1C] border border-white/[0.12] px-3 py-1 font-tech text-xs text-[#CCCCCC]">
              {kcalDiff > 0
                ? `+${kcalDiff.toLocaleString(locale)} kcal`
                : `${Math.abs(kcalDiff).toLocaleString(locale)} ${tr('offen', 'left')}`}
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-white/[0.1] overflow-hidden">
            <div
              className="h-full bg-[#FFFFFF] transition-all duration-300"
              style={{ width: `${kcalPct}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { label: 'Protein', cur: dailyTotals.protein_g, tgt: exp.target_protein_g },
                { label: 'Carbs', cur: dailyTotals.carbs_g, tgt: exp.target_carbs_g },
                { label: tr('Fett', 'Fat'), cur: dailyTotals.fat_g, tgt: exp.target_fat_g },
              ] as const
            ).map((m) => {
              const pct = Math.min(100, Math.round((m.cur / Math.max(1, m.tgt)) * 100))
              return (
                <div key={m.label} className="n-card-soft p-2.5 space-y-1.5">
                  <div className="text-[11px] text-[#8E8E8E]">{m.label}</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF]">
                    {Math.round(m.cur)}
                    <span className="text-[#7D7D7D] font-normal">/{m.tgt}g</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                    <div className="h-full bg-[#D4D4D4]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              )
            })}
          </div>

          {exp.fat_floor_protected && (
            <div className="flex items-center gap-1.5 text-[11px] text-[#9E9E9E]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" />
              <span>
                {tr(
                  'Fett-Minimum & Protein geschützt, Carbs angepasst',
                  'Fat floor & protein protected, carbs adjusted'
                )}
              </span>
            </div>
          )}
        </section>

        {/* Ultra-Minimal Quick-Log Bar: Unified AI Log (Text · Photo · Barcode) + Quick Macros */}
        <section aria-label={tr('Schnelle Erfassung', 'Quick log')} className="n-card p-3">
          <div className="flex items-center gap-2">
            <button
              id="food-ai-assistant-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setAiAssistantOpen(true)
              }}
              className="touch-btn flex-1 h-11 px-4 rounded-full bg-[#121212] border border-[#D71921]/65 hover:border-[#D71921] font-tech text-xs font-bold text-[#FFFFFF] flex items-center justify-center gap-1.5 min-w-0"
            >
              <Sparkles className="w-4 h-4 text-[#D71921] shrink-0" />
              <span className="truncate">{tr('AI Log', 'AI Log')}</span>
              <span className="text-[10px] text-[#8E8E8E] font-normal truncate">
                · {tr('Text · Foto · Barcode', 'Text · Photo · Barcode')}
              </span>
            </button>
            <button
              id="food-quick-macro-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setQuickMacroOpen(true)
              }}
              className="touch-btn h-11 px-3.5 rounded-full bg-[#151515] border border-white/[0.16] hover:border-[#D71921] font-tech text-[11px] font-bold text-[#FFFFFF] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span className="text-[#D71921]">+</span>
              <span>{tr('Makros', 'Macros')}</span>
            </button>
          </div>
        </section>

        {/* Compact Water / Hydration Tracker Card */}
        <section
          id="food-water-card"
          aria-label={tr('Wasser-Tracker', 'Water tracker')}
          className="n-card p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Droplets className="w-4 h-4 text-[#60A5FA] shrink-0" />
              <div className="min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span className="font-tech text-sm font-bold text-[#FFFFFF]">
                    {formatLiters(waterTodayMl)}
                  </span>
                  <span className="font-tech text-[11px] text-[#7D7D7D]">
                    / {formatLiters(waterTargetMl)}
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="font-tech text-[11px] text-[#9E9E9E]">{waterPct}%</span>
              <button
                type="button"
                onClick={() => {
                  playUiTick()
                  setEditingWaterTarget((v) => !v)
                }}
                className={`touch-btn px-2 py-0.5 rounded-full border font-tech text-[10px] transition-colors ${
                  editingWaterTarget
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000] font-bold'
                    : 'bg-[#161616] border-white/[0.12] text-[#A3A3A3] hover:text-[#FFFFFF]'
                }`}
              >
                {tr('Ziel', 'Goal')}
              </button>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
            <div
              className="h-full bg-[#60A5FA] transition-all duration-300"
              style={{ width: `${waterPct}%` }}
            />
          </div>

          {editingWaterTarget && (
            <div className="flex items-center justify-between gap-2 pt-1 pb-0.5 border-t border-white/[0.08]">
              <span className="font-tech text-[10px] text-[#8E8E8E]">
                {tr('Tagesziel', 'Daily target')}: {formatLiters(waterTargetMl)}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustWaterTarget(-250)}
                  aria-label={tr('Ziel verringern', 'Decrease target')}
                  className="touch-btn w-7 h-7 rounded-full bg-[#181818] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF]"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  onClick={() => handleAdjustWaterTarget(250)}
                  aria-label={tr('Ziel erhöhen', 'Increase target')}
                  className="touch-btn w-7 h-7 rounded-full bg-[#181818] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF]"
                >
                  <Plus className="w-3 h-3" />
                </button>
                {waterState.customTargetMl !== null && (
                  <button
                    type="button"
                    onClick={handleResetWaterTargetAuto}
                    className="touch-btn px-2 h-7 rounded-full bg-[#181818] border border-white/[0.12] font-tech text-[10px] text-[#9E9E9E] hover:text-[#FFFFFF]"
                  >
                    Auto ({formatLiters(computeAutoWaterTargetMl(currentWeightForWater))})
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              disabled={waterTodayMl === 0}
              onClick={() => handleAddWater(-250)}
              className="touch-btn h-8 rounded-full bg-[#141414] border border-white/[0.1] disabled:opacity-35 font-tech text-[10px] text-[#9E9E9E] hover:text-[#FFFFFF]"
            >
              −250 ml
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(250)}
              className="touch-btn h-8 rounded-full bg-[#141414] border border-white/[0.14] font-tech text-[10px] font-bold text-[#E5E5E5] hover:border-[#60A5FA]/60"
            >
              +250 ml
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(500)}
              className="touch-btn h-8 rounded-full bg-[#141414] border border-white/[0.14] font-tech text-[10px] font-bold text-[#E5E5E5] hover:border-[#60A5FA]/60"
            >
              +500 ml
            </button>
            <button
              type="button"
              onClick={() => handleAddWater(1000)}
              className="touch-btn h-8 rounded-full bg-[#141414] border border-[#60A5FA]/40 font-tech text-[10px] font-bold text-[#FFFFFF] hover:border-[#60A5FA]"
            >
              +1 L
            </button>
          </div>
        </section>

        {/* Compact Weight Today Quick-Log Card (collapses once logged) */}
        <section
          aria-label={tr('Gewicht heute', 'Weight today')}
          className="n-card px-3.5 py-2.5"
        >
          {todayWeightLog && !editingTodayWeight ? (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Scale className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" />
                <span className="font-tech text-xs font-bold text-[#FFFFFF] truncate">
                  {tr('Heute', 'Today')}: {todayWeightLog.scale_weight_kg.toFixed(1)} kg ✓
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  playUiTick()
                  setWeightInput(String(todayWeightLog.scale_weight_kg))
                  setEditingTodayWeight(true)
                }}
                className="touch-btn px-2.5 py-1 rounded-full bg-[#181818] border border-white/[0.12] font-tech text-[10px] text-[#A3A3A3] hover:text-[#FFFFFF] shrink-0"
              >
                {tr('Ändern', 'Edit')}
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#A3A3A3] shrink-0">
                <Scale className="w-3.5 h-3.5 text-[#FFFFFF]" />
                <span>{tr('Gewicht heute', 'Weight today')}</span>
              </div>
              <input
                id="food-quick-weight-input"
                type="text"
                inputMode="decimal"
                value={weightInput}
                onChange={(e) => setWeightInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const parsed = Number(weightInput.replace(',', '.'))
                    if (Number.isFinite(parsed) && parsed >= 35 && parsed <= 250) {
                      onLogDailyWeight(Math.round(parsed * 100) / 100)
                      playSetComplete()
                      setEditingTodayWeight(false)
                    }
                  }
                }}
                placeholder="78.0"
                aria-label={tr('Gewicht heute in kg', 'Today weight in kg')}
                className="flex-1 min-w-0 h-8 px-3 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                id="food-quick-weight-save-btn"
                type="button"
                onClick={() => {
                  const parsed = Number(weightInput.replace(',', '.'))
                  if (Number.isFinite(parsed) && parsed >= 35 && parsed <= 250) {
                    onLogDailyWeight(Math.round(parsed * 100) / 100)
                    playSetComplete()
                    setEditingTodayWeight(false)
                  }
                }}
                className="touch-btn h-8 px-3.5 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold shrink-0"
              >
                {tr('Loggen', 'Log')}
              </button>
            </div>
          )}
        </section>

        {/* 3 Sub-Tabs: Tagebuch/Diary | Mikros/Micros | TDEE */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#111111] border border-white/[0.12]">
          {(
            [
              { id: 'diary', label: tr('Tagebuch', 'Diary') },
              { id: 'micros', label: tr('Mikros', 'Micros') },
              { id: 'tdee', label: 'TDEE' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              id={`food-subtab-${t.id}`}
              type="button"
              onClick={() => {
                if (subSection !== t.id) playUiTick()
                setSubSection(t.id)
              }}
              className={`touch-btn h-9 rounded-full text-xs font-semibold ${
                subSection === t.id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Sub-View 1: Diary */}
        {subSection === 'diary' && (
          <section className="space-y-2">
            {todayLogs.length === 0 ? (
              <div className="n-card p-6 text-center text-xs text-[#7D7D7D]">
                {tr(
                  'Heute noch keine Einträge — nutze oben Text, Barcode oder Foto.',
                  'No entries today yet — use Text, Barcode, or Photo above.'
                )}
              </div>
            ) : (
              todayLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="n-card px-3.5 py-3 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#7D7D7D]">
                      <span>{entry.display_amount ?? `${entry.grams}g`}</span>
                      <span>·</span>
                      <span>{entry.computed_nutrients.data_source}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#FFFFFF] truncate mt-0.5">
                      {entry.name}
                    </div>
                    <div className="font-tech text-[11px] text-[#9E9E9E] mt-0.5">
                      {entry.computed_nutrients.kcal} kcal · P {entry.computed_nutrients.protein_g}g
                      · C {entry.computed_nutrients.carbs_g}g · F {entry.computed_nutrients.fat_g}g
                      {(entry.computed_nutrients.caffeine_mg ?? 0) > 0 && (
                        <span>
                          {' '}
                          · {entry.computed_nutrients.caffeine_mg}mg {tr('Koffein', 'caf')}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${entry.name} ${tr('löschen', 'delete')}`}
                    onClick={() => onDeleteFoodEntry(entry.id)}
                    className="touch-btn w-8 h-8 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#7D7D7D] hover:text-[#FFFFFF] shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}

            {nutrition.off_write_queue.length > 0 && (
              <div className="n-card-soft p-3 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 text-[#CCCCCC]">
                  <Database className="w-4 h-4 text-[#9E9E9E]" />
                  <span>
                    {tr('Offline-Queue', 'Offline queue')}: {nutrition.off_write_queue.length}{' '}
                    {tr('Produkt(e) bereit zum Sync', 'item(s) ready to sync')}
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Sub-View 2: Micronutrients & Fatty Acids */}
        {subSection === 'micros' && (
          <div className="space-y-3.5">
            <section className="n-card p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#8E8E8E]">
                  {tr('Mikronährstoffe & Ballaststoffe', 'Micronutrients & fiber')}
                </span>
                <button
                  id="toggle-all-micros-btn"
                  type="button"
                  onClick={() => {
                    setShowAllMicros((prev) => !prev)
                    setExpandedMicroKey(null)
                  }}
                  aria-pressed={showAllMicros}
                  className={`touch-btn px-3 py-1 rounded-full text-[11px] font-semibold transition-colors ${
                    showAllMicros
                      ? 'bg-[#FFFFFF] text-[#000000]'
                      : 'bg-[#1A1A1A] border border-white/[0.14] text-[#CCCCCC]'
                  }`}
                >
                  {tr('Alle', 'All')}
                </button>
              </div>

              {healthProfile ? (() => {
                const localizedHealth = getLocalizedHealthText(healthProfile, lang)
                return (
                <div className="n-card-soft p-3 space-y-2 border border-white/[0.12]">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        playUiTick()
                        setHealthDetailsOpen((prev) => !prev)
                      }}
                      className="flex items-center gap-2 text-left min-w-0 flex-1"
                    >
                      <HeartPulse className="w-3.5 h-3.5 text-[#D71921] shrink-0" />
                      <span className="text-[11px] font-bold text-[#FFFFFF] truncate">
                        {tr('Healthmaxxing-Profil aktiv', 'Healthmaxxing profile active')}
                      </span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 text-[#8E8E8E] shrink-0 transition-transform ${
                          healthDetailsOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <div className="flex items-center gap-2 shrink-0">
                      {onOpenHealthCheck && (
                        <button
                          type="button"
                          onClick={() => {
                            playUiTick()
                            onOpenHealthCheck()
                          }}
                          className="touch-btn px-2 py-0.5 rounded-full bg-white/[0.1] text-[10px] font-semibold text-[#FFFFFF]"
                        >
                          {tr('Bearbeiten', 'Edit')}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          clearHealthProfile()
                          setHealthProfile(null)
                          setHealthDetailsOpen(false)
                        }}
                        className="touch-btn text-[10px] text-[#8E8E8E] hover:text-[#FFFFFF] flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>{tr('Standard', 'Default')}</span>
                      </button>
                    </div>
                  </div>

                  {localizedHealth.focusHighlights.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {localizedHealth.focusHighlights.map((tag) => (
                        <span
                          key={tag}
                          className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[10px] font-medium text-[#CCCCCC]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {healthDetailsOpen && (
                    <div className="space-y-2 pt-1.5 border-t border-white/[0.08] animate-pop">
                      <p className="text-[11px] text-[#CCCCCC] leading-relaxed">
                        {localizedHealth.summary}
                      </p>
                      {localizedHealth.medicalDisclaimer && (
                        <div className="p-2.5 rounded-xl bg-[#1A1510] border border-amber-500/25 flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                          <p className="text-[10px] text-amber-100/90 leading-relaxed">
                            {localizedHealth.medicalDisclaimer}
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                </div>
                )
              })() : (
                onOpenHealthCheck && (
                  <button
                    type="button"
                    onClick={() => {
                      playUiTick()
                      onOpenHealthCheck()
                    }}
                    className="touch-btn w-full p-3 rounded-2xl bg-[#141414] border border-white/[0.1] hover:border-white/[0.22] flex items-center justify-between gap-2 text-left transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-7 h-7 rounded-full bg-[#1E1E1E] flex items-center justify-center shrink-0">
                        <HeartPulse className="w-3.5 h-3.5 text-[#D71921]" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#FFFFFF] truncate">
                          {tr('AI Gesundheits-Check', 'AI Health Check')}
                        </div>
                        <div className="text-[10px] text-[#8E8E8E] truncate">
                          {tr(
                            'Krankheiten, Verletzungen oder Mängel berücksichtigen',
                            'Tailor targets for conditions, injuries or deficiencies'
                          )}
                        </div>
                      </div>
                    </div>
                    <Sparkles className="w-3.5 h-3.5 text-[#8E8E8E] shrink-0" />
                  </button>
                )
              )}

              <div className="space-y-3">
                {MICRONUTRIENT_TARGETS.map((m) => {
                  const currentVal = dailyTotals[m.key] ?? 0
                  const customTarget = healthProfile?.microTargetOverrides[m.key as CoreMicroKey]
                  const effectiveTarget = customTarget ?? m.target
                  const pct = Math.min(100, Math.round((currentVal / effectiveTarget) * 100))
                  return (
                    <div key={m.key} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs gap-2">
                        <span className="font-medium text-[#FFFFFF] flex items-center gap-1.5 min-w-0">
                          <span className="truncate">
                            {translateMicroLabel(m.key, m.label, lang)}
                          </span>
                          {customTarget !== undefined && (
                            <span className="px-1.5 py-0.2 rounded-full bg-white/[0.12] font-tech text-[9px] font-bold text-[#FFFFFF] shrink-0">
                              AI
                            </span>
                          )}
                        </span>
                        <span className="font-tech text-[11px] text-[#CCCCCC] shrink-0">
                          {currentVal} / {effectiveTarget} {m.unit}{' '}
                          <span className="text-[#7D7D7D]">
                            ({Math.round((currentVal / effectiveTarget) * 100)} %)
                          </span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                        <div
                          className="h-full bg-[#FFFFFF] transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )
                })}
              </div>

              {showAllMicros && (
                <div className="pt-2 space-y-4 animate-pop">
                  {EXTENDED_MICRO_GROUPS.map((group) => {
                    const items = EXTENDED_MICRO_DEFS.filter((d) => d.category === group.id)
                    return (
                      <div key={group.id} className="border-t border-white/[0.08] pt-3.5 space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#8E8E8E]">
                            {tr(group.labelDe, group.labelEn)}
                          </span>
                          <span className="font-tech text-[10px] text-[#6E6E6E]">
                            {items.length}
                          </span>
                        </div>

                        <div className="space-y-2.5">
                          {items.map((def) => {
                            const currentVal = extendedMicroTotals[def.key] ?? 0
                            const rawPct = Math.round((currentVal / def.target) * 100)
                            const barPct = Math.min(100, rawPct)
                            const isOpen = expandedMicroKey === def.key
                            return (
                              <div key={def.key} className="space-y-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setExpandedMicroKey((prev) =>
                                      prev === def.key ? null : def.key
                                    )
                                  }
                                  aria-expanded={isOpen}
                                  className="w-full text-left space-y-1 group"
                                >
                                  <div className="flex items-baseline justify-between gap-2 text-xs">
                                    <span className="font-medium text-[#FFFFFF] inline-flex items-center gap-1 min-w-0 truncate">
                                      <span className="truncate">
                                        {tr(def.labelDe, def.labelEn)}
                                      </span>
                                      <ChevronDown
                                        className={`w-3 h-3 text-[#6E6E6E] shrink-0 transition-transform ${
                                          isOpen ? 'rotate-180 text-[#FFFFFF]' : ''
                                        }`}
                                      />
                                    </span>
                                    <span className="font-tech text-[11px] text-[#CCCCCC] shrink-0">
                                      {currentVal} / {def.target} {def.unit}{' '}
                                      <span className="text-[#7D7D7D]">({rawPct} %)</span>
                                    </span>
                                  </div>
                                  <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                                    <div
                                      className="h-full bg-[#FFFFFF] transition-all duration-300"
                                      style={{ width: `${barPct}%` }}
                                    />
                                  </div>
                                </button>

                                {isOpen && (
                                  <div className="rounded-xl bg-[#0B0B0B] border border-white/[0.08] px-3 py-2 text-[11px] text-[#9E9E9E] space-y-1">
                                    <div>
                                      <span className="text-[#CCCCCC] font-semibold">
                                        {tr('Funktion', 'Function')}:{' '}
                                      </span>
                                      {tr(def.functionDe, def.functionEn)}
                                    </div>
                                    <div>
                                      <span className="text-[#CCCCCC] font-semibold">
                                        {tr('Vorkommen', 'Sources')}:{' '}
                                      </span>
                                      {tr(def.sourcesDe, def.sourcesEn)}
                                    </div>
                                  </div>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}

                  <p className="text-[11px] text-[#6E6E6E] leading-relaxed border-t border-white/[0.08] pt-3">
                    {tr(
                      'Tippe auf einen Nährstoff für Funktion & Vorkommen. Aminosäuren werden bei fehlender Herstellerangabe aus deinem geloggten Protein geschätzt.',
                      'Tap any nutrient for function & food sources. Amino acids are estimated from logged protein when not explicitly declared.'
                    )}
                  </p>
                </div>
              )}
            </section>

            {/* Fatty Acids Card (same progress-bar style as Micronutrients) */}
            <section
              aria-label={tr('Fettsäuren', 'Fatty acids')}
              className="n-card p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#8E8E8E]">
                  {tr('Fettsäuren', 'Fatty acids')}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#181818] border border-white/[0.12] font-tech text-[10px] text-[#CCCCCC]">
                  {fattyAcidSummary.omega6To3Ratio !== null
                    ? `O6:O3 ${fattyAcidSummary.omega6To3Ratio}:1 · ≤5:1`
                    : 'O6:O3 ≤ 5:1'}
                </span>
              </div>

              <div className="space-y-3">
                {FATTY_ACID_DEFS.map((def) => {
                  const currentVal = fattyAcidSummary.values[def.key] ?? 0
                  const rawPct = Math.round((currentVal / def.target) * 100)
                  const barPct = Math.min(100, rawPct)
                  const isOpen = expandedMicroKey === def.key
                  return (
                    <div key={def.key} className="space-y-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedMicroKey((prev) => (prev === def.key ? null : def.key))
                        }
                        aria-expanded={isOpen}
                        className="w-full text-left space-y-1"
                      >
                        <div className="flex items-baseline justify-between gap-2 text-xs">
                          <span className="font-medium text-[#FFFFFF] inline-flex items-center gap-1 min-w-0 truncate">
                            <span className="truncate">
                              {tr(def.labelDe, def.labelEn)}
                            </span>
                            <ChevronDown
                              className={`w-3 h-3 text-[#6E6E6E] shrink-0 transition-transform ${
                                isOpen ? 'rotate-180 text-[#FFFFFF]' : ''
                              }`}
                            />
                          </span>
                          <span className="font-tech text-[11px] text-[#CCCCCC] shrink-0">
                            {currentVal} / {def.target} {def.unit}{' '}
                            <span className="text-[#7D7D7D]">({rawPct} %)</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-white/[0.1] overflow-hidden">
                          <div
                            className="h-full bg-[#FFFFFF] transition-all duration-300"
                            style={{ width: `${barPct}%` }}
                          />
                        </div>
                      </button>

                      {isOpen && (
                        <div className="rounded-xl bg-[#0B0B0B] border border-white/[0.08] px-3 py-2 text-[11px] text-[#9E9E9E] space-y-1">
                          <div>
                            <span className="text-[#CCCCCC] font-semibold">
                              {tr('Richtwert', 'Target range')}:{' '}
                            </span>
                            {tr(def.rangeHintDe, def.rangeHintEn)}
                          </div>
                          <div>
                            <span className="text-[#CCCCCC] font-semibold">
                              {tr('Funktion', 'Function')}:{' '}
                            </span>
                            {tr(def.functionDe, def.functionEn)}
                          </div>
                          <div>
                            <span className="text-[#CCCCCC] font-semibold">
                              {tr('Vorkommen', 'Sources')}:{' '}
                            </span>
                            {tr(def.sourcesDe, def.sourcesEn)}
                          </div>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="border-t border-white/[0.08] pt-2.5 flex items-center justify-between gap-2 text-[11px] text-[#8E8E8E]">
                <span>{tr('Omega-6 : Omega-3 Verhältnis', 'Omega-6 : Omega-3 ratio')}</span>
                <span className="font-tech text-[#CCCCCC]">
                  {fattyAcidSummary.omega6To3Ratio !== null
                    ? `${fattyAcidSummary.omega6To3Ratio} : 1 (${
                        fattyAcidSummary.omega6To3Ratio <= 5
                          ? tr('optimal ≤ 5:1', 'optimal ≤ 5:1')
                          : tr('Ziel ≤ 5:1', 'target ≤ 5:1')
                      })`
                    : tr('Ziel ≤ 5:1', 'Target ≤ 5:1')}
                </span>
              </div>
            </section>
          </div>
        )}

        {/* Sub-View 3: TDEE & Weight Trend (Always-visible trend chart!) */}
        {subSection === 'tdee' && (
          <section className="space-y-3.5">
            <div className="n-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#8E8E8E]">
                    {tr('Gewichtstrend (EWMA)', 'Weight trend (EWMA)')}
                  </div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-tech text-2xl font-bold text-[#FFFFFF]">
                      {exp.trend_weight_kg.toLocaleString(locale, {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 2,
                      })}{' '}
                      kg
                    </span>
                    <span className="font-tech text-xs text-[#9E9E9E]">
                      ({exp.weekly_rate_kg > 0 ? '+' : ''}
                      {exp.weekly_rate_kg} kg/{tr('Wo', 'wk')})
                    </span>
                  </div>
                </div>
                <Scale className="w-4 h-4 text-[#8E8E8E]" />
              </div>

              <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.08] p-3">
                <WeightTrendChart
                  points={trendPoints}
                  fallbackWeightKg={exp.trend_weight_kg}
                  weeklyRateKg={exp.weekly_rate_kg}
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  aria-label={tr('Heutiges Gewicht in kg', 'Today weight in kg')}
                  className="flex-1 min-w-0 w-full h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-[#FFFFFF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const val = Number(weightInput.replace(',', '.'))
                    if (Number.isFinite(val) && val > 30 && val < 250) {
                      onLogDailyWeight(Math.round(val * 10) / 10)
                    }
                  }}
                  className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{tr('Waage', 'Log')}</span>
                </button>
              </div>
            </div>

            <div className="n-card p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#8E8E8E]">
                    {tr('Adaptiver Energieverbrauch', 'Adaptive expenditure')}
                  </div>
                  <div className="font-tech text-2xl font-bold text-[#FFFFFF] mt-0.5">
                    {exp.current_tdee_kcal.toLocaleString(locale)} kcal/{tr('Tag', 'day')}
                  </div>
                  <div className="text-xs text-[#8E8E8E] mt-0.5">
                    {exp.is_adaptive_active
                      ? `${tr('Aktiv', 'Active')} (${exp.data_days_count} ${tr('Tage Daten', 'days data')})`
                      : `${tr('Kalibrierung', 'Calibrating')} (${exp.data_days_count}/14 ${tr('Tage', 'days')})`}
                  </div>
                </div>
                <CheckCircle2 className="w-4 h-4 text-[#FFFFFF]" />
              </div>

              <div className="grid grid-cols-3 gap-1.5 text-center">
                <div className="n-card-soft p-2.5">
                  <div className="text-[10px] text-[#7D7D7D]">BMR</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF] mt-0.5">
                    {exp.initial_bmr_kcal}
                  </div>
                </div>
                <div className="n-card-soft p-2.5">
                  <div className="text-[10px] text-[#7D7D7D]">{tr('Alltag', 'NEAT')}</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF] mt-0.5">
                    ×{exp.neat_factor}
                  </div>
                </div>
                <div className="n-card-soft p-2.5">
                  <div className="text-[10px] text-[#7D7D7D]">{tr('Training', 'Training')}</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF] mt-0.5">
                    +{exp.training_factor}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'cut', label: tr('Diät', 'Cut'), rate: -0.5, sub: tr('-0,5 %/Wo', '-0.5%/wk') },
                    { id: 'maintain', label: tr('Erhalt', 'Maintain'), rate: 0, sub: tr('0 %/Wo', '0%/wk') },
                    { id: 'bulk', label: tr('Aufbau', 'Bulk'), rate: 0.25, sub: tr('+0,25 %/Wo', '+0.25%/wk') },
                  ] as const
                ).map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onChangeGoal(g.id, g.rate)}
                    className={`touch-btn py-2 rounded-2xl border text-center ${
                      exp.target_goal === g.id
                        ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                        : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                    }`}
                  >
                    <div className="text-xs font-bold">{g.label}</div>
                    <div className="text-[10px] opacity-75">{g.sub}</div>
                  </button>
                ))}
              </div>

              {checkInPauseNote ? (
                <div className="rounded-2xl bg-[#161616] border border-white/[0.16] p-3 text-xs text-[#CCCCCC] leading-relaxed">
                  <div className="text-xs font-bold text-[#FFFFFF] mb-1">
                    {tr('Check-in pausiert (Profil)', 'Check-in paused (Profile)')}
                  </div>
                  {checkInPauseNote}
                </div>
              ) : (
                <button
                  id="run-weekly-checkin-btn"
                  type="button"
                  onClick={onRunWeeklyCheckIn}
                  className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{tr('Wochen-Check-in durchführen', 'Run weekly check-in')}</span>
                </button>
              )}

              {exp.weekly_checkins.length > 0 && (
                <div className="pt-2.5 n-divider space-y-2">
                  <div className="text-xs text-[#7D7D7D]">
                    {tr('Check-in Historie', 'Check-in history')}
                  </div>
                  {exp.weekly_checkins.slice(0, 3).map((chk) => (
                    <div key={chk.id} className="n-card-soft p-2.5 space-y-1 text-xs">
                      <div className="flex items-center justify-between font-tech text-[11px]">
                        <span className="text-[#8E8E8E]">{chk.date}</span>
                        <span className="font-bold text-[#FFFFFF]">
                          TDEE {chk.new_tdee_kcal} kcal ({chk.tdee_delta_kcal >= 0 ? '+' : ''}
                          {chk.tdee_delta_kcal})
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9E9E9E]">{chk.note}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </div>

      {suppStackModalOpen && (
        <SuppStackModal
          initialItems={suppStack}
          mergedCatalog={mergedCatalog}
          foodLogs={nutrition.food_logs}
          onSave={handleSaveSuppStack}
          onSaveAndLog={handleSaveAndLogSuppStack}
          onClose={() => setSuppStackModalOpen(false)}
        />
      )}

      {copyYesterdayOpen && yesterdayLogs.length > 0 && (
        <CopyYesterdayModal
          yesterdayLogs={yesterdayLogs}
          onConfirm={handleCopyYesterdayConfirm}
          onClose={() => setCopyYesterdayOpen(false)}
        />
      )}

      {quickMacroOpen && (
        <QuickMacroModal
          dateIso={today}
          onLog={handleQuickMacroLog}
          onClose={() => setQuickMacroOpen(false)}
        />
      )}

      {aiAssistantOpen && (
        <AiFoodAssistantModal
          dateIso={today}
          catalog={mergedCatalog}
          onLogItems={handleAiAssistantLog}
          onClose={() => setAiAssistantOpen(false)}
        />
      )}
    </div>
  )
}
