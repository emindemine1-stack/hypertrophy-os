import { AlertTriangle, Check, Minus, Pill, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodItem, MealSlot, NutrientProfile, ReviewFoodDraft, ServingUnit } from '../types/nutrition'
import { scaleNutrients } from '../utils/nutritionEngine'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'
import { BarcodeQuickEntryModal } from './BarcodeQuickEntryModal'

interface FoodReviewModalProps {
  title: string
  subtitle?: string
  initialDrafts: ReviewFoodDraft[]
  defaultMealSlot?: MealSlot
  onConfirm: (drafts: ReviewFoodDraft[], mealSlot: MealSlot) => void
  onClose: () => void
  onItemFixed?: (item: FoodItem) => void
}

const SOURCE_LABELS: Record<string, string> = {
  analytical: 'USDA ANALYTICAL',
  branded: 'OFF BRANDED',
  calculated: 'CALCULATED',
  user_custom: 'LABEL OCR / CUSTOM',
}

function isCountableUnit(unit?: ServingUnit): boolean {
  return unit === 'capsule' || unit === 'tablet' || unit === 'scoop' || unit === 'piece'
}

import type { AppLanguage } from '../types/hypertrophy'

function getUnitShortLabel(unit: ServingUnit, count: number, lang: AppLanguage): string {
  switch (unit) {
    case 'ml':
      return 'ml'
    case 'capsule':
      return lang === 'de'
        ? count === 1
          ? 'Kapsel'
          : 'Kaps.'
        : lang === 'ru'
          ? 'капс.'
          : lang === 'tr'
            ? 'kapsül'
            : count === 1
              ? 'cap'
              : 'caps'
    case 'tablet':
      return lang === 'de'
        ? 'Tabl.'
        : lang === 'ru'
          ? 'табл.'
          : lang === 'tr'
            ? 'tablet'
            : count === 1
              ? 'tab'
              : 'tabs'
    case 'scoop':
      return lang === 'ru'
        ? 'мерн.'
        : lang === 'tr'
          ? 'ölçek'
          : count === 1
            ? 'Scoop'
            : 'Scoops'
    case 'piece':
      return lang === 'de'
        ? 'Stk'
        : lang === 'ru'
          ? 'шт'
          : lang === 'tr'
            ? 'adet'
            : count === 1
              ? 'pc'
              : 'pcs'
    default:
      return 'g'
  }
}

function getSupplementMicroHighlights(n: NutrientProfile): string[] {
  const out: string[] = []
  if (n.vitamin_d_ug > 0) out.push(`Vit D ${n.vitamin_d_ug} µg`)
  if (n.vitamin_b12_ug > 0) out.push(`B12 ${n.vitamin_b12_ug} µg`)
  if (n.vitamin_c_mg > 0) out.push(`Vit C ${n.vitamin_c_mg} mg`)
  if (n.magnesium_mg > 0) out.push(`Mg ${n.magnesium_mg} mg`)
  if (n.zinc_mg > 0) out.push(`Zn ${n.zinc_mg} mg`)
  if (n.iron_mg > 0) out.push(`Fe ${n.iron_mg} mg`)
  if ((n.caffeine_mg ?? 0) > 0) out.push(`Caf ${n.caffeine_mg} mg`)
  const ext = n.extended_micros
  if (ext?.omega3_epa_dha_mg && ext.omega3_epa_dha_mg > 0) {
    out.push(`EPA/DHA ${Math.round(ext.omega3_epa_dha_mg)} mg`)
  }
  if (ext?.calcium_mg && ext.calcium_mg > 0) out.push(`Ca ${Math.round(ext.calcium_mg)} mg`)
  if (ext?.selenium_ug && ext.selenium_ug > 0) out.push(`Se ${Math.round(ext.selenium_ug)} µg`)
  return out.slice(0, 3)
}

interface PortionChip {
  label: string
  grams: number
}

function formatChipGrams(n: number): string {
  const rounded = Math.round(n * 10) / 10
  return Number.isInteger(rounded) ? String(rounded) : String(rounded)
}

function getPortionQuickChips(item: FoodItem): PortionChip[] {
  const hasKnownServing = typeof item.serving_grams === 'number' && item.serving_grams > 0
  const isSupplementOrPowder =
    Boolean(item.is_supplement) ||
    item.serving_unit === 'scoop' ||
    /\b(whey|protein|isolat|isolate|casein|kreatin|creatine|eaas?|bcaas?|collagen|kollagen|clear\s*whey|pulver|powder)\b/i.test(
      item.name
    )

  if (hasKnownServing || isSupplementOrPowder) {
    const s = hasKnownServing ? Math.round(item.serving_grams! * 10) / 10 : 30
    const s15 = Math.round(s * 1.5 * 10) / 10
    const s2 = Math.round(s * 2 * 10) / 10
    return [
      { label: `1 Scoop · ${formatChipGrams(s)}g`, grams: s },
      { label: `1.5x · ${formatChipGrams(s15)}g`, grams: s15 },
      { label: `2 Scoops · ${formatChipGrams(s2)}g`, grams: s2 },
      { label: '100g', grams: 100 },
    ]
  }

  const suffix = item.serving_unit === 'ml' ? 'ml' : 'g'
  return [50, 100, 150, 250].map((g) => ({
    label: `${g}${suffix}`,
    grams: g,
  }))
}

