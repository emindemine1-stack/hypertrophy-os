import {
  AlertTriangle,
  Camera,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Globe,
  MessageSquareText,
  Mic,
  Pill,
  Plus,
  RefreshCw,
  ScanBarcode,
  Scale,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  computeDailyExtendedMicros,
  EXTENDED_MICRO_DEFS,
  EXTENDED_MICRO_GROUPS,
} from '../data/extendedMicros'
import { computeDailyFattyAcids, FATTY_ACID_DEFS } from '../data/fattyAcids'
import { getTodayIso, MICRONUTRIENT_TARGETS, SEED_FOOD_ITEMS } from '../data/nutritionSeed'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMicroLabel } from '../i18n/translations'
import {
  analyzeFoodPhoto,
  parseNaturalFoodText,
  type PhotoDemoPreset,
} from '../services/nutritionServices'
import type {
  ExpenditureGoal,
  FoodItem,
  FoodLogEntry,
  MealSlot,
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
import {
  ensureSeedLoaded,
  lookupBarcode,
  searchLocalFoods,
  searchOnlineOpenFoodFacts,
  type OnlineSearchHit,
} from '../utils/foodWaterfall'
import { scaleNutrients, sumDailyNutrients } from '../utils/nutritionEngine'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { AiFoodAssistantModal } from './AiFoodAssistantModal'
import { BarcodeQuickEntryModal } from './BarcodeQuickEntryModal'
import { CopyYesterdayModal } from './CopyYesterdayModal'
import { FoodReviewModal } from './FoodReviewModal'
import { QuickMacroModal } from './QuickMacroModal'
import { SuppStackModal } from './SuppStackModal'
import { WeightTrendChart } from './WeightTrendChart'

const CameraBarcodeScannerModal = lazy(() =>
  import('./CameraBarcodeScannerModal').then((m) => ({ default: m.CameraBarcodeScannerModal }))
)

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
  onNotify: (msg: string) => void
}

type InputTab = 'nlp' | 'barcode' | 'photo'
type SubSection = 'diary' | 'micros' | 'tdee'

