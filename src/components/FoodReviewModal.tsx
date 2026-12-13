import { Check, Minus, Plus, Sparkles, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { MealSlot, ReviewFoodDraft } from '../types/nutrition'
import { scaleNutrients } from '../utils/nutritionEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface FoodReviewModalProps {
  title: string
  subtitle?: string
  initialDrafts: ReviewFoodDraft[]
  defaultMealSlot?: MealSlot
  onConfirm: (drafts: ReviewFoodDraft[], mealSlot: MealSlot) => void
  onClose: () => void
}

const SOURCE_LABELS: Record<string, string> = {
  analytical: 'USDA ANALYTICAL',
  branded: 'OFF BRANDED',
  calculated: 'CALCULATED',
  user_custom: 'LABEL OCR / CUSTOM',
}

export function FoodReviewModal({
  title,
  subtitle,
  initialDrafts,
  defaultMealSlot = 'mittag',
  onConfirm,
  onClose,
}: FoodReviewModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const [drafts, setDrafts] = useState<ReviewFoodDraft[]>(initialDrafts)
  const [mealSlot, setMealSlot] = useState<MealSlot>(defaultMealSlot)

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
            aria-label="Schließen"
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
              KEINE ZUTATEN AUSGEWÄHLT
            </p>
          ) : (
            computedList.map(({ draft, nutrients }) => (
              <div key={draft.draft_id} className="n-card-soft p-3 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap font-tech text-[10px] text-[#8E8E8E]">
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-[#CCCCCC]">
                        {SOURCE_LABELS[draft.food_item.nutrients_per_100g.data_source]}
                      </span>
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
                    aria-label="Zutat entfernen"
                    onClick={() => removeDraft(draft.draft_id)}
                    className="p-1.5 rounded-full bg-[#222222] text-[#8E8E8E] hover:text-[#FFFFFF]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {draft.plausibility_note && (
                  <div className="rounded-xl bg-[#111111] border border-white/[0.12] px-2.5 py-1.5 text-[11px] text-[#CCCCCC]">
                    {draft.plausibility_note}
                  </div>
                )}

                {/* Gram Stepper + Live Macros */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center h-10 rounded-full bg-[#000000] border border-white/[0.16] p-1 w-36 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(draft.draft_id, (d) => ({
                          ...d,
                          grams: Math.max(5, d.grams - 10),
                        }))
                      }
                      aria-label="10g weniger"
                      className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <div className="flex-1 flex items-center justify-center">
                      <input
                        type="text"
                        inputMode="numeric"
                        value={draft.grams === 0 ? '' : String(draft.grams)}
                        placeholder="0"
                        onChange={(e) => {
                          const raw = e.target.value.replace(/[^0-9]/g, '').slice(0, 4)
                          const v = raw === '' ? 0 : Number(raw)
                          updateDraft(draft.draft_id, (d) => ({ ...d, grams: v }))
                        }}
                        aria-label="Gramm"
                        className="w-12 bg-transparent text-center font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none"
                      />
                      <span className="font-tech text-[10px] text-[#7D7D7D]">g</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateDraft(draft.draft_id, (d) => ({ ...d, grams: d.grams + 10 }))
                      }
                      aria-label="10g mehr"
                      className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right font-tech text-xs">
                    <div className="font-bold text-[#FFFFFF]">{nutrients.kcal} kcal</div>
                    <div className="text-[11px] text-[#8E8E8E]">
                      P {nutrients.protein_g} · C {nutrients.carbs_g} · F {nutrients.fat_g}
                      {(nutrients.caffeine_mg ?? 0) > 0 && (
                        <span className="text-[#FFFFFF]">
                          {' '}
                          · {nutrients.caffeine_mg}mg {tr('Koffein', 'caf')}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Prep / Sauce Alternatives (AI Photo Hybrid Mode) */}
                {draft.prep_alternatives && draft.prep_alternatives.length > 0 && (
                  <div className="pt-2 border-t border-dashed border-white/[0.12] space-y-1.5">
                    <div className="font-tech text-[10px] text-[#8E8E8E] uppercase">
                      ZUBEREITUNG / SOSSE WÄHLEN
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {draft.prep_alternatives.map((alt) => {
                        const sel = draft.selected_prep_id === alt.id
                        return (
                          <button
                            key={alt.id}
                            type="button"
                            onClick={() =>
                              updateDraft(draft.draft_id, (d) => ({
                                ...d,
                                selected_prep_id: alt.id,
                              }))
                            }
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
            ))
          )}
        </div>

        {/* Summary & 1-Tap Confirm */}
        <div className="pt-2 n-divider space-y-2.5">
          <div className="flex items-center justify-between font-tech text-xs px-1">
            <span className="text-[#8E8E8E]">GESAMT ({drafts.length})</span>
            <span className="text-[#FFFFFF] font-bold">
              {totals.kcal} kcal · P {totals.p.toFixed(1)}g · C {totals.c.toFixed(1)}g · F{' '}
              {totals.f.toFixed(1)}g
            </span>
          </div>

          <button
            id="confirm-food-review-btn"
            type="button"
            disabled={drafts.length === 0}
            onClick={() => onConfirm(drafts, mealSlot)}
            className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2"
          >
            <Check className="w-4 h-4" strokeWidth={2.6} />
            <span>1-TAP SPEICHERN</span>
          </button>
        </div>
      </div>
    </div>
  )
}