export function FoodReviewModal({
  title,
  subtitle,
  initialDrafts,
  defaultMealSlot = 'mittag',
  onConfirm,
  onClose,
  onItemFixed,
}: FoodReviewModalProps) {
  const { lang, tr } = useLanguage()
  const vp = useVisualViewport()
  const [drafts, setDrafts] = useState<ReviewFoodDraft[]>(initialDrafts)
  const [mealSlot, setMealSlot] = useState<MealSlot>(defaultMealSlot)
  // Track per-draft whether user toggled to raw grams instead of countable serving unit
  const [gramModeMap, setGramModeMap] = useState<Record<string, boolean>>({})
  const [fixingDraft, setFixingDraft] = useState<ReviewFoodDraft | null>(null)

  const MEAL_SLOTS: { id: MealSlot; label: string }[] = [
    { id: 'fruehstueck', label: tr('Frühstück', 'Breakfast') },
    { id: 'mittag', label: tr('Mittag', 'Lunch') },
    { id: 'abend', label: tr('Abend', 'Dinner') },
    { id: 'snack', label: tr('Snack', 'Snack') },
  ]

  const updateDraft = (draftId: string, updater: (d: ReviewFoodDraft) => ReviewFoodDraft) => {
    setDrafts((prev) => prev.map((d) => (d.draft_id === draftId ? updater(d) : d)))
  }

  const removeDraft = (draftId: string) => {
    setDrafts((prev) => prev.filter((d) => d.draft_id !== draftId))
  }

  const computedList = drafts.map((d) => {
    const prep = d.prep_alternatives?.find((p) => p.id === d.selected_prep_id)
    return {
      draft: d,
      nutrients: scaleNutrients(d.food_item.nutrients_per_100g, d.grams, prep),
    }
  })

  const totals = computedList.reduce(
    (acc, item) => ({
      kcal: acc.kcal + item.nutrients.kcal,
      p: acc.p + item.nutrients.protein_g,
      c: acc.c + item.nutrients.carbs_g,
      f: acc.f + item.nutrients.fat_g,
    }),
    { kcal: 0, p: 0, c: 0, f: 0 }
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="1-Tap Food Review"
      style={{
        top: vp.offsetTop,
        height: vp.height,
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)',
      }}
      className="fixed inset-x-0 z-50 flex items-start sm:items-center justify-center bg-black/85 backdrop-blur-sm px-3 overflow-hidden"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md n-card p-4 space-y-3.5 animate-pop max-h-full flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-tech text-[11px] tracking-[0.14em] text-[#9E9E9E] uppercase flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>1-TAP REVIEW</span>
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5 truncate">{title}</h2>
            {subtitle && <p className="text-xs text-[#8E8E8E] mt-0.5">{subtitle}</p>}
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

        {/* Meal Slot Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => setMealSlot(slot.id)}
              className={`touch-btn px-3 py-1.5 rounded-full font-tech text-[10px] font-bold whitespace-nowrap border ${
                mealSlot === slot.id
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                  : 'bg-[#161616] border-white/[0.12] text-[#9E9E9E]'
              }`}
            >
              {slot.label}
            </button>
          ))}
        </div>

        {/* Editable Detected Items */}
        <div className="overflow-y-auto space-y-2.5 flex-1 min-h-0 pr-0.5">
          {computedList.length === 0 ? (
            <p className="font-tech text-xs text-[#7D7D7D] text-center py-6">
              {tr('KEINE ZUTATEN AUSGEWÄHLT', 'NO ITEMS SELECTED')}
            </p>
          ) : (
            computedList.map(({ draft, nutrients }) => {
              const unit: ServingUnit = draft.food_item.serving_unit ?? 'g'
              const servingGrams = Math.max(0.1, draft.food_item.serving_grams ?? 1)
              const countable = isCountableUnit(unit)
              const forceGrams = Boolean(gramModeMap[draft.draft_id])
              const inCountMode = countable && !forceGrams
              const currentCount = inCountMode
                ? Math.max(0, Math.round((draft.grams / servingGrams) * 10) / 10)
                : Math.round(draft.grams)
              const unitLabel = inCountMode
                ? getUnitShortLabel(unit, currentCount, lang)
                : unit === 'ml'
                  ? 'ml'
                  : 'g'
              const stepSize = inCountMode ? 1 : unit === 'ml' ? 50 : 10
              const microHighlights =
                draft.food_item.is_supplement || nutrients.kcal === 0
                  ? getSupplementMicroHighlights(nutrients)
                  : []

              return (
                <div key={draft.draft_id} className="n-card-soft p-3 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap font-tech text-[10px] text-[#8E8E8E]">
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[#CCCCCC]">
                          {SOURCE_LABELS[draft.food_item.nutrients_per_100g.data_source]}
                        </span>
                        {draft.food_item.is_supplement && (
                          <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF] text-[#000000] font-bold inline-flex items-center gap-1">
                            <Pill className="w-2.5 h-2.5" />
                            <span>SUPPLEMENT</span>
                          </span>
                        )}
                        {countable && (
                          <button
                            type="button"
                            onClick={() =>
                              setGramModeMap((prev) => ({
                                ...prev,
                                [draft.draft_id]: !prev[draft.draft_id],
                              }))
                            }
                            className="px-2 py-0.5 rounded-full bg-[#1C1C1C] border border-white/[0.14] text-[#CCCCCC] font-bold"
                          >
                            {inCountMode
                              ? `${getUnitShortLabel(unit, 1, lang)} ⇄ g`
                              : `g ⇄ ${getUnitShortLabel(unit, 1, lang)}`}
                          </button>
                        )}
                        {typeof draft.confidence === 'number' && (
                          <span>CONF {draft.confidence} %</span>
                        )}
                      </div>
                      <div className="text-sm font-bold text-[#FFFFFF] mt-1 leading-snug">
                        {draft.food_item.name}
                      </div>
                      {draft.food_item.serving_hint && (
                        <div className="text-[11px] text-[#7D7D7D]">
                          {draft.food_item.serving_hint}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label={tr('Zutat entfernen', 'Remove item')}
                      onClick={() => removeDraft(draft.draft_id)}
                      className="p-1.5 rounded-full bg-[#222222] text-[#8E8E8E] hover:text-[#FFFFFF]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {draft.needs_verification && (
                    <div className="rounded-xl bg-[#D71921]/12 border border-[#D71921]/45 px-2.5 py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <AlertTriangle className="w-3.5 h-3.5 text-[#D71921] shrink-0" />
                        <span className="font-tech text-[11px] font-bold text-[#FFFFFF] truncate">
                          {tr('Werte prüfen', 'Check Macros')}
                          {typeof draft.expected_kcal === 'number' && (
                            <span className="text-[#CCCCCC] font-normal">
                              {' '}
                              (≈ {draft.expected_kcal} kcal/100g)
                            </span>
                          )}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setFixingDraft(draft)}
                        className="touch-btn px-2.5 py-1 rounded-full bg-[#D71921] text-[#FFFFFF] font-tech text-[10px] font-bold whitespace-nowrap shrink-0"
                      >
                        {tr('Korrigieren & lokal speichern', 'Fix & Save Locally')}
                      </button>
                    </div>
                  )}

                  {draft.plausibility_note && (
                    <div className="rounded-xl bg-[#111111] border border-white/[0.12] px-2.5 py-1.5 text-[11px] text-[#CCCCCC]">
                      {draft.plausibility_note}
                    </div>
                  )}

                  {/* Unit-Aware Stepper (g | ml | capsules | tablets | scoops | pieces) + Live Preview */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center h-10 rounded-full bg-[#000000] border border-white/[0.16] p-1 w-40 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          updateDraft(draft.draft_id, (d) => {
                            if (inCountMode) {
                              const nextCnt = Math.max(1, Math.round(currentCount) - 1)
                              return { ...d, grams: Number((nextCnt * servingGrams).toFixed(2)) }
                            }
                            return { ...d, grams: Math.max(5, Math.round(d.grams) - stepSize) }
                          })
                        }}
                        aria-label={tr('Menge verringern', 'Decrease amount')}
                        className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <div className="flex-1 min-w-0 flex items-center justify-center gap-0.5 px-1">
                        <input
                          type="text"
                          inputMode="decimal"
                          value={currentCount === 0 ? '' : String(currentCount)}
                          placeholder="0"
                          onChange={(e) => {
                            const raw = e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5)
                            const v = raw === '' ? 0 : Number(raw.replace(',', '.'))
                            if (!Number.isFinite(v)) return
                            updateDraft(draft.draft_id, (d) => ({
                              ...d,
                              grams: inCountMode ? Number((v * servingGrams).toFixed(2)) : v,
                            }))
                          }}
                          aria-label={unitLabel}
                          className="w-11 min-w-0 bg-transparent text-center font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none"
                        />
                        <span className="font-tech text-[10px] text-[#7D7D7D] truncate">
                          {unitLabel}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          updateDraft(draft.draft_id, (d) => {
                            if (inCountMode) {
                              const nextCnt = Math.round(currentCount) + 1
                              return { ...d, grams: Number((nextCnt * servingGrams).toFixed(2)) }
                            }
                            return { ...d, grams: Math.round(d.grams) + stepSize }
                          })
                        }}
                        aria-label={tr('Menge erhöhen', 'Increase amount')}
                        className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF] shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right font-tech text-xs min-w-0">
                      <div className="font-bold text-[#FFFFFF]">{nutrients.kcal} kcal</div>
                      {microHighlights.length > 0 && nutrients.kcal <= 15 ? (
                        <div className="text-[11px] text-[#CCCCCC] truncate">
                          {microHighlights.join(' · ')}
                        </div>
                      ) : (
                        <div className="text-[11px] text-[#8E8E8E]">
                          P {nutrients.protein_g} · C {nutrients.carbs_g} · F {nutrients.fat_g}
                          {(nutrients.caffeine_mg ?? 0) > 0 && (
                            <span className="text-[#FFFFFF]">
                              {' '}
                              · {nutrients.caffeine_mg}mg {tr('Koffein', 'caf')}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Scoop & Portion Quick-Chips */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {getPortionQuickChips(draft.food_item).map((chip) => {
                      const isActive = Math.abs(draft.grams - chip.grams) < 0.05
                      return (
                        <button
                          key={chip.label}
                          type="button"
                          onClick={() => {
                            playUiTick()
                            updateDraft(draft.draft_id, (d) => ({
                              ...d,
                              grams: chip.grams,
                            }))
                          }}
                          className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold border whitespace-nowrap ${
                            isActive
                              ? 'bg-[#D71921]/18 border-[#D71921] text-[#FFFFFF]'
                              : 'bg-[#0C0C0C] border-white/[0.12] text-[#A8A8A8] hover:text-[#FFFFFF] hover:border-white/[0.24]'
                          }`}
                        >
                          {chip.label}
                        </button>
                      )
                    })}
                  </div>

                  {/* Prep / Sauce Alternatives (AI Photo Hybrid Mode) */}
                  {draft.prep_alternatives && draft.prep_alternatives.length > 0 && (
                    <div className="pt-2 border-t border-dashed border-white/[0.12] space-y-1.5">
                      <div className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                        {tr('ZUBEREITUNG / SOSSE WÄHLEN', 'SELECT PREP / SAUCE')}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {draft.prep_alternatives.map((alt) => {
                          const sel = draft.selected_prep_id === alt.id
                          return (
                            <button
                              key={alt.id}
                              type="button"
                              onClick={() => {
                                playUiTick()
                                updateDraft(draft.draft_id, (d) => ({
                                  ...d,
                                  selected_prep_id: alt.id,
                                }))
                              }}
                              className={`touch-btn px-2.5 py-1 rounded-full text-[11px] font-semibold border ${
                                sel
                                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                                  : 'bg-[#111111] border-white/[0.12] text-[#A3A3A3]'
                              }`}
                            >
                              {alt.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {/* Summary & 1-Tap Confirm */}
        <div className="pt-2 n-divider space-y-2.5">
          <div className="flex items-center justify-between font-tech text-xs px-1">
            <span className="text-[#8E8E8E]">
              {tr('GESAMT', 'TOTAL')} ({drafts.length})
            </span>
            <span className="text-[#FFFFFF] font-bold">
              {totals.kcal} kcal · P {totals.p.toFixed(1)}g · C {totals.c.toFixed(1)}g · F{' '}
              {totals.f.toFixed(1)}g
            </span>
          </div>

          <button
            id="confirm-food-review-btn"
            type="button"
            disabled={drafts.length === 0}
            onClick={() => {
              playSetComplete()
              onConfirm(drafts, mealSlot)
            }}
            className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" strokeWidth={2.6} />
            <span>{tr('1-TAP SPEICHERN', '1-TAP SAVE')}</span>
          </button>
        </div>
      </div>

      {fixingDraft && (
        <BarcodeQuickEntryModal
          barcode={fixingDraft.food_item.barcode ?? ''}
          initialItem={fixingDraft.food_item}
          mode="fix"
          onClose={() => setFixingDraft(null)}
          onSaved={(savedItem) => {
            updateDraft(fixingDraft.draft_id, (d) => ({
              ...d,
              food_item: savedItem,
              grams: savedItem.default_grams,
              needs_verification: false,
              expected_kcal: undefined,
            }))
            onItemFixed?.(savedItem)
            setFixingDraft(null)
          }}
        />
      )}
    </div>
  )
}
