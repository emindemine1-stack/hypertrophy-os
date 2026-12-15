import {
  AlertTriangle,
  ArrowUp,
  Camera,
  Check,
  ExternalLink,
  KeyRound,
  Mic,
  MicOff,
  RotateCcw,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodItem, FoodLogEntry, MealSlot } from '../types/nutrition'
import {
  askAiFoodAssistant,
  compressImageForAi,
  formatAiItemMicroHighlights,
  scaleAiItemMacros,
  type AiChatAttachment,
  type AiChatTurn,
  type AiFoodItem,
} from '../utils/aiFoodAssistant'
import {
  getGeminiApiKey,
  lookupBarcode,
  saveCustomNamedFood,
  setGeminiApiKey,
} from '../utils/foodWaterfall'
import { scaleNutrients } from '../utils/nutritionEngine'
import {
  playDeleteOrError,
  playSetComplete,
  playUiTick,
} from '../utils/soundEngine'
import { useSpeechStt } from '../utils/speechStt'
import { useVisualViewport } from '../utils/useVisualViewport'
import { detectWaterItemMl, formatLiters } from '../utils/waterStore'

const CameraBarcodeScannerModal = lazy(() =>
  import('./CameraBarcodeScannerModal').then((m) => ({
    default: m.CameraBarcodeScannerModal,
  }))
)

interface AiFoodAssistantModalProps {
  dateIso: string
  catalog?: FoodItem[]
  onLogItems: (entries: FoodLogEntry[], cachedItems: FoodItem[], waterMl?: number) => void
  onClose: () => void
}

interface UiChatMessage {
  id: string
  role: 'user' | 'model'
  text: string
  imagePreviewUrl?: string
  isError?: boolean
}

interface EditableAiItem extends AiFoodItem {
  uiId: string
  selected: boolean
  gramsText: string
}

function getDefaultMealSlot(): MealSlot {
  const hour = new Date().getHours()
  if (hour < 11) return 'fruehstueck'
  if (hour < 15) return 'mittag'
  if (hour < 21) return 'abend'
  return 'snack'
}

