import {
  Activity,
  Camera,
  CheckCircle2,
  Database,
  Flame,
  MessageSquareText,
  Mic,
  Minus,
  Plus,
  RefreshCw,
  ScanBarcode,
  Scale,
  ShieldCheck,
  Sparkles,
  Trash2,
  Zap,
} from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { getTodayIso, MICRONUTRIENT_TARGETS } from '../data/nutritionSeed'
import {
  analyzeFoodPhoto,
  createOffContributionJob,
  lookupBarcodeOpenFoodFacts,
  parseNaturalFoodText,
  parseNutritionLabelOcr,
  type PhotoDemoPreset,
} from '../services/nutritionServices'
import type { MacroGoal, MacroProfile } from '../types/hypertrophy'
import type {
  ExpenditureGoal,
  FoodItem,
  FoodLogEntry,
  MealSlot,
  NutritionState,
  OfflineContributionJob,
  ReviewFoodDraft,
} from '../types/nutrition'
import { calculateMacros } from '../utils/hypertrophyEngine'
import { scaleNutrients, sumDailyNutrients } from '../utils/nutritionEngine'
import { FoodReviewModal } from './FoodReviewModal'

interface FoodLogViewProps {
  nutrition: NutritionState
  macroProfile: MacroProfile
  checkInPauseNote?: string | null
  onChangeMacroProfile: (patch: Partial<MacroProfile>) => void
  onApplyCalculatedTargets: (kcal: number, proteinG: number, carbsG: number, fatG: number) => void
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
type SubSection = 'diary' | 'micros' | 'tdee' | 'calculator'

const SAMPLE_OCR_TEXT = `Nährwerte pro 100 g
Brennwert: 1620 kJ / 385 kcal
Fett: 11,5 g
Kohlenhydrate: 46,0 g
Ballaststoffe: 7,5 g
Eiweiß: 24,0 g
Salz: 1,1 g`

const MACRO_GOALS: { id: MacroGoal; label: string; sub: string }[] = [
  { id: 'cut', label: 'Diät', sub: '-15 %' },
  { id: 'maintain', label: 'Erhalt', sub: '0 %' },
  { id: 'bulk', label: 'Aufbau', sub: '+10 %' },
]

const ACTIVITIES: { value: number; label: string }[] = [
  { value: 1.35, label: 'Büro · 3× Gym' },
  { value: 1.55, label: 'Aktiv · 4× Gym' },
  { value: 1.72, label: 'Sehr aktiv · 5–6×' },
]

export function FoodLogView({
  nutrition,
  macroProfile,
  checkInPauseNote,
  onChangeMacroProfile,
  onApplyCalculatedTargets,
  onAddFoodEntries,
  onDeleteFoodEntry,
  onLogDailyWeight,
  onRunWeeklyCheckIn,
  onChangeGoal,
  onQueueOffContribution,
  onNotify,
}: FoodLogViewProps) {
  const today = getTodayIso()
  const [inputMode, setInputMode] = useState<InputTab>('nlp')
  const [subSection, setSubSection] = useState<SubSection>('diary')

  // NLP input state
  const [nlpText, setNlpText] = useState('')
  const [listening, setListening] = useState(false)

  // Barcode + Label-OCR fallback state
  const [barcodeInput, setBarcodeInput] = useState('')
  const [barcodeBusy, setBarcodeBusy] = useState(false)
  const [barcodeNote, setBarcodeNote] = useState<string | null>(null)
  const [ocrFallbackOpen, setOcrFallbackOpen] = useState(false)
  const [ocrProductName, setOcrProductName] = useState('')
  const [ocrRawText, setOcrRawText] = useState(SAMPLE_OCR_TEXT)

  // Photo input state
  const photoInputRef = useRef<HTMLInputElement | null>(null)
  const [photoBusy, setPhotoBusy] = useState(false)

  // 1-Tap Review Modal state
  const [reviewState, setReviewState] = useState<{
    title: string
    subtitle?: string
    drafts: ReviewFoodDraft[]
    defaultSlot?: MealSlot
    nlpEtag?: string
  } | null>(null)

  const latestWeight = nutrition.weight_logs[nutrition.weight_logs.length - 1]
  const [weightInput, setWeightInput] = useState(
    latestWeight ? String(latestWeight.scale_weight_kg) : String(macroProfile.bodyweight_kg)
  )

  const todayLogs = useMemo(
    () => nutrition.food_logs.filter((l) => l.date === today),
    [nutrition.food_logs, today]
  )
  const dailyTotals = useMemo(() => sumDailyNutrients(todayLogs), [todayLogs])
  const exp = nutrition.expenditure

  // Neutral, non-shaming delta calculation (NEVER red on overshoot!)
  const kcalDiff = dailyTotals.kcal - exp.target_kcal
  const kcalPct = Math.min(100, Math.round((dailyTotals.kcal / Math.max(1, exp.target_kcal)) * 100))

  // Macro Calculator computation
  const calcResult = useMemo(() => calculateMacros(macroProfile), [macroProfile])
  const totalCalcKcal = Math.max(
    1,
    calcResult.proteinG * 4 + calcResult.fatG * 9 + calcResult.carbsG * 4
  )
  const calcPPct = Math.round(((calcResult.proteinG * 4) / totalCalcKcal) * 100)
  const calcCPct = Math.round(((calcResult.carbsG * 4) / totalCalcKcal) * 100)
  const calcFPct = Math.max(0, 100 - calcPPct - calcCPct)

  // --- Handlers ---
  const handleRunNlp = (overrideText?: string) => {
    const query = (overrideText ?? nlpText).trim()
    if (!query) return
    const res = parseNaturalFoodText(query, nutrition.food_cache, nutrition.nlp_cache)
    setReviewState({
      title: 'Freitext-Analyse',
      subtitle: res.cacheHit
        ? `Cache-Treffer (${res.etag})`
        : `${res.items.length} Zutaten erkannt`,
      drafts: res.items,
      nlpEtag: res.etag,
    })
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
      onNotify('Spracherkennung nicht verfügbar · Beispielsatz eingefügt')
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
      rec.lang = 'de-DE'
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
    const res = await lookupBarcodeOpenFoodFacts(code, nutrition.food_cache)
    setBarcodeBusy(false)
    setBarcodeNote(res.message)

    if (res.item) {
      setOcrFallbackOpen(false)
      setReviewState({
        title: res.item.name,
        subtitle: res.message,
        drafts: [
          {
            draft_id: `draft_bc_${Date.now().toString(36)}`,
            food_item: res.item,
            grams: res.item.default_grams,
            confidence: 100,
            input_mode: 'barcode',
          },
        ],
      })
    } else {
      setOcrFallbackOpen(true)
      setOcrProductName(`Unbekanntes Produkt (${code})`)
    }
  }

  const handleRunLabelOcr = (queueForOff: boolean) => {
    const parsed = parseNutritionLabelOcr(
      ocrProductName,
      ocrRawText,
      barcodeInput.trim() || undefined
    )
    if (queueForOff && barcodeInput.trim()) {
      onQueueOffContribution(
        createOffContributionJob(
          barcodeInput.trim(),
          parsed.draft.food_item.name,
          parsed.draft.food_item.nutrients_per_100g
        )
      )
    }
    setOcrFallbackOpen(false)
    setReviewState({
      title: 'Label-OCR Prüfung',
      subtitle: parsed.plausibility_message,
      drafts: [parsed.draft],
    })
  }

  const handlePhotoPreset = (preset: PhotoDemoPreset, label: string) => {
    setPhotoBusy(true)
    window.setTimeout(() => {
      const drafts = analyzeFoodPhoto(preset, nutrition.food_cache)
      setPhotoBusy(false)
      setReviewState({
        title: `Foto-Analyse · ${label}`,
        subtitle: 'Komponenten segmentiert — Gramm vor dem Speichern anpassbar.',
        drafts,
      })
    }, 350)
  }

  const handleConfirmReview = (drafts: ReviewFoodDraft[], mealSlot: MealSlot) => {
    const now = Date.now()
    const entries: FoodLogEntry[] = drafts.map((d, idx) => {
      const prep = d.prep_alternatives?.find((p) => p.id === d.selected_prep_id)
      return {
        id: `fl_${now.toString(36)}_${idx}`,
        date: today,
        timestamp: now + idx,
        meal_slot: mealSlot,
        food_item_id: d.food_item.id,
        name:
          prep && prep.extra_kcal > 0 ? `${d.food_item.name} (${prep.label})` : d.food_item.name,
        grams: d.grams,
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

  // Weight Trend SVG Chart
  const weightChart = useMemo(() => {
    const pts = nutrition.weight_logs.slice(-16)
    if (pts.length < 2) return null
    const W = 320
    const H = 96
    const padX = 10
    const padY = 12
    const allVals = pts.flatMap((p) => [p.scale_weight_kg, p.trend_weight_kg])
    const minV = Math.min(...allVals) - 0.4
    const maxV = Math.max(...allVals) + 0.4
    const range = Math.max(0.6, maxV - minV)
    const mapX = (i: number) => padX + (i / (pts.length - 1)) * (W - padX * 2)
    const mapY = (v: number) => padY + (1 - (v - minV) / range) * (H - padY * 2)

    const trendPath = pts
      .map(
        (p, i) =>
          `${i === 0 ? 'M' : 'L'}${mapX(i).toFixed(1)},${mapY(p.trend_weight_kg).toFixed(1)}`
      )
      .join(' ')

    return { pts, W, H, mapX, mapY, trendPath }
  }, [nutrition.weight_logs])

  return (
    <div className="pb-28">
      {/* iOS Safe-Area Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Food</h1>
            <p className="text-xs text-[#8E8E8E]">Ernährung, Mikros & Rechner</p>
          </div>
          <div className="text-right">
            <div className="text-[10px] text-[#8E8E8E]">TDEE</div>
            <div className="font-tech text-sm font-bold text-[#FFFFFF]">
              {exp.current_tdee_kcal.toLocaleString('de-DE')} kcal
            </div>
          </div>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* Non-Shaming Macro Dashboard (ZERO red colors on overshoot!) */}
        <section aria-label="Tages-Makros" className="n-card p-4 space-y-3.5">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <div className="text-xs text-[#8E8E8E]">Energie heute</div>
              <div className="flex items-baseline gap-2 mt-0.5">
                <span
                  id="food-today-kcal"
                  className="font-tech text-2xl font-bold text-[#FFFFFF]"
                >
                  {dailyTotals.kcal.toLocaleString('de-DE')}
                </span>
                <span className="font-tech text-xs text-[#7D7D7D]">
                  / {exp.target_kcal.toLocaleString('de-DE')} kcal
                </span>
              </div>
            </div>
            <div className="rounded-full bg-[#1C1C1C] border border-white/[0.12] px-3 py-1 font-tech text-xs text-[#CCCCCC]">
              {kcalDiff > 0
                ? `+${kcalDiff.toLocaleString('de-DE')} kcal`
                : `${Math.abs(kcalDiff).toLocaleString('de-DE')} offen`}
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
                { label: 'Fett', cur: dailyTotals.fat_g, tgt: exp.target_fat_g },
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
              <span>Fett-Minimum & Protein geschützt, Carbs angepasst</span>
            </div>
          )}
        </section>

        {/* Central 3-Mode Quick-Input Bar */}
        <section aria-label="Schnelle Erfassung" className="n-card p-3.5 space-y-3">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.12]">
            {(
              [
                { id: 'nlp', label: 'Text', icon: MessageSquareText },
                { id: 'barcode', label: 'Barcode', icon: ScanBarcode },
                { id: 'photo', label: 'Foto', icon: Camera },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                id={`food-mode-${id}`}
                type="button"
                onClick={() => setInputMode(id)}
                className={`touch-btn h-9 rounded-full text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  inputMode === id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {inputMode === 'nlp' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <input
                  id="food-nlp-input"
                  type="text"
                  value={nlpText}
                  onChange={(e) => setNlpText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRunNlp()
                  }}
                  placeholder="z. B. 250g Magerquark mit Banane…"
                  className="flex-1 h-11 px-4 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />
                <button
                  type="button"
                  onClick={handleVoiceCapture}
                  aria-label="Spracheingabe"
                  className={`touch-btn w-11 h-11 rounded-full border flex items-center justify-center shrink-0 ${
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
                  className="touch-btn h-11 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
                >
                  Hinzufügen
                </button>
              </div>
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
            </div>
          )}

          {inputMode === 'barcode' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5">
                <input
                  id="food-barcode-input"
                  type="text"
                  inputMode="numeric"
                  value={barcodeInput}
                  onChange={(e) => setBarcodeInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void handleBarcodeLookup()
                  }}
                  placeholder="EAN / UPC eingeben (z. B. 4008400404127)"
                  className="flex-1 h-11 px-4 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />
                <button
                  id="food-barcode-submit-btn"
                  type="button"
                  disabled={barcodeBusy || !barcodeInput.trim()}
                  onClick={() => void handleBarcodeLookup()}
                  className="touch-btn h-11 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
                >
                  {barcodeBusy ? '…' : 'Suchen'}
                </button>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { code: '4008400404127', label: 'Magerquark' },
                  { code: '4260123456789', label: 'Whey Isolate' },
                  { code: '4009999000001', label: 'Unbekannt → OCR' },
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

              {barcodeNote && <div className="text-xs text-[#9E9E9E]">{barcodeNote}</div>}

              {ocrFallbackOpen && (
                <div className="n-card-soft p-3 space-y-2.5 animate-pop">
                  <div className="text-xs font-bold text-[#FFFFFF]">
                    Nährwerttabelle erfassen (OCR-Fallback)
                  </div>
                  <input
                    type="text"
                    value={ocrProductName}
                    onChange={(e) => setOcrProductName(e.target.value)}
                    placeholder="Produktname"
                    className="w-full h-9 px-3 rounded-full bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF] focus:outline-none"
                  />
                  <textarea
                    rows={5}
                    value={ocrRawText}
                    onChange={(e) => setOcrRawText(e.target.value)}
                    className="w-full p-2.5 rounded-2xl bg-[#000000] border border-white/[0.14] font-tech text-[11px] text-[#CCCCCC] focus:outline-none resize-none"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleRunLabelOcr(false)}
                      className="touch-btn h-10 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold"
                    >
                      Prüfen
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRunLabelOcr(true)}
                      className="touch-btn h-10 rounded-full bg-[#1C1C1C] border border-white/[0.15] text-[#FFFFFF] text-xs font-semibold"
                    >
                      Prüfen + OFF-Queue
                    </button>
                  </div>
                </div>
              )}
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
                  {photoBusy ? 'Analysiere Komponenten…' : 'Mahlzeit fotografieren / hochladen'}
                </span>
              </button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={() => handlePhotoPreset('chicken_bowl', 'Kamera-Upload')}
                className="hidden"
              />
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'chicken_bowl', label: 'Hähnchen Bowl' },
                    { id: 'salmon_plate', label: 'Lachs & Spinat' },
                    { id: 'quark_bowl', label: 'Quark Bowl' },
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

        {/* 4 Sub-Tabs: Tagebuch | Mikros | TDEE & Trend | Rechner */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#111111] border border-white/[0.12]">
          {(
            [
              { id: 'diary', label: `Tagebuch` },
              { id: 'micros', label: 'Mikros' },
              { id: 'tdee', label: 'TDEE' },
              { id: 'calculator', label: 'Rechner' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              id={`food-subtab-${t.id}`}
              type="button"
              onClick={() => setSubSection(t.id)}
              className={`touch-btn h-9 rounded-full text-xs font-semibold ${
                subSection === t.id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Sub-View 1: Tagebuch */}
        {subSection === 'diary' && (
          <section className="space-y-2">
            {todayLogs.length === 0 ? (
              <div className="n-card p-6 text-center text-xs text-[#7D7D7D]">
                Heute noch keine Einträge — nutze oben Text, Barcode oder Foto.
              </div>
            ) : (
              todayLogs.map((entry) => (
                <div
                  key={entry.id}
                  className="n-card px-3.5 py-3 flex items-center justify-between gap-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] text-[#7D7D7D]">
                      <span>{entry.grams}g</span>
                      <span>·</span>
                      <span>{entry.computed_nutrients.data_source}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#FFFFFF] truncate mt-0.5">
                      {entry.name}
                    </div>
                    <div className="font-tech text-[11px] text-[#9E9E9E] mt-0.5">
                      {entry.computed_nutrients.kcal} kcal · P {entry.computed_nutrients.protein_g}g
                      · C {entry.computed_nutrients.carbs_g}g · F {entry.computed_nutrients.fat_g}g
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`${entry.name} löschen`}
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
                    Offline-Queue: {nutrition.off_write_queue.length} Produkt(e) bereit zum Sync
                  </span>
                </div>
              </div>
            )}
          </section>
        )}

        {/* Sub-View 2: Mikronährstoffe */}
        {subSection === 'micros' && (
          <section className="n-card p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#8E8E8E]">
                Mikronährstoffe & Ballaststoffe
              </span>
              <span className="text-[11px] text-[#6E6E6E]">USDA CC0</span>
            </div>

            <div className="space-y-3">
              {MICRONUTRIENT_TARGETS.map((m) => {
                const currentVal = dailyTotals[m.key]
                const pct = Math.min(100, Math.round((currentVal / m.target) * 100))
                return (
                  <div key={m.key} className="space-y-1">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="font-medium text-[#FFFFFF]">{m.label}</span>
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
          </section>
        )}

        {/* Sub-View 3: TDEE & Trend */}
        {subSection === 'tdee' && (
          <section className="space-y-3.5">
            <div className="n-card p-4 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#8E8E8E]">Gewichtstrend (EWMA)</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span className="font-tech text-2xl font-bold text-[#FFFFFF]">
                      {exp.trend_weight_kg.toLocaleString('de-DE', {
                        minimumFractionDigits: 1,
                        maximumFractionDigits: 2,
                      })}{' '}
                      kg
                    </span>
                    <span className="font-tech text-xs text-[#9E9E9E]">
                      ({exp.weekly_rate_kg > 0 ? '+' : ''}
                      {exp.weekly_rate_kg} kg/Wo)
                    </span>
                  </div>
                </div>
                <Scale className="w-4 h-4 text-[#8E8E8E]" />
              </div>

              {weightChart ? (
                <div className="space-y-1">
                  <svg
                    viewBox={`0 0 ${weightChart.W} ${weightChart.H}`}
                    className="w-full h-[96px] overflow-visible"
                  >
                    <path
                      d={weightChart.trendPath}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {weightChart.pts.map((p, i) => (
                      <circle
                        key={p.id}
                        cx={weightChart.mapX(i)}
                        cy={weightChart.mapY(p.scale_weight_kg)}
                        r="2.6"
                        fill="#666666"
                      />
                    ))}
                  </svg>
                  <div className="flex items-center justify-between text-[11px] text-[#7D7D7D]">
                    <span>● Tageswaage</span>
                    <span>— Trendgewicht</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#8E8E8E]">
                  Ab Tag 2 erscheint hier dein geglätteter Gewichtstrend.
                </p>
              )}

              <div className="flex items-center gap-2 pt-2 n-divider">
                <input
                  type="text"
                  inputMode="decimal"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  aria-label="Heutiges Gewicht in kg"
                  className="flex-1 h-10 px-4 rounded-full bg-[#000000] border border-white/[0.16] font-tech text-sm font-bold text-[#FFFFFF] focus:outline-none"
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
                  <span>Waage</span>
                </button>
              </div>
            </div>

            <div className="n-card p-4 space-y-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#8E8E8E]">Adaptiver Energieverbrauch</div>
                  <div className="font-tech text-2xl font-bold text-[#FFFFFF] mt-0.5">
                    {exp.current_tdee_kcal.toLocaleString('de-DE')} kcal/Tag
                  </div>
                  <div className="text-xs text-[#8E8E8E] mt-0.5">
                    {exp.is_adaptive_active
                      ? `Aktiv (${exp.data_days_count} Tage Daten)`
                      : `Kalibrierung (${exp.data_days_count}/14 Tage)`}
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
                  <div className="text-[10px] text-[#7D7D7D]">Alltag</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF] mt-0.5">
                    ×{exp.neat_factor}
                  </div>
                </div>
                <div className="n-card-soft p-2.5">
                  <div className="text-[10px] text-[#7D7D7D]">Training</div>
                  <div className="font-tech text-xs font-bold text-[#FFFFFF] mt-0.5">
                    +{exp.training_factor}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'cut', label: 'Diät', rate: -0.5, sub: '-0,5 %/Wo' },
                    { id: 'maintain', label: 'Erhalt', rate: 0, sub: '0 %/Wo' },
                    { id: 'bulk', label: 'Aufbau', rate: 0.25, sub: '+0,25 %/Wo' },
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
                    Check-in pausiert (Profil)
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
                  <span>Wochen-Check-in durchführen</span>
                </button>
              )}

              {exp.weekly_checkins.length > 0 && (
                <div className="pt-2.5 n-divider space-y-2">
                  <div className="text-xs text-[#7D7D7D]">Check-in Historie</div>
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

        {/* Sub-View 4: Integrierter Makro-Rechner / Ziele */}
        {subSection === 'calculator' && (
          <section className="space-y-4 animate-pop">
            <div className="n-card p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-xs text-[#8E8E8E]">Ziel-Kalorien / Tag</div>
                  <div className="flex items-baseline gap-2 mt-0.5">
                    <span
                      id="macro-final-kcal"
                      className="font-tech text-3xl font-bold text-[#FFFFFF]"
                    >
                      {calcResult.finalCalories.toLocaleString('de-DE')}
                    </span>
                    <span className="text-xs text-[#8E8E8E]">kcal</span>
                  </div>
                  <div className="text-xs text-[#7D7D7D] mt-0.5">
                    TDEE {calcResult.tdee.toLocaleString('de-DE')} · BMR{' '}
                    {calcResult.bmr.toLocaleString('de-DE')}
                  </div>
                </div>
                <div className="w-10 h-10 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]">
                  <Flame className="w-5 h-5" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="n-card-soft p-3 text-center">
                  <div className="text-[11px] text-[#8E8E8E]">Protein</div>
                  <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
                    {calcResult.proteinG}g
                  </div>
                  <div className="text-[10px] text-[#7D7D7D]">{calcPPct} %</div>
                </div>
                <div className="n-card-soft p-3 text-center">
                  <div className="text-[11px] text-[#8E8E8E]">Carbs</div>
                  <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
                    {calcResult.carbsG}g
                  </div>
                  <div className="text-[10px] text-[#7D7D7D]">{calcCPct} %</div>
                </div>
                <div className="n-card-soft p-3 text-center">
                  <div className="text-[11px] text-[#8E8E8E]">Fett</div>
                  <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
                    {calcResult.fatG}g
                  </div>
                  <div className="text-[10px] text-[#7D7D7D]">{calcFPct} %</div>
                </div>
              </div>

              <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-white/[0.08]">
                <div className="bg-[#FFFFFF]" style={{ width: `${calcPPct}%` }} />
                <div className="bg-[#8E8E8E]" style={{ width: `${calcCPct}%` }} />
                <div className="bg-[#4D4D4D]" style={{ width: `${calcFPct}%` }} />
              </div>

              <button
                type="button"
                onClick={() =>
                  onApplyCalculatedTargets(
                    calcResult.finalCalories,
                    calcResult.proteinG,
                    calcResult.carbsG,
                    calcResult.fatG
                  )
                }
                className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold"
              >
                Als Tagesziel übernehmen
              </button>

              {/* 10% Plateau Adjustment Switch */}
              <div className="pt-3 n-divider space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Zap className="w-4 h-4 text-[#FFFFFF]" />
                    <div>
                      <div className="text-sm font-bold text-[#FFFFFF]">
                        10-%-Plateau-Anpassung
                      </div>
                      <div className="text-xs text-[#8E8E8E]">5 % Kalorien · 5 % Aktivität</div>
                    </div>
                  </div>
                  <button
                    id="macro-plateau-toggle"
                    type="button"
                    role="switch"
                    aria-checked={macroProfile.plateau_active}
                    onClick={() =>
                      onChangeMacroProfile({ plateau_active: !macroProfile.plateau_active })
                    }
                    className={`w-12 h-7 rounded-full p-1 transition-colors border shrink-0 ${
                      macroProfile.plateau_active
                        ? 'bg-[#FFFFFF] border-[#FFFFFF]'
                        : 'bg-[#1C1C1C] border-white/[0.16]'
                    }`}
                  >
                    <span
                      className={`block w-[18px] h-[18px] rounded-full transition-transform ${
                        macroProfile.plateau_active
                          ? 'translate-x-5 bg-[#000000]'
                          : 'translate-x-0 bg-[#FFFFFF]'
                      }`}
                    />
                  </button>
                </div>

                {calcResult.plateauSummary && (
                  <div className="rounded-2xl bg-[#181818] border border-white/[0.14] p-3 flex items-start gap-2 text-xs text-[#CCCCCC] animate-pop">
                    <Activity className="w-4 h-4 text-[#FFFFFF] mt-0.5 shrink-0" />
                    <span>{calcResult.plateauSummary}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="n-card p-4 space-y-4">
              <div className="text-xs font-semibold text-[#8E8E8E]">Parameter</div>

              <div className="grid grid-cols-3 gap-2">
                {MACRO_GOALS.map((g) => {
                  const active = macroProfile.goal === g.id
                  return (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => onChangeMacroProfile({ goal: g.id })}
                      className={`touch-btn py-2.5 rounded-2xl border text-center ${
                        active
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                          : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                      }`}
                    >
                      <div className="text-xs font-bold">{g.label}</div>
                      <div className="text-[10px] opacity-75">{g.sub}</div>
                    </button>
                  )
                })}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <span className="text-xs text-[#8E8E8E]">Gewicht (kg)</span>
                  <div className="flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.14] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeMacroProfile({
                          bodyweight_kg: Math.max(
                            40,
                            Math.round((macroProfile.bodyweight_kg - 0.5) * 10) / 10
                          ),
                        })
                      }
                      className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="flex-1 text-center font-tech text-sm font-bold text-[#FFFFFF]">
                      {macroProfile.bodyweight_kg}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeMacroProfile({
                          bodyweight_kg: Math.min(
                            200,
                            Math.round((macroProfile.bodyweight_kg + 0.5) * 10) / 10
                          ),
                        })
                      }
                      className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="space-y-1">
                  <span className="text-xs text-[#8E8E8E]">Größe (cm)</span>
                  <div className="flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.14] p-1">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeMacroProfile({
                          height_cm: Math.max(140, macroProfile.height_cm - 1),
                        })
                      }
                      className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="flex-1 text-center font-tech text-sm font-bold text-[#FFFFFF]">
                      {macroProfile.height_cm}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeMacroProfile({
                          height_cm: Math.min(220, macroProfile.height_cm + 1),
                        })
                      }
                      className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-[#8E8E8E]">Aktivitätsniveau</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {ACTIVITIES.map((a) => {
                    const active = Math.abs(macroProfile.activity_factor - a.value) < 0.05
                    return (
                      <button
                        key={a.value}
                        type="button"
                        onClick={() => onChangeMacroProfile({ activity_factor: a.value })}
                        className={`touch-btn px-2 py-2 rounded-2xl border text-[11px] font-semibold text-center ${
                          active
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                        }`}
                      >
                        {a.label}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2 n-divider">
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
                      onChangeMacroProfile({ protein_per_kg: Number(e.target.value) })
                    }
                    className="w-full accent-[#FFFFFF]"
                  />
                </label>
                <label className="space-y-1 block">
                  <div className="flex justify-between text-xs">
                    <span className="text-[#8E8E8E]">Fett</span>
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
                    onChange={(e) => onChangeMacroProfile({ fat_per_kg: Number(e.target.value) })}
                    className="w-full accent-[#9E9E9E]"
                  />
                </label>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* 1-Tap Review Modal */}
      {reviewState && (
        <FoodReviewModal
          title={reviewState.title}
          subtitle={reviewState.subtitle}
          initialDrafts={reviewState.drafts}
          defaultMealSlot={reviewState.defaultSlot}
          onConfirm={handleConfirmReview}
          onClose={() => setReviewState(null)}
        />
      )}
    </div>
  )
}
