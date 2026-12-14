import { AlertTriangle, Camera, Check, Sparkles, X } from 'lucide-react'
import { useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodItem } from '../types/nutrition'
import {
  extractNutritionLabelWithGemini,
  getGeminiApiKey,
  normalizeBarcode,
  saveCustomBarcodeFood,
} from '../utils/foodWaterfall'
import { playDeleteOrError, playSetComplete } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface BarcodeQuickEntryModalProps {
  barcode: string
  initialItem?: FoodItem
  mode?: 'new' | 'fix'
  onSaved: (item: FoodItem) => void
  onClose: () => void
}

export function BarcodeQuickEntryModal({
  barcode,
  initialItem,
  mode = 'new',
  onSaved,
  onClose,
}: BarcodeQuickEntryModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const labelInputRef = useRef<HTMLInputElement | null>(null)
  const cleanCode = normalizeBarcode(barcode)

  const [name, setName] = useState(initialItem?.name ?? '')
  const [brand, setBrand] = useState(initialItem?.brand ?? '')
  const [servingText, setServingText] = useState(
    initialItem?.default_grams ? String(initialItem.default_grams) : '100'
  )
  const [kcalText, setKcalText] = useState(
    initialItem ? String(initialItem.nutrients_per_100g.kcal) : ''
  )
  const [proteinText, setProteinText] = useState(
    initialItem ? String(initialItem.nutrients_per_100g.protein_g) : ''
  )
  const [carbsText, setCarbsText] = useState(
    initialItem ? String(initialItem.nutrients_per_100g.carbs_g) : ''
  )
  const [fatText, setFatText] = useState(
    initialItem ? String(initialItem.nutrients_per_100g.fat_g) : ''
  )

  const [aiBusy, setAiBusy] = useState(false)
  const [aiMessage, setAiMessage] = useState<string | null>(null)
  const [noKeyHint, setNoKeyHint] = useState(false)

  const parseNum = (raw: string): number => {
    const n = Number(raw.replace(',', '.').trim())
    return Number.isFinite(n) && n >= 0 ? n : 0
  }

  const pVal = parseNum(proteinText)
  const cVal = parseNum(carbsText)
  const fVal = parseNum(fatText)
  const autoKcal = Math.round(4 * pVal + 4 * cVal + 9 * fVal)
  const effectiveKcal = kcalText.trim() !== '' ? Math.round(parseNum(kcalText)) : autoKcal
  const servingVal = Math.max(1, Math.round(parseNum(servingText) || 100))

  const handleLabelButtonClick = () => {
    const key = getGeminiApiKey()
    if (!key) {
      setNoKeyHint(true)
      setAiMessage(null)
      return
    }
    setNoKeyHint(false)
    labelInputRef.current?.click()
  }

  const handleLabelPhoto = async (file: File) => {
    const key = getGeminiApiKey()
    if (!key) {
      setNoKeyHint(true)
      return
    }
    setAiBusy(true)
    setAiMessage(null)
    setNoKeyHint(false)
    try {
      const extracted = await extractNutritionLabelWithGemini(file, key)
      if (extracted.name) setName(extracted.name)
      if (extracted.brand) setBrand(extracted.brand)
      if (extracted.serving && extracted.serving > 0) setServingText(String(extracted.serving))
      setKcalText(String(extracted.kcal))
      setProteinText(String(extracted.p))
      setCarbsText(String(extracted.c))
      setFatText(String(extracted.f))
      playSetComplete()
      setAiMessage(
        tr(
          'Nährwerte per Gemini AI ausgelesen — kurz prüfen & speichern.',
          'Nutrition facts extracted via Gemini AI — review & save.'
        )
      )
    } catch {
      playDeleteOrError()
      setAiMessage(
        tr(
          'KI-Auslesung fehlgeschlagen. Bitte API-Key prüfen oder Werte manuell eintragen.',
          'AI label scan failed. Check your API key or enter values manually.'
        )
      )
    } finally {
      setAiBusy(false)
    }
  }

  const handleSave = () => {
    const finalName = name.trim() || `${tr('Produkt', 'Product')} ${cleanCode}`
    const item: FoodItem = {
      id: initialItem?.id && initialItem.id.startsWith('custom_')
        ? initialItem.id
        : `custom_${cleanCode || Date.now().toString(36)}`,
      name: finalName,
      brand: brand.trim() || undefined,
      barcode: cleanCode || undefined,
      default_grams: servingVal,
      serving_unit: initialItem?.serving_unit ?? 'g',
      serving_grams: initialItem?.serving_grams ?? 1,
      default_servings: initialItem?.default_servings ?? servingVal,
      serving_hint: servingVal !== 100 ? `${servingVal} g` : undefined,
      is_supplement: initialItem?.is_supplement,
      cached_at: Date.now(),
      nutrients_per_100g: {
        ...(initialItem?.nutrients_per_100g ?? {
          fiber_g: 0,
          sodium_mg: 0,
          potassium_mg: 0,
          magnesium_mg: 0,
          iron_mg: 0,
          zinc_mg: 0,
          vitamin_d_ug: 0,
          vitamin_b12_ug: 0,
          vitamin_c_mg: 0,
        }),
        kcal: effectiveKcal,
        protein_g: Number(pVal.toFixed(1)),
        carbs_g: Number(cVal.toFixed(1)),
        fat_g: Number(fVal.toFixed(1)),
        data_source: 'user_custom',
        source_label: 'Custom Local (0 ms)',
      },
    }

    const saved = saveCustomBarcodeFood(item)
    playSetComplete()
    onSaved(saved)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={
        mode === 'fix'
          ? tr('Makros korrigieren', 'Fix macros')
          : tr('Neues Produkt erfassen', 'New product entry')
      }
      style={{
        top: vp.offsetTop,
        height: vp.height,
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)',
      }}
      className="fixed inset-x-0 z-50 flex items-start sm:items-center justify-center bg-black/88 backdrop-blur-sm px-3 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md n-card p-4 space-y-3.5 animate-pop max-h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-tech text-[10px] tracking-[0.14em] uppercase flex items-center gap-1.5">
              {mode === 'fix' ? (
                <span className="text-[#D71921] font-bold inline-flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  <span>{tr('WERTE KORRIGIEREN', 'FIX & SAVE LOCALLY')}</span>
                </span>
              ) : (
                <span className="text-[#9E9E9E]">
                  {tr('NEUES PRODUKT', 'NEW PRODUCT')}
                </span>
              )}
              {cleanCode && (
                <>
                  <span className="text-[#555555]">·</span>
                  <span className="text-[#CCCCCC]">BARCODE {cleanCode}</span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5 truncate">
              {mode === 'fix'
                ? tr('Lokal korrigieren & speichern', 'Fix & Save Locally')
                : `${tr('Neues Produkt', 'New Product')} · ${cleanCode || 'EAN'}`}
            </h2>
          </div>
          <button
            type="button"
            aria-label={tr('Schließen', 'Close')}
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto space-y-3 flex-1 min-h-0 pr-0.5">
          {/* Optional Gemini AI Label OCR Button */}
          <div className="space-y-1.5">
            <input
              ref={labelInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) void handleLabelPhoto(f)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              disabled={aiBusy}
              onClick={handleLabelButtonClick}
              className="touch-btn w-full h-10 rounded-full bg-[#181818] border border-white/[0.16] text-xs font-semibold text-[#FFFFFF] flex items-center justify-center gap-1.5"
            >
              {aiBusy ? (
                <>
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  <span>{tr('Analysiere Nährwerttabelle…', 'Scanning label with AI…')}</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>{tr('Nährwerttabelle scannen (AI)', 'Scan Nutrition Label (AI)')}</span>
                </>
              )}
            </button>

            {noKeyHint && (
              <div className="rounded-xl bg-[#111111] border border-white/[0.12] px-3 py-2 text-[11px] text-[#B5B5B5] leading-relaxed">
                {tr(
                  'Optional: Hinterlege deinen persönlichen Gemini API-Key unter Profil → Einstellungen für automatisches Label-OCR. Du kannst die 4 Felder unten direkt manuell ausfüllen.',
                  'Optional: Add your personal Gemini API key in Profile → Settings for automatic label OCR. You can fill the 4 fields below right away.'
                )}
              </div>
            )}

            {aiMessage && (
              <div className="rounded-xl bg-[#111111] border border-white/[0.12] px-3 py-2 text-[11px] text-[#CCCCCC]">
                {aiMessage}
              </div>
            )}
          </div>

          {/* Product Meta */}
          <div className="space-y-2">
            <label className="block space-y-1">
              <span className="font-tech text-[10px] tracking-[0.1em] text-[#8E8E8E] uppercase">
                {tr('Produktname', 'Product Name')}
              </span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={tr('z. B. ESN Designer Whey', 'e.g. ESN Designer Whey')}
                className="w-full h-10 px-3.5 rounded-xl bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-tech text-[10px] tracking-[0.1em] text-[#8E8E8E] uppercase">
                  {tr('Marke', 'Brand')}
                </span>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder={tr('Optional', 'Optional')}
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-tech text-[10px] tracking-[0.1em] text-[#8E8E8E] uppercase">
                  {tr('Portion (g)', 'Serving (g)')}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={servingText}
                  onChange={(e) => setServingText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="100"
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
            </div>
          </div>

          {/* Per-100g Macros */}
          <div className="n-card-soft p-3 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-tech text-[10px] tracking-[0.12em] text-[#9E9E9E] uppercase">
                {tr('NÄHRWERTE PRO 100 G', 'NUTRITION PER 100 G')}
              </span>
              <span className="font-tech text-[10px] text-[#7D7D7D]">
                AUTO: {autoKcal} kcal
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                  Kcal {kcalText.trim() === '' && autoKcal > 0 ? `(auto ${autoKcal})` : ''}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={kcalText}
                  onChange={(e) => setKcalText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder={autoKcal > 0 ? String(autoKcal) : '0'}
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                  Protein (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={proteinText}
                  onChange={(e) => setProteinText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="0"
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                  Carbs (g)
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={carbsText}
                  onChange={(e) => setCarbsText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="0"
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>

              <label className="block space-y-1">
                <span className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                  {tr('Fett (g)', 'Fat (g)')}
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={fatText}
                  onChange={(e) => setFatText(e.target.value.replace(/[^0-9.,]/g, ''))}
                  placeholder="0"
                  className="w-full h-10 px-3 rounded-xl bg-[#000000] border border-white/[0.16] font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Save Button */}
        <div className="pt-2 n-divider">
          <button
            type="button"
            onClick={handleSave}
            className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" strokeWidth={2.6} />
            <span>
              {tr('LOKAL SPEICHERN & LOGGEN', 'SAVE LOCALLY & LOG')}
            </span>
          </button>
        </div>
      </div>
    </div>
  )
}