function parseGramsInput(raw: string): number {
  const n = Number(raw.replace(',', '.').trim())
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function AiFoodAssistantModal({
  dateIso,
  catalog = [],
  onLogItems,
  onClose,
}: AiFoodAssistantModalProps) {
  const { lang, tr } = useLanguage()
  const vp = useVisualViewport()

  // Personal Gemini API key (shared with PersonalTabView & BarcodeQuickEntryModal)
  const [savedKey, setSavedKey] = useState<string>(() => getGeminiApiKey())
  const [keyDraft, setKeyDraft] = useState<string>('')
  const [showKeySetup, setShowKeySetup] = useState<boolean>(() => !getGeminiApiKey())

  // Conversational state
  const [messages, setMessages] = useState<UiChatMessage[]>([])
  const [apiHistory, setApiHistory] = useState<AiChatTurn[]>([])
  const [items, setItems] = useState<EditableAiItem[]>([])
  const [mealSlot, setMealSlot] = useState<MealSlot>(() => getDefaultMealSlot())

  // Composer state
  const [inputText, setInputText] = useState('')
  const stt = useSpeechStt(savedKey, setInputText)
  const [attachment, setAttachment] = useState<AiChatAttachment | null>(null)
  const [busy, setBusy] = useState(false)
  const [compressing, setCompressing] = useState(false)
  const [usedPhotoInSession, setUsedPhotoInSession] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [barcodeBusy, setBarcodeBusy] = useState(false)

  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const scrollEndRef = useRef<HTMLDivElement | null>(null)
  const textInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, items.length, busy, barcodeBusy])

  const handleBarcodeDetected = async (rawCode: string) => {
    const code = rawCode.trim()
    setCameraOpen(false)
    if (!code) return
    setShowKeySetup(false)
    playUiTick()

    setMessages((prev) => [
      ...prev,
      { id: `u_bc_${Date.now()}`, role: 'user', text: `Barcode: ${code}` },
    ])
    setBarcodeBusy(true)

    try {
      const res = await lookupBarcode(code, catalog)
      if (res.found && res.item) {
        const food = res.item
        const n = food.nutrients_per_100g
        const grams = Math.max(1, Math.round(food.default_grams || 100))
        const newItem: EditableAiItem = {
          uiId: `bc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          selected: true,
          gramsText: String(grams),
          name: food.name,
          brand: food.brand,
          grams,
          serving: food.serving_grams,
          isSupplement: food.is_supplement,
          confidence: 'verified',
          per100g: {
            kcal: n.kcal,
            p: n.protein_g,
            c: n.carbs_g,
            f: n.fat_g,
          },
          microsPer100g: {
            fiber_g: n.fiber_g || undefined,
            sodium_mg: n.sodium_mg || undefined,
            potassium_mg: n.potassium_mg || undefined,
            magnesium_mg: n.magnesium_mg || undefined,
            iron_mg: n.iron_mg || undefined,
            zinc_mg: n.zinc_mg || undefined,
            vitamin_d_ug: n.vitamin_d_ug || undefined,
            vitamin_b12_ug: n.vitamin_b12_ug || undefined,
            vitamin_c_mg: n.vitamin_c_mg || undefined,
            caffeine_mg: n.caffeine_mg || undefined,
          },
          extendedMicrosPer100g: n.extended_micros,
        }

        setItems((prev) => [...prev, newItem])
        setMessages((prev) => [
          ...prev,
          {
            id: `m_bc_${Date.now()}`,
            role: 'model',
            text: tr(
              `„${food.name}“ erkannt (${grams}g). Passe die Gramm an, scanne noch etwas oder tippe auf „Auswahl loggen“.`,
              `"${food.name}" detected (${grams}g). Adjust grams, scan more, or tap "Log Selected".`
            ),
          },
        ])
        setApiHistory((prev) => [
          ...prev,
          { role: 'user', text: `Scanned barcode ${code}` },
          { role: 'model', text: `Added ${food.name} (${grams}g)` },
        ])
        playSetComplete()
      } else {
        playDeleteOrError()
        setMessages((prev) => [
          ...prev,
          {
            id: `m_bc_miss_${Date.now()}`,
            role: 'model',
            text: tr(
              `Barcode ${code} wurde nicht in der Datenbank gefunden. Fotografiere einfach die Nährwerttabelle über das Kamera-Icon unten — die KI liest sie direkt aus!`,
              `Barcode ${code} was not found in the database. Just snap a photo of the nutrition label with the camera icon below — AI will read it automatically!`
            ),
          },
        ])
      }
    } catch {
      playDeleteOrError()
      setMessages((prev) => [
        ...prev,
        {
          id: `m_bc_err_${Date.now()}`,
          role: 'model',
          isError: true,
          text: tr(
            'Barcode-Abfrage fehlgeschlagen. Fotografiere stattdessen kurz das Nährwert-Label.',
            'Barcode lookup failed. Snap a quick photo of the nutrition label instead.'
          ),
        },
      ])
    } finally {
      setBarcodeBusy(false)
    }
  }

  const quickExamples = useMemo(
    () =>
      lang === 'de'
        ? [
            '40g ESN Designer Whey + 5g Creatin',
            '250g Magerquark + 1 Banane',
            '3 More Omega-3 Kapseln + 1 Proteinriegel',
          ]
        : lang === 'ru'
          ? [
              '40г сывороточного протеина + 5г креатина',
              '250г обезжиренного творога + 1 банан',
              '3 капсулы Омега-3 + 1 протеиновый батончик',
            ]
          : lang === 'tr'
            ? [
                '40g whey protein + 5g kreatin',
                '250g yağsız yoğurt + 1 muz',
                '3 kapsül Omega-3 + 1 protein bar',
              ]
            : [
                '40g ESN Designer Whey + 5g Creatine',
                '250g low-fat quark + 1 banana',
                '3 More Omega-3 capsules + 1 protein bar',
              ],
    [lang]
  )

  const mealSlots: Array<{ id: MealSlot; label: string }> = useMemo(
    () => [
      { id: 'fruehstueck', label: tr('Frühstück', 'Breakfast') },
      { id: 'mittag', label: tr('Mittag', 'Lunch') },
      { id: 'abend', label: tr('Abend', 'Dinner') },
      { id: 'snack', label: 'Snack' },
      { id: 'intra_workout', label: 'Intra' },
    ],
    [tr]
  )

  const selectedSummary = useMemo(() => {
    let count = 0
    let kcal = 0
    let p = 0
    let waterMl = 0
    for (const it of items) {
      if (!it.selected) continue
      const g = parseGramsInput(it.gramsText)
      const wMl = detectWaterItemMl({ name: it.name, grams: g, per100g: it.per100g })
      count++
      if (wMl > 0) {
        waterMl += wMl
      } else {
        const scaled = scaleAiItemMacros(it.per100g, g)
        kcal += scaled.kcal
        p += scaled.p
      }
    }
    return {
      count,
      kcal: Math.round(kcal),
      p: Math.round(p * 10) / 10,
      waterMl,
    }
  }, [items])

  const handleSaveApiKey = () => {
    const trimmed = keyDraft.trim()
    if (!trimmed) {
      playDeleteOrError()
      return
    }
    setGeminiApiKey(trimmed)
    setSavedKey(trimmed)
    setKeyDraft('')
    setShowKeySetup(false)
    playSetComplete()
  }

  const handlePickPhoto = async (file: File) => {
    setCompressing(true)
    try {
      const compressed = await compressImageForAi(file)
      setAttachment(compressed)
      playUiTick()
    } catch {
      playDeleteOrError()
    } finally {
      setCompressing(false)
    }
  }

  const handleResetChat = () => {
    stt.stop()
    playUiTick()
    setMessages([])
    setApiHistory([])
    setItems([])
    setAttachment(null)
    setInputText('')
    setUsedPhotoInSession(false)
  }

  const handleSend = async (overrideText?: string) => {
    stt.stop()
    const text = (overrideText ?? inputText).trim()
    const currentAttachment = attachment
    if ((!text && !currentAttachment) || busy) return
    if (!savedKey) {
      setShowKeySetup(true)
      return
    }

    playUiTick()
    if (currentAttachment) setUsedPhotoInSession(true)

    const userMsgId = `u_${Date.now().toString(36)}`
    const displayUserText =
      text ||
      tr('Foto analysieren (Nährwerte / Mahlzeit)', 'Analyze photo (nutrition label / meal)')

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        text: displayUserText,
        imagePreviewUrl: currentAttachment?.previewUrl,
      },
    ])
    setInputText('')
    setAttachment(null)
    setBusy(true)

    // Build current editable items snapshot for follow-up context
    const currentItemsSnapshot: AiFoodItem[] = items.map((it) => ({
      name: it.name,
      brand: it.brand,
      grams: Math.max(0.1, parseGramsInput(it.gramsText) || it.grams),
      serving: it.serving,
      per100g: it.per100g,
      ...(it.microsPer100g ? { microsPer100g: it.microsPer100g } : {}),
      ...(it.extendedMicrosPer100g ? { extendedMicrosPer100g: it.extendedMicrosPer100g } : {}),
      ...(it.isSupplement ? { isSupplement: true } : {}),
      confidence: it.confidence,
    }))

    try {
      const response = await askAiFoodAssistant({
        apiKey: savedKey,
        lang,
        userMessage: text,
        image: currentAttachment
          ? { base64: currentAttachment.base64, mimeType: currentAttachment.mimeType }
          : undefined,
        history: apiHistory,
        currentItems: currentItemsSnapshot,
      })

      const nextHistory: AiChatTurn[] = [
        ...apiHistory,
        {
          role: 'user',
          text: displayUserText,
          image: currentAttachment
            ? { base64: currentAttachment.base64, mimeType: currentAttachment.mimeType }
            : undefined,
        },
        {
          role: 'model',
          text: JSON.stringify(response),
        },
      ]
      setApiHistory(nextHistory)

      const replyId = `m_${Date.now().toString(36)}`
      setMessages((prev) => [
        ...prev,
        {
          id: replyId,
          role: 'model',
          text: response.reply,
        },
      ])

      const now = Date.now().toString(36)
      setItems(
        response.items.map((it, idx) => ({
          ...it,
          uiId: `ai_it_${now}_${idx}`,
          selected: true,
          gramsText: String(it.grams),
        }))
      )
      playUiTick()
    } catch (err) {
      playDeleteOrError()
      const errMsg = err instanceof Error ? err.message : String(err)
      const isAuthErr = /401|403|API_KEY|API key|invalid/i.test(errMsg)
      const isQuotaErr = /429|quota|rate/i.test(errMsg)
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now().toString(36)}`,
          role: 'model',
          isError: true,
          text: isAuthErr
            ? tr(
                'Gemini API-Key ungültig oder abgelehnt. Tippe oben auf das Schlüssel-Symbol, um ihn zu prüfen.',
                'Gemini API key invalid or rejected. Tap the key icon above to check it.'
              )
            : isQuotaErr
              ? tr(
                  'Gemini Free-Tier-Kontingent erschöpft oder Limit 0 (häufig bei neuen EU/DE-Projekten). Prüfe aistudio.google.com/rate-limit oder aktiviere dort Pay-as-you-go (kostet ca. 0,0003 € pro Anfrage).',
                  'Gemini free-tier quota exceeded or limit 0 (common on new EU/DE projects). Check aistudio.google.com/rate-limit or enable Pay-as-you-go (~€0.0003/request).'
                )
              : tr(
                  `Anfrage fehlgeschlagen (${errMsg.slice(0, 120)}). Bitte kurz erneut versuchen.`,
                  `Request failed (${errMsg.slice(0, 120)}). Please try again.`
                ),
        },
      ])
    } finally {
      setBusy(false)
    }
  }

  const handleToggleItem = (uiId: string) => {
    playUiTick()
    setItems((prev) =>
      prev.map((it) => (it.uiId === uiId ? { ...it, selected: !it.selected } : it))
    )
  }

  const handleGramsChange = (uiId: string, nextText: string) => {
    setItems((prev) =>
      prev.map((it) => (it.uiId === uiId ? { ...it, gramsText: nextText } : it))
    )
  }

  const handleRemoveItem = (uiId: string) => {
    playDeleteOrError()
    setItems((prev) => prev.filter((it) => it.uiId !== uiId))
  }

  const handleLogSelected = () => {
    stt.stop()
    const selectedItems = items.filter((it) => it.selected && parseGramsInput(it.gramsText) > 0)
    if (selectedItems.length === 0) {
      playDeleteOrError()
      return
    }

    const now = Date.now()
    const cachedItems: FoodItem[] = []
    const entries: FoodLogEntry[] = []
    let totalWaterMl = 0

    selectedItems.forEach((it, idx) => {
      const grams = Math.round(parseGramsInput(it.gramsText) * 10) / 10
      const wMl = detectWaterItemMl({ name: it.name, grams, per100g: it.per100g })
      if (wMl > 0) {
        totalWaterMl += wMl
        return
      }
      const savedFood = saveCustomNamedFood({
        name: it.name,
        brand: it.brand,
        per100g: it.per100g,
        microsPer100g: it.microsPer100g,
        extendedMicrosPer100g: it.extendedMicrosPer100g,
        isSupplement: it.isSupplement,
        defaultGrams: grams,
        serving: it.serving,
        sourceLabel: it.confidence === 'verified' ? 'AI Verified (0 ms)' : 'AI Local (0 ms)',
      })
      cachedItems.push(savedFood)

      entries.push({
        id: `fl_ai_${now.toString(36)}_${idx}`,
        date: dateIso,
        timestamp: now + idx,
        meal_slot: mealSlot,
        food_item_id: savedFood.id,
        name: savedFood.brand ? `${savedFood.name} · ${savedFood.brand}` : savedFood.name,
        grams,
        display_amount: `${grams} g`,
        input_mode: usedPhotoInSession ? 'photo' : 'nlp',
        computed_nutrients: scaleNutrients(savedFood.nutrients_per_100g, grams),
      })
    })

    playSetComplete()
    onLogItems(entries, cachedItems, totalWaterMl)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('KI-Assistent', 'AI Food Assistant')}
      style={{
        top: vp.offsetTop,
        height: vp.height,
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.5rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.5rem)',
      }}
      className="fixed inset-x-0 z-50 flex items-end sm:items-center justify-center bg-black/90 backdrop-blur-sm px-2.5 sm:px-4 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md h-full max-h-[92vh] n-card flex flex-col overflow-hidden animate-sheet"
        style={{
          backgroundImage:
            'radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/[0.09] bg-[#0B0B0B]/95 shrink-0">
          <div className="min-w-0">
            <div className="font-tech text-[10px] tracking-[0.16em] uppercase text-[#8E8E8E] flex items-center gap-1.5">
              <span
                className={`inline-block w-1.5 h-1.5 rounded-full bg-[#D71921] ${
                  busy ? 'n-pulse' : ''
                }`}
              />
              <span>GEMINI FLASH · LIVE SEARCH</span>
            </div>
            <h2 className="text-base font-extrabold tracking-tight text-[#FFFFFF] mt-0.5 flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#D71921] shrink-0" />
              <span className="truncate">{tr('KI-Assistent', 'AI Food Assistant')}</span>
            </h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {savedKey && (
              <button
                type="button"
                aria-label={tr('API-Key ändern', 'Change API key')}
                onClick={() => {
                  playUiTick()
                  setShowKeySetup((v) => !v)
                }}
                className={`touch-btn w-8 h-8 rounded-full border flex items-center justify-center ${
                  showKeySetup
                    ? 'bg-[#D71921]/20 border-[#D71921] text-[#FFFFFF]'
                    : 'bg-[#161616] border-white/[0.12] text-[#9E9E9E] hover:text-[#FFFFFF]'
                }`}
              >
                <KeyRound className="w-3.5 h-3.5" />
              </button>
            )}
            {messages.length > 0 && !showKeySetup && (
              <button
                type="button"
                aria-label={tr('Chat zurücksetzen', 'Reset chat')}
                onClick={() => {
                  stt.stop()
                  handleResetChat()
                }}
                className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#9E9E9E] hover:text-[#FFFFFF]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              aria-label={tr('Schließen', 'Close')}
              onClick={() => {
                stt.stop()
                playUiTick()
                onClose()
              }}
              className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Inline Gemini API Key Setup Card */}
        {showKeySetup ? (
          <div className="flex-1 overflow-y-auto p-4 flex flex-col justify-center">
            <div className="n-card-soft p-4 space-y-3.5 border border-white/[0.12] bg-[#111111]/95">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#D71921]/15 border border-[#D71921]/40 flex items-center justify-center shrink-0">
                  <KeyRound className="w-4 h-4 text-[#D71921]" />
                </div>
                <div>
                  <div className="font-tech text-[10px] tracking-[0.14em] text-[#D71921] uppercase">
                    {tr('EINMALIGES SETUP', 'ONE-TIME SETUP')}
                  </div>
                  <h3 className="text-sm font-bold text-[#FFFFFF]">
                    {tr('Persönlicher Gemini API-Key', 'Personal Gemini API Key')}
                  </h3>
                </div>
              </div>

              <p className="text-xs text-[#A3A3A3] leading-relaxed">
                {tr(
                  'Der KI-Assistent nutzt deinen eigenen kostenlosen Gemini-Key direkt vom Gerät (inkl. Google-Suche für ESN, More Nutrition, dm, REWE & Foto-Scan). Der Key wird lokal gespeichert und mit Profil & Barcode-OCR geteilt.',
                  'The AI Assistant uses your own free Gemini key directly from your device (with live Google Search for brands & label photos). Saved locally and shared with Profile & Label OCR.'
                )}
              </p>

              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="touch-btn w-full h-9 px-3 rounded-full bg-[#000000] border border-white/[0.16] hover:border-white/[0.32] font-tech text-[11px] font-bold text-[#FFFFFF] flex items-center justify-center gap-1.5"
              >
                <span>{tr('Kostenlosen Key in Google AI Studio holen', 'Get free key in Google AI Studio')}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#D71921]" />
              </a>

              <div className="space-y-2 pt-1">
                <input
                  id="ai-assistant-api-key-input"
                  type="password"
                  autoComplete="off"
                  value={keyDraft}
                  onChange={(e) => setKeyDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveApiKey()
                  }}
                  placeholder={
                    savedKey
                      ? tr('Neuen API-Key eingeben (aktueller ist aktiv)…', 'Enter new API key (current is active)…')
                      : 'AIzaSy…'
                  }
                  className="w-full h-11 px-3.5 rounded-2xl bg-[#000000] border border-white/[0.16] font-tech text-xs text-[#FFFFFF] placeholder:text-[#5E5E5E] focus:outline-none focus:border-[#FFFFFF]"
                />
                <div className="flex items-center gap-2">
                  {savedKey && (
                    <button
                      type="button"
                      onClick={() => {
                        playUiTick()
                        setShowKeySetup(false)
                      }}
                      className="touch-btn h-10 px-4 rounded-full bg-[#1B1B1B] border border-white/[0.12] text-xs font-semibold text-[#CCCCCC]"
                    >
                      {tr('Zurück', 'Back')}
                    </button>
                  )}
                  <button
                    id="ai-assistant-save-key-btn"
                    type="button"
                    disabled={!keyDraft.trim()}
                    onClick={handleSaveApiKey}
                    className="touch-btn flex-1 h-10 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold uppercase tracking-wider"
                  >
                    {tr('Key speichern & starten', 'Save Key & Start')}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    playUiTick()
                    setCameraOpen(true)
                  }}
                  className="touch-btn w-full h-10 rounded-full bg-[#161616] border border-white/[0.16] hover:border-white/[0.3] font-tech text-xs font-bold text-[#FFFFFF] flex items-center justify-center gap-1.5"
                >
                  <ScanBarcode className="w-4 h-4 text-[#D71921]" />
                  <span>{tr('Barcode scannen (ohne Key)', 'Scan Barcode (no key needed)')}</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Scrollable Chat Thread + Interactive Food Preview Cards */}
            <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3">
              {messages.length === 0 ? (
                <div className="py-4 space-y-4">
                  <div className="space-y-1.5 px-1">
                    <div className="font-tech text-[10px] tracking-[0.14em] uppercase text-[#8E8E8E]">
                      {tr('TEXT · FOTO · BARCODE', 'TEXT · PHOTO · BARCODE')}
                    </div>
                    <p className="text-sm font-semibold text-[#FFFFFF] leading-snug">
                      {tr(
                        'Beschreib deine Mahlzeit, scanne einen Barcode oder fotografier ein Nährwert-Label.',
                        'Describe your meal, scan a barcode, or snap a nutrition label.'
                      )}
                    </p>
                    <p className="text-xs text-[#8E8E8E]">
                      {tr(
                        'Danach kannst du einfach nachjustieren, z. B. „mach 50g Whey draus und streich die Banane“.',
                        'Follow up anytime, e.g. "make it 50g whey and drop the banana".'
                      )}
                    </p>
                  </div>

                  {/* Quick Example Chips */}
                  <div className="space-y-1.5">
                    <div className="font-tech text-[10px] tracking-[0.12em] uppercase text-[#6E6E6E] px-1">
                      {tr('SCHNELLSTART', 'QUICK START')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          setCameraOpen(true)
                        }}
                        className="touch-btn px-3 py-2 rounded-2xl bg-[#FFFFFF] text-[#000000] text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <ScanBarcode className="w-3.5 h-3.5" />
                        <span>{tr('Barcode scannen', 'Scan barcode')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          fileInputRef.current?.click()
                        }}
                        className="touch-btn px-3 py-2 rounded-2xl bg-[#141414] border border-[#D71921]/45 hover:border-[#D71921] text-xs font-semibold text-[#FFFFFF] inline-flex items-center gap-1.5"
                      >
                        <Camera className="w-3.5 h-3.5 text-[#D71921]" />
                        <span>{tr('Foto von Label / Mahlzeit', 'Photo of label / meal')}</span>
                      </button>
                      {quickExamples.map((example) => (
                        <button
                          key={example}
                          type="button"
                          onClick={() => void handleSend(example)}
                          className="touch-btn text-left px-3 py-2 rounded-2xl bg-[#141414] border border-white/[0.12] hover:border-white/[0.28] text-xs text-[#E5E5E5]"
                        >
                          {example}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[88%] rounded-2xl px-3 py-2 text-xs leading-relaxed space-y-2 ${
                          msg.role === 'user'
                            ? 'bg-[#FFFFFF] text-[#000000] font-medium rounded-br-sm'
                            : msg.isError
                              ? 'bg-[#1A090A] border border-[#D71921]/55 text-[#FFCDD0] rounded-bl-sm'
                              : 'bg-[#151515] border border-white/[0.11] text-[#E5E5E5] rounded-bl-sm'
                        }`}
                      >
                        {msg.imagePreviewUrl && (
                          <img
                            src={msg.imagePreviewUrl}
                            alt={tr('Angehängtes Foto', 'Attached photo')}
                            className="w-36 h-28 object-cover rounded-xl border border-black/15"
                          />
                        )}
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Busy Thinking Indicator */}
              {busy && (
                <div className="flex justify-start">
                  <div className="px-3.5 py-2.5 rounded-2xl rounded-bl-sm bg-[#151515] border border-white/[0.11] inline-flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D71921] n-pulse" />
                    <span className="font-tech text-[11px] text-[#B5B5B5]">
                      {tr('Prüfe Nährwerte & Marken…', 'Checking nutrition & brands…')}
                    </span>
                  </div>
                </div>
              )}

              {/* Interactive Food Preview Cards */}
              {items.length > 0 && (
                <div className="pt-1 space-y-2 animate-pop">
                  <div className="flex items-center justify-between gap-2 px-1">
                    <span className="font-tech text-[10px] tracking-[0.14em] uppercase text-[#8E8E8E]">
                      {tr('ERKANNTE EINTRÄGE', 'DETECTED ITEMS')} ({items.length})
                    </span>
                    <span className="font-tech text-[10px] text-[#6E6E6E]">
                      {tr('Wird lokal gecacht (0 ms)', 'Auto-cached offline (0 ms)')}
                    </span>
                  </div>

                  {/* Meal Slot Selector */}
                  <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
                    {mealSlots.map((slot) => (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => {
                          if (mealSlot !== slot.id) playUiTick()
                          setMealSlot(slot.id)
                        }}
                        className={`touch-btn h-7 px-2.5 rounded-full font-tech text-[10px] font-bold whitespace-nowrap shrink-0 border ${
                          mealSlot === slot.id
                            ? 'bg-[#FFFFFF] text-[#000000] border-[#FFFFFF]'
                            : 'bg-[#121212] text-[#8E8E8E] border-white/[0.12]'
                        }`}
                      >
                        {slot.label}
                      </button>
                    ))}
                  </div>

                  {/* Item Cards */}
                  <div className="space-y-2">
                    {items.map((item) => {
                      const g = parseGramsInput(item.gramsText)
                      const scaled = scaleAiItemMacros(item.per100g, g)
                      const isVerified = item.confidence === 'verified'

                      return (
                        <div
                          key={item.uiId}
                          className={`rounded-2xl p-3 border transition-colors ${
                            item.selected
                              ? 'bg-[#131313] border-white/[0.16]'
                              : 'bg-[#0C0C0C] border-white/[0.06] opacity-55'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            {/* Checkbox */}
                            <button
                              type="button"
                              aria-label={
                                item.selected
                                  ? tr('Abwählen', 'Deselect')
                                  : tr('Auswählen', 'Select')
                              }
                              onClick={() => handleToggleItem(item.uiId)}
                              className={`touch-btn mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                                item.selected
                                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                                  : 'bg-[#000000] border-white/[0.24] text-transparent'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5" strokeWidth={3} />
                            </button>

                            {/* Name, Brand, Confidence Badge */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-[#FFFFFF] leading-tight break-words">
                                  {item.name}
                                </span>
                                {isVerified ? (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.16] font-tech text-[9px] uppercase text-[#D4D4D4] shrink-0">
                                    <ShieldCheck className="w-2.5 h-2.5 text-[#FFFFFF]" />
                                    verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#D71921]/15 border border-[#D71921]/50 font-tech text-[9px] uppercase text-[#FF6B71] shrink-0">
                                    <AlertTriangle className="w-2.5 h-2.5 text-[#D71921]" />
                                    est.
                                  </span>
                                )}
                              </div>
                              {item.brand && (
                                <div className="font-tech text-[10px] text-[#8E8E8E] mt-0.5 truncate">
                                  {item.brand}
                                </div>
                              )}
                            </div>

                            {/* Remove button */}
                            <button
                              type="button"
                              aria-label={tr('Entfernen', 'Remove')}
                              onClick={() => handleRemoveItem(item.uiId)}
                              className="touch-btn w-7 h-7 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#7D7D7D] hover:text-[#D71921] shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {/* Editable Grams + Live Scaled Macros */}
                          <div className="mt-2.5 pt-2 border-t border-dashed border-white/[0.1] flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="any"
                                aria-label={tr('Gramm', 'Grams')}
                                value={item.gramsText}
                                onChange={(e) => handleGramsChange(item.uiId, e.target.value)}
                                className="w-16 h-8 px-2 rounded-xl bg-[#000000] border border-white/[0.18] font-tech text-xs font-bold text-[#FFFFFF] text-center focus:outline-none focus:border-[#FFFFFF]"
                              />
                              <span className="font-tech text-[11px] text-[#8E8E8E]">g</span>
                            </div>

                            <div className="flex items-center gap-2 font-tech text-[11px] tabular-nums flex-wrap justify-end">
                              <span className="font-bold text-[#FFFFFF]">{scaled.kcal} kcal</span>
                              <span className="text-[#D4D4D4]">P {scaled.p}g</span>
                              <span className="text-[#8E8E8E]">C {scaled.c}g</span>
                              <span className="text-[#8E8E8E]">F {scaled.f}g</span>
                            </div>
                          </div>

                          {/* Detected Micronutrient Highlights */}
                          {(() => {
                            const microBadges = formatAiItemMicroHighlights(item, g, lang)
                            if (microBadges.length === 0) return null
                            return (
                              <div className="mt-2 flex items-center gap-1.5 flex-wrap">
                                {microBadges.map((badge) => (
                                  <span
                                    key={badge}
                                    className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] font-tech text-[10px] text-[#D4D4D4]"
                                  >
                                    {badge}
                                  </span>
                                ))}
                              </div>
                            )
                          })()}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              <div ref={scrollEndRef} />
            </div>

            {/* Sticky Primary CTA when items exist */}
            {items.length > 0 && (
              <div className="px-3.5 pt-2 pb-1.5 border-t border-white/[0.08] bg-[#0B0B0B]/95 shrink-0">
                <button
                  id="ai-assistant-log-selected-btn"
                  type="button"
                  disabled={selectedSummary.count === 0}
                  onClick={handleLogSelected}
                  className="touch-btn w-full h-11 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm"
                >
                  <Check className="w-4 h-4 shrink-0" strokeWidth={2.8} />
                  <span className="truncate">
                    {tr('Auswahl loggen', 'Log Selected')} ({selectedSummary.count}
                    {selectedSummary.kcal > 0 || selectedSummary.p > 0
                      ? ` · +${selectedSummary.kcal} kcal · +${selectedSummary.p}g P`
                      : ''}
                    {selectedSummary.waterMl > 0
                      ? ` · +${formatLiters(selectedSummary.waterMl)} ${tr('Wasser', 'Water')}`
                      : ''}
                    )
                  </span>
                </button>
              </div>
            )}

            {/* Bottom Composer Bar */}
            <div className="px-3 py-2.5 border-t border-white/[0.09] bg-[#090909] shrink-0 space-y-2">
              {/* Attached Photo Thumbnail Preview */}
              {attachment && (
                <div className="flex items-center gap-2 px-2 py-1.5 rounded-2xl bg-[#151515] border border-white/[0.12] w-fit max-w-full">
                  <img
                    src={attachment.previewUrl}
                    alt={tr('Vorschau', 'Preview')}
                    className="w-10 h-10 rounded-xl object-cover shrink-0"
                  />
                  <span className="font-tech text-[10px] text-[#CCCCCC] truncate">
                    {tr('Foto bereit (JPEG)', 'Photo ready (JPEG)')}
                  </span>
                  <button
                    type="button"
                    aria-label={tr('Foto entfernen', 'Remove photo')}
                    onClick={() => {
                      playUiTick()
                      setAttachment(null)
                    }}
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] flex items-center justify-center text-[#CCCCCC] shrink-0"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              )}

              {(stt.listening || stt.transcribing || stt.errorCode) && (
                <div className="flex items-center justify-between gap-2 px-1">
                  {stt.listening ? (
                    <span className="font-tech text-[10px] text-[#D71921] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#D71921] n-pulse" />
                      <span>{tr('Sprich jetzt… (zum Stoppen erneut tippen)', 'Listening… (tap mic again to stop)')}</span>
                    </span>
                  ) : stt.transcribing ? (
                    <span className="font-tech text-[10px] text-[#CCCCCC] flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF] n-pulse" />
                      <span>{tr('Erkenne Sprache…', 'Transcribing…')}</span>
                    </span>
                  ) : (
                    <span className="font-tech text-[10px] text-[#D71921]">
                      {stt.errorCode === 'not-allowed'
                        ? tr('Mikrofon-Zugriff nicht erlaubt.', 'Microphone permission denied.')
                        : tr('Spracheingabe fehlgeschlagen.', 'Voice input failed.')}
                    </span>
                  )}
                </div>
              )}

              <div className="flex items-center gap-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (f) void handlePickPhoto(f)
                    e.target.value = ''
                  }}
                />
                <button
                  id="ai-assistant-barcode-btn"
                  type="button"
                  disabled={busy || barcodeBusy}
                  aria-label={tr('Barcode scannen', 'Scan barcode')}
                  onClick={() => {
                    stt.stop()
                    playUiTick()
                    setCameraOpen(true)
                  }}
                  className="touch-btn w-9 h-9 rounded-full border bg-[#161616] border-white/[0.14] text-[#CCCCCC] hover:text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  <ScanBarcode className="w-4 h-4" />
                </button>
                <button
                  id="ai-assistant-photo-btn"
                  type="button"
                  disabled={busy || compressing}
                  aria-label={tr('Foto aufnehmen oder wählen', 'Take or pick photo')}
                  onClick={() => {
                    stt.stop()
                    playUiTick()
                    fileInputRef.current?.click()
                  }}
                  className={`touch-btn w-9 h-9 rounded-full border flex items-center justify-center shrink-0 ${
                    attachment
                      ? 'bg-[#D71921]/20 border-[#D71921] text-[#FFFFFF]'
                      : 'bg-[#161616] border-white/[0.14] text-[#CCCCCC] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                </button>
                {stt.supported && (
                  <button
                    id="ai-assistant-mic-btn"
                    type="button"
                    disabled={busy || barcodeBusy}
                    aria-pressed={stt.listening}
                    aria-label={
                      stt.listening
                        ? tr('Spracheingabe stoppen', 'Stop voice input')
                        : tr('Mahlzeit diktieren', 'Dictate meal')
                    }
                    onClick={() => {
                      playUiTick()
                      stt.toggle(inputText)
                    }}
                    className={`touch-btn w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      stt.listening
                        ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                        : 'bg-[#161616] border-white/[0.14] text-[#CCCCCC] hover:text-[#FFFFFF]'
                    }`}
                  >
                    {stt.listening ? (
                      <MicOff className="w-4 h-4" />
                    ) : (
                      <Mic className="w-4 h-4" />
                    )}
                  </button>
                )}

                <input
                  ref={textInputRef}
                  id="ai-assistant-chat-input"
                  type="text"
                  enterKeyHint="send"
                  value={inputText}
                  disabled={busy || barcodeBusy}
                  onChange={(e) => setInputText(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault()
                      stt.stop()
                      void handleSend()
                    }
                  }}
                  placeholder={
                    items.length > 0
                      ? tr(
                          'Anpassen, z. B. „50g Whey“ oder „+ 1 Banane“…',
                          'Tweak, e.g. "50g whey" or "+ 1 banana"…'
                        )
                      : tr(
                          'Frag die KI oder diktiere deine Mahlzeit…',
                          'Ask AI or dictate your meal…'
                        )
                  }
                  className="flex-1 min-w-0 h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                />

                <button
                  id="ai-assistant-send-btn"
                  type="button"
                  disabled={busy || barcodeBusy || compressing || (!inputText.trim() && !attachment)}
                  aria-label={tr('Senden', 'Send')}
                  onClick={() => {
                    stt.stop()
                    void handleSend()
                  }}
                  className="touch-btn w-10 h-10 rounded-full bg-[#D71921] disabled:bg-[#222222] disabled:text-[#555555] text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  <ArrowUp className="w-4 h-4" strokeWidth={2.5} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Built-in Live Camera Barcode Scanner */}
      {cameraOpen && (
        <Suspense
          fallback={
            <div className="fixed inset-0 z-[70] bg-[#000000]/95 flex items-center justify-center font-tech text-xs text-[#CCCCCC]">
              {tr('Lade Scanner…', 'Loading scanner…')}
            </div>
          }
        >
          <CameraBarcodeScannerModal
            onDetected={(code) => void handleBarcodeDetected(code)}
            onClose={() => setCameraOpen(false)}
          />
        </Suspense>
      )}
    </div>
  )
}