export function FoodLogView({
  nutrition,
  checkInPauseNote,
  onAddFoodEntries,
  onDeleteFoodEntry,
  onLogDailyWeight,
  onRunWeeklyCheckIn,
  onChangeGoal,
  onNotify,
}: FoodLogViewProps) {
  const { lang, tr, locale } = useLanguage()
  const today = getTodayIso()
  const [inputMode, setInputMode] = useState<InputTab>('nlp')
  const [subSection, setSubSection] = useState<SubSection>('diary')

  const [nlpText, setNlpText] = useState('')
  const [listening, setListening] = useState(false)
  const [seedReady, setSeedReady] = useState(false)
  const [onlineHits, setOnlineHits] = useState<OnlineSearchHit[]>([])
  const [onlineSearchBusy, setOnlineSearchBusy] = useState(false)
  const [onlineSearchedQuery, setOnlineSearchedQuery] = useState<string | null>(null)

  const [scannerOpen, setScannerOpen] = useState(false)
  const [barcodeInput, setBarcodeInput] = useState('')
  const [barcodeBusy, setBarcodeBusy] = useState(false)
  const [barcodeNote, setBarcodeNote] = useState<string | null>(null)
  const [quickEntryBarcode, setQuickEntryBarcode] = useState<string | null>(null)

  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  const [reviewState, setReviewState] = useState<{
    title: string
    subtitle?: string
    drafts: ReviewFoodDraft[]
    defaultSlot?: MealSlot
    nlpEtag?: string
  } | null>(null)

  // Phase 4 daily-logging state
  const [suppStack, setSuppStack] = useState<SuppStackItem[]>(() => loadDailySuppStack())
  const [suppStackModalOpen, setSuppStackModalOpen] = useState(false)
  const [copyYesterdayOpen, setCopyYesterdayOpen] = useState(false)
  const [quickMacroOpen, setQuickMacroOpen] = useState(false)
  const [aiAssistantOpen, setAiAssistantOpen] = useState(false)

  // Lazy-load local DE food seed once at runtime and cache in memory
  useEffect(() => {
    let mounted = true
    void ensureSeedLoaded().then(() => {
      if (mounted) setSeedReady(true)
    })
    return () => {
      mounted = false
    }
  }, [])

  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : String(nutrition.expenditure.trend_weight_kg)
  )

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

  // Instant 0 ms offline search across custom foods, user history (frequency-ranked), and DE seed
  const localSearchHits = useMemo(() => {
    if (nlpText.trim().length < 2) return []
    return searchLocalFoods(nlpText, seedReady ? 25 : 25, mergedCatalog, nutrition.food_logs)
  }, [nlpText, mergedCatalog, nutrition.food_logs, seedReady])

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

  const handleOnlineSearch = async (overrideQuery?: string) => {
    const query = (overrideQuery ?? nlpText).trim()
    if (query.length < 2) return
    setOnlineSearchBusy(true)
    setOnlineSearchedQuery(query)
    const hits = await searchOnlineOpenFoodFacts(query, 15)
    setOnlineHits(hits)
    setOnlineSearchBusy(false)
  }

  const handleSelectSearchItem = (
    item: FoodItem,
    subtitle: string,
    needsVerification = false,
    expectedKcal?: number
  ) => {
    playUiTick()
    setReviewState({
      title: item.name,
      subtitle,
      drafts: [
        {
          draft_id: `draft_srch_${Date.now().toString(36)}`,
          food_item: item,
          grams: item.default_grams,
          confidence: 100,
          input_mode: 'preset',
          needs_verification: needsVerification,
          expected_kcal: expectedKcal,
        },
      ],
    })
  }

  const handleRunNlp = (overrideText?: string) => {
    const query = (overrideText ?? nlpText).trim()
    if (!query) return
    const res = parseNaturalFoodText(query, mergedCatalog, nutrition.nlp_cache)
    if (res.items.length > 0) {
      setReviewState({
        title: tr('Freitext-Analyse', 'Text analysis'),
        subtitle: res.cacheHit
          ? `${tr('Cache-Treffer', 'Cache hit')} (${res.etag})`
          : `${res.items.length} ${tr('Zutaten erkannt', 'items detected')}`,
        drafts: res.items,
        nlpEtag: res.etag,
      })
    } else {
      // Explicit Enter fallback -> Online Open Food Facts search
      void handleOnlineSearch(query)
    }
  }

  const handleVoiceCapture = () => {
    const SpeechRec =
      (
        window as unknown as {
          SpeechRecognition?: new () => unknown
          webkitSpeechRecognition?: new () => unknown
        }
      ).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition
    if (!SpeechRec) {
      setNlpText('Flatwhite mit Sandwich (2 Scheiben Toastbrot, 1 Scheibe Gouda)')
      onNotify(
        tr(
          'Spracherkennung nicht verfügbar · Beispielsatz eingefügt',
          'Voice input unavailable · sample inserted'
        )
      )
      return
    }
    try {
      const rec = new SpeechRec() as {
        lang: string
        interimResults: boolean
        onresult: (ev: { results: { 0: { 0: { transcript: string } } } }) => void
        onerror: () => void
        onend: () => void
        start: () => void
      }
      rec.lang = lang === 'en' ? 'en-US' : 'de-DE'
      rec.interimResults = false
      setListening(true)
      rec.onresult = (ev) => {
        const transcript = ev.results[0][0].transcript
        setNlpText(transcript)
        handleRunNlp(transcript)
      }
      rec.onerror = () => setListening(false)
      rec.onend = () => setListening(false)
      rec.start()
    } catch {
      setListening(false)
    }
  }

  const handleBarcodeLookup = async (overrideCode?: string) => {
    const code = (overrideCode ?? barcodeInput).trim()
    if (!code) return
    setBarcodeInput(code)
    setBarcodeBusy(true)
    setBarcodeNote(null)
    const res = await lookupBarcode(code, mergedCatalog)
    setBarcodeBusy(false)

    if (res.found && res.item) {
      const stageNote =
        res.stage === '0a_custom'
          ? tr('Eigener Eintrag (0 ms, offline)', 'Custom entry (0 ms, offline)')
          : res.stage === '0b_history'
            ? tr('Verlauf-Treffer (0 ms, offline)', 'History hit (0 ms, offline)')
            : res.stage === '0b_seed'
              ? tr('DE-Seed Treffer (0 ms, offline)', 'DE Seed hit (0 ms, offline)')
              : tr('Open Food Facts (API)', 'Open Food Facts (API)')

      setBarcodeNote(stageNote)
      setReviewState({
        title: res.item.name,
        subtitle: stageNote,
        drafts: [
          {
            draft_id: `draft_bc_${Date.now().toString(36)}`,
            food_item: res.item,
            grams: res.item.default_grams,
            confidence: 100,
            input_mode: 'barcode',
            needs_verification: res.needsVerification,
            expected_kcal: res.expectedKcal,
          },
        ],
      })
    } else {
      setBarcodeNote(
        tr(
          `Barcode ${res.code || code} nicht gefunden — Schnelleingabe geöffnet.`,
          `Barcode ${res.code || code} not found — quick entry opened.`
        )
      )
      setQuickEntryBarcode(res.code || code)
    }
  }

  const handlePhotoPreset = (preset: PhotoDemoPreset, label: string) => {
    setPhotoBusy(true)
    window.setTimeout(() => {
      const drafts = analyzeFoodPhoto(preset, nutrition.food_cache)
      setPhotoBusy(false)
      setReviewState({
        title: `${tr('Foto-Analyse', 'Photo analysis')} · ${label}`,
        subtitle: tr(
          'Komponenten segmentiert — Gramm vor dem Speichern anpassbar.',
          'Components detected — adjust grams before saving.'
        ),
        drafts,
      })
    }, 350)
  }

  const handleConfirmReview = (drafts: ReviewFoodDraft[], mealSlot: MealSlot) => {
    const now = Date.now()
    const entries: FoodLogEntry[] = drafts.map((d, idx) => {
      const prep = d.prep_alternatives?.find((p) => p.id === d.selected_prep_id)
      const unit = d.food_item.serving_unit ?? 'g'
      const sg = Math.max(0.1, d.food_item.serving_grams ?? 1)
      let displayAmount = `${d.grams} g`
      if (unit === 'ml') {
        displayAmount = `${Math.round(d.grams)} ml`
      } else if (unit === 'capsule' || unit === 'tablet' || unit === 'scoop' || unit === 'piece') {
        const cnt = Math.round((d.grams / sg) * 10) / 10
        const label =
          unit === 'capsule'
            ? tr(cnt === 1 ? 'Kapsel' : 'Kapseln', cnt === 1 ? 'capsule' : 'capsules')
            : unit === 'tablet'
              ? tr(cnt === 1 ? 'Tablette' : 'Tabletten', cnt === 1 ? 'tablet' : 'tablets')
              : unit === 'scoop'
                ? cnt === 1
                  ? 'Scoop'
                  : 'Scoops'
                : tr('Stück', cnt === 1 ? 'pc' : 'pcs')
        displayAmount = `${cnt} ${label}`
      }
      return {
        id: `fl_${now.toString(36)}_${idx}`,
        date: today,
        timestamp: now + idx,
        meal_slot: mealSlot,
        food_item_id: d.food_item.id,
        name:
          prep && prep.extra_kcal > 0 ? `${d.food_item.name} (${prep.label})` : d.food_item.name,
        grams: d.grams,
        display_amount: displayAmount,
        input_mode: d.input_mode,
        computed_nutrients: scaleNutrients(d.food_item.nutrients_per_100g, d.grams, prep),
      }
    })
    const newCacheItems = drafts.map((d) => d.food_item)
    onAddFoodEntries(
      entries,
      newCacheItems,
      reviewState?.nlpEtag ? { etag: reviewState.nlpEtag, items: drafts } : undefined
    )
    setReviewState(null)
    setNlpText('')
  }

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

  const handleAiAssistantLog = (entries: FoodLogEntry[], cachedItems: FoodItem[]) => {
    onAddFoodEntries(entries, cachedItems)
    const totals = sumDailyNutrients(entries)
    onNotify(
      `${tr('KI-Chat', 'AI Ask')} · ${entries.length} ${tr(
        entries.length === 1 ? 'Eintrag' : 'Einträge',
        entries.length === 1 ? 'item' : 'items'
      )} · +${totals.kcal} kcal · +${Math.round(totals.protein_g)}g P`
    )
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

        {/* Central 3-Mode Quick-Input Bar + AI Ask & Quick-Macro Buttons */}
        <section aria-label={tr('Schnelle Erfassung', 'Quick log')} className="n-card p-3.5 space-y-2.5">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.12]">
            {(
              [
                { id: 'nlp', label: tr('Text', 'Text'), icon: MessageSquareText },
                { id: 'barcode', label: 'Barcode', icon: ScanBarcode },
                { id: 'photo', label: tr('Foto', 'Photo'), icon: Camera },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`food-mode-${id}`}
                type="button"
                onClick={() => {
                  if (inputMode !== id) playUiTick()
                  setInputMode(id)
                }}
                className={`touch-btn h-9 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 px-2 ${
                  inputMode === id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              id="food-ai-assistant-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setAiAssistantOpen(true)
              }}
              className="touch-btn flex-1 h-10 px-3.5 rounded-full bg-[#121212] border border-[#D71921]/55 hover:border-[#D71921] font-tech text-[11px] font-bold text-[#FFFFFF] flex items-center justify-center gap-1.5 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D71921] shrink-0" />
              <span>{tr('KI-Chat', 'AI Ask')}</span>
              <span className="text-[9px] text-[#8E8E8E] font-normal">
                · {tr('Foto & Suche', 'Photo & Search')}
              </span>
            </button>
            <button
              id="food-quick-macro-btn"
              type="button"
              onClick={() => {
                playUiTick()
                setQuickMacroOpen(true)
              }}
              className="touch-btn h-10 px-3.5 rounded-full bg-[#151515] border border-white/[0.16] hover:border-[#D71921] font-tech text-[11px] font-bold text-[#FFFFFF] flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <span className="text-[#D71921]">+</span>
              <span>{tr('Makros', 'Macros')}</span>
            </button>
          </div>

          {inputMode === 'nlp' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  id="food-nlp-input"
                  type="text"
                  value={nlpText}
                  onChange={(e) => {
                    setNlpText(e.target.value)
                    setOnlineHits([])
                    setOnlineSearchedQuery(null)
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRunNlp()
                  }}
                  placeholder={tr(
                    'Suchen (Offline-Seed) oder z. B. 250g Magerquark…',
                    'Search (offline seed) or e.g. 250g quark…'
                  )}
                  className="flex-1 min-w-0 w-full h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />
                <button
                  type="button"
                  onClick={handleVoiceCapture}
                  aria-label={tr('Spracheingabe', 'Voice input')}
                  className={`touch-btn w-10 h-10 rounded-full border flex items-center justify-center shrink-0 ${
                    listening
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#1A1A1A] border-white/[0.14] text-[#CCCCCC]'
                  }`}
                >
                  <Mic className="w-4 h-4" />
                </button>
                <button
                  id="food-nlp-submit-btn"
                  type="button"
                  onClick={() => handleRunNlp()}
                  disabled={!nlpText.trim()}
                  className="touch-btn h-10 px-3.5 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
                >
                  {tr('Hinzufügen', 'Add')}
                </button>
              </div>

              {/* Instant Offline Search Results + Explicit Online OFF Search Trigger */}
              {nlpText.trim().length >= 2 && (
                <div className="n-card-soft p-2.5 space-y-2 animate-pop">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="font-tech text-[10px] tracking-[0.12em] text-[#8E8E8E] uppercase flex items-center gap-1">
                      <Search className="w-3 h-3" />
                      <span>
                        {tr('LOKALE TREFFER', 'OFFLINE MATCHES')} ({localSearchHits.length})
                      </span>
                    </span>
                    <button
                      type="button"
                      disabled={onlineSearchBusy}
                      onClick={() => void handleOnlineSearch()}
                      className="touch-btn px-2.5 py-1 rounded-full bg-[#1C1C1C] border border-white/[0.16] font-tech text-[10px] font-bold text-[#FFFFFF] flex items-center gap-1"
                    >
                      <Globe className="w-3 h-3" />
                      <span>
                        {onlineSearchBusy
                          ? tr('SUCHE…', 'SEARCHING…')
                          : tr('Online suchen', 'Search Online')}
                      </span>
                    </button>
                  </div>

                  {localSearchHits.length > 0 && (
                    <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                      {localSearchHits.map((hit) => (
                        <button
                          key={`${hit.source}_${hit.item.id}`}
                          type="button"
                          onClick={() =>
                            handleSelectSearchItem(
                              hit.item,
                              hit.source === 'custom'
                                ? tr('Eigener Eintrag (0 ms)', 'Custom local (0 ms)')
                                : hit.source === 'history'
                                  ? tr('Verlauf (0 ms)', 'History (0 ms)')
                                  : tr('DE-Seed (Offline)', 'DE Seed (Offline)')
                            )
                          }
                          className="touch-btn w-full text-left px-2.5 py-2 rounded-xl bg-[#0C0C0C] hover:bg-[#161616] border border-white/[0.08] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                                {hit.item.name}
                              </span>
                              <span className="font-tech text-[9px] px-1.5 py-0.5 rounded bg-white/[0.08] text-[#9E9E9E] shrink-0 uppercase">
                                {hit.source === 'custom'
                                  ? 'CUSTOM'
                                  : hit.source === 'history'
                                    ? 'HISTORY'
                                    : 'DE'}
                              </span>
                            </div>
                            {hit.item.brand && (
                              <div className="text-[10px] text-[#7D7D7D] truncate">
                                {hit.item.brand}
                              </div>
                            )}
                          </div>
                          <div className="text-right font-tech text-[10px] text-[#CCCCCC] shrink-0">
                            <div className="font-bold text-[#FFFFFF]">
                              {hit.item.nutrients_per_100g.kcal} kcal
                            </div>
                            <div className="text-[#8E8E8E]">
                              P{hit.item.nutrients_per_100g.protein_g} · C
                              {hit.item.nutrients_per_100g.carbs_g} · F
                              {hit.item.nutrients_per_100g.fat_g}
                            </div>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {localSearchHits.length === 0 && !onlineSearchedQuery && (
                    <div className="px-1 py-1.5 text-[11px] text-[#8E8E8E]">
                      {tr(
                        'Kein Offline-Treffer — tippe auf „Online suchen“ oder Enter für Open Food Facts.',
                        'No offline match — tap "Search Online" or press Enter for Open Food Facts.'
                      )}
                    </div>
                  )}

                  {/* Explicit Online Open Food Facts Results */}
                  {onlineSearchedQuery && (
                    <div className="pt-2 border-t border-dashed border-white/[0.12] space-y-1.5">
                      <div className="font-tech text-[10px] tracking-[0.12em] text-[#8E8E8E] uppercase px-1">
                        OPEN FOOD FACTS ({onlineHits.length})
                      </div>
                      {onlineSearchBusy ? (
                        <div className="px-1 py-2 font-tech text-[11px] text-[#9E9E9E]">
                          {tr('Lade Online-Ergebnisse…', 'Loading online results…')}
                        </div>
                      ) : onlineHits.length === 0 ? (
                        <div className="px-1 py-1.5 text-[11px] text-[#7D7D7D]">
                          {tr(
                            'Keine Online-Treffer auf Open Food Facts gefunden.',
                            'No online matches found on Open Food Facts.'
                          )}
                        </div>
                      ) : (
                        <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
                          {onlineHits.map((hit) => (
                            <button
                              key={`off_${hit.item.id}`}
                              type="button"
                              onClick={() =>
                                handleSelectSearchItem(
                                  hit.item,
                                  'Open Food Facts (Online)',
                                  hit.needsVerification,
                                  hit.expectedKcal
                                )
                              }
                              className="touch-btn w-full text-left px-2.5 py-2 rounded-xl bg-[#0C0C0C] hover:bg-[#161616] border border-white/[0.08] flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                                    {hit.item.name}
                                  </span>
                                  {hit.needsVerification && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[#D71921]/20 border border-[#D71921]/50 font-tech text-[9px] font-bold text-[#FFFFFF] shrink-0">
                                      <AlertTriangle className="w-2.5 h-2.5 text-[#D71921]" />
                                      <span>{tr('Prüfen', 'Check')}</span>
                                    </span>
                                  )}
                                </div>
                                {hit.item.brand && (
                                  <div className="text-[10px] text-[#7D7D7D] truncate">
                                    {hit.item.brand}
                                  </div>
                                )}
                              </div>
                              <div className="text-right font-tech text-[10px] text-[#CCCCCC] shrink-0">
                                <div className="font-bold text-[#FFFFFF]">
                                  {hit.item.nutrients_per_100g.kcal} kcal
                                </div>
                                <div className="text-[#8E8E8E]">
                                  P{hit.item.nutrients_per_100g.protein_g} · C
                                  {hit.item.nutrients_per_100g.carbs_g} · F
                                  {hit.item.nutrients_per_100g.fat_g}
                                </div>
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {nlpText.trim().length < 2 && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                  {[
                    'Flatwhite mit Sandwich (2 Scheiben Toastbrot, 1 Scheibe Gouda)',
                    '250g Magerquark mit 1 Banane und 50g Haferflocken',
                    '3 Eier mit 2 Scheiben Toastbrot',
                  ].map((example) => (
                    <button
                      key={example}
                      type="button"
                      onClick={() => {
                        setNlpText(example)
                        handleRunNlp(example)
                      }}
                      className="touch-btn px-2.5 py-1 rounded-full bg-[#181818] border border-white/[0.1] text-[11px] text-[#B5B5B5] whitespace-nowrap"
                    >
                      „{example.slice(0, 32)}…“
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {inputMode === 'barcode' && (
            <div className="space-y-2.5">
              <button
                id="food-camera-scan-btn"
                type="button"
                onClick={() => setScannerOpen(true)}
                className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-2"
              >
                <ScanBarcode className="w-4 h-4" />
                <span>{tr('Kamera-Scanner starten', 'Open camera scanner')}</span>
              </button>

              <div className="flex items-center gap-1.5 min-w-0">
                <input
                  id="food-barcode-input"
                  type="text"
                  inputMode="numeric"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleBarcodeLookup()
                  }}
                  placeholder={tr(
                    'Oder EAN / UPC manuell eingeben…',
                    'Or enter EAN / UPC manually…'
                  )}
                  className="flex-1 min-w-0 w-full h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />
                <button
                  id="food-barcode-submit-btn"
                  type="button"
                  disabled={barcodeBusy || !barcodeInput.trim()}
                  onClick={() => void handleBarcodeLookup()}
                  className="touch-btn h-10 px-4 rounded-full bg-[#1C1C1C] border border-white/[0.16] disabled:opacity-35 text-[#FFFFFF] text-xs font-semibold shrink-0"
                >
                  {barcodeBusy ? '…' : tr('Suchen', 'Lookup')}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { code: '4008400404127', label: tr('Magerquark', 'Quark') },
                  { code: '4260123456789', label: 'Whey Isolate' },
                  { code: '4009999000001', label: tr('Unbekannt → Neu', 'Unknown → New') },
                ].map((b) => (
                  <button
                    key={b.code}
                    type="button"
                    onClick={() => void handleBarcodeLookup(b.code)}
                    className="touch-btn px-2.5 py-1 rounded-full bg-[#181818] border border-white/[0.1] text-[11px] text-[#CCCCCC]"
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {barcodeNote && <div className="font-tech text-[11px] text-[#9E9E9E]">{barcodeNote}</div>}
            </div>
          )}

          {inputMode === 'photo' && (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-2"
              >
                <Camera className="w-4 h-4" />
                <span>
                  {photoBusy
                    ? tr('Analysiere Komponenten…', 'Analyzing meal…')
                    : tr('Mahlzeit fotografieren / hochladen', 'Take / upload meal photo')}
                </span>
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={() =>
                  handlePhotoPreset('chicken_bowl', tr('Kamera-Upload', 'Camera upload'))
                }
                className="hidden"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'chicken_bowl', label: tr('Hähnchen Bowl', 'Chicken Bowl') },
                    { id: 'salmon_plate', label: tr('Lachs & Spinat', 'Salmon Plate') },
                    { id: 'quark_bowl', label: tr('Quark Bowl', 'Quark Bowl') },
                  ] as const
                ).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePhotoPreset(p.id, p.label)}
                    className="touch-btn py-2 px-2 rounded-2xl bg-[#181818] border border-white/[0.12] text-xs font-medium text-[#FFFFFF] flex items-center justify-center gap-1"
                  >
                    <Sparkles className="w-3 h-3 text-[#9E9E9E]" />
                    <span className="truncate">{p.label}</span>
                  </button>
                ))}
              </div>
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

              <div className="space-y-3">
                {MICRONUTRIENT_TARGETS.map((m) => {
                  const currentVal = dailyTotals[m.key] ?? 0
                  const pct = Math.min(100, Math.round((currentVal / m.target) * 100))
                  return (
                    <div key={m.key} className="space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-medium text-[#FFFFFF]">
                          {translateMicroLabel(m.key, m.label, lang)}
                        </span>
                        <span className="font-tech text-[11px] text-[#CCCCCC]">
                          {currentVal} / {m.target} {m.unit}{' '}
                          <span className="text-[#7D7D7D]">
                            ({Math.round((currentVal / m.target) * 100)} %)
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
                            {lang === 'en' ? group.labelEn : group.labelDe}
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
                                        {lang === 'en' ? def.labelEn : def.labelDe}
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
                                      {lang === 'en' ? def.functionEn : def.functionDe}
                                    </div>
                                    <div>
                                      <span className="text-[#CCCCCC] font-semibold">
                                        {tr('Vorkommen', 'Sources')}:{' '}
                                      </span>
                                      {lang === 'en' ? def.sourcesEn : def.sourcesDe}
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
                              {lang === 'en' ? def.labelEn : def.labelDe}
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
                            {lang === 'en' ? def.rangeHintEn : def.rangeHintDe}
                          </div>
                          <div>
                            <span className="text-[#CCCCCC] font-semibold">
                              {tr('Funktion', 'Function')}:{' '}
                            </span>
                            {lang === 'en' ? def.functionEn : def.functionDe}
                          </div>
                          <div>
                            <span className="text-[#CCCCCC] font-semibold">
                              {tr('Vorkommen', 'Sources')}:{' '}
                            </span>
                            {lang === 'en' ? def.sourcesEn : def.sourcesDe}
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

      {scannerOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-50 bg-[#000000]/95 flex items-center justify-center text-xs text-[#CCCCCC]">
              {tr('Scanner wird geladen…', 'Loading scanner…')}
            </div>
          }
        >
          <CameraBarcodeScannerModal
            onDetected={(code) => {
              setScannerOpen(false)
              onNotify(`${tr('Barcode erkannt', 'Barcode scanned')} · ${code}`)
              void handleBarcodeLookup(code)
            }}
            onClose={() => setScannerOpen(false)}
          />
        </Suspense>
      )}

      {reviewState && (
        <FoodReviewModal
          title={reviewState.title}
          subtitle={reviewState.subtitle}
          initialDrafts={reviewState.drafts}
          defaultMealSlot={reviewState.defaultSlot}
          onConfirm={handleConfirmReview}
          onItemFixed={() =>
            onNotify(
              tr(
                'Korrigierte Makros lokal gespeichert (0 ms)',
                'Corrected macros saved locally (0 ms)'
              )
            )
          }
          onClose={() => setReviewState(null)}
        />
      )}

      {quickEntryBarcode !== null && (
        <BarcodeQuickEntryModal
          barcode={quickEntryBarcode}
          mode="new"
          onClose={() => setQuickEntryBarcode(null)}
          onSaved={(savedItem) => {
            setQuickEntryBarcode(null)
            onNotify(
              tr(
                'Lokal gespeichert — künftige Scans lösen in 0 ms auf.',
                'Saved locally — future scans resolve in 0 ms.'
              )
            )
            setReviewState({
              title: savedItem.name,
              subtitle: tr('Eigener Eintrag (0 ms, offline)', 'Custom entry (0 ms, offline)'),
              drafts: [
                {
                  draft_id: `draft_custom_${Date.now().toString(36)}`,
                  food_item: savedItem,
                  grams: savedItem.default_grams,
                  confidence: 100,
                  input_mode: 'barcode',
                },
              ],
            })
          }}
        />
      )}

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
          onLogItems={handleAiAssistantLog}
          onClose={() => setAiAssistantOpen(false)}
        />
      )}
    </div>
  )
}
