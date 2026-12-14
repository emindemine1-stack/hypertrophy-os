import { Check, Flame, RotateCcw, X } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodLogEntry, MealSlot } from '../types/nutrition'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface QuickMacroModalProps {
  dateIso: string
  onLog: (entry: FoodLogEntry) => void
  onClose: () => void
}

function parseDecimal(raw: string): number {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

function inferDefaultMealSlot(): MealSlot {
  const h = new Date().getHours()
  if (h < 11) return 'fruehstueck'
  if (h < 16) return 'mittag'
  if (h < 21) return 'abend'
  return 'snack'
}

export function QuickMacroModal({ dateIso, onLog, onClose }: QuickMacroModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()

  const [label, setLabel] = useState('')
  const [proteinStr, setProteinStr] = useState('')
  const [carbsStr, setCarbsStr] = useState('')
  const [fatStr, setFatStr] = useState('')
  const [kcalOverride, setKcalOverride] = useState<string | null>(null)

  const p = parseDecimal(proteinStr)
  const c = parseDecimal(carbsStr)
  const f = parseDecimal(fatStr)
  const autoKcal = Math.round(4 * p + 4 * c + 9 * f)
  const effectiveKcal = kcalOverride !== null ? Math.round(parseDecimal(kcalOverride)) : autoKcal
  const canLog = effectiveKcal > 0 || p > 0 || c > 0 || f > 0

  const handleConfirm = () => {
    if (!canLog) return
    playSetComplete()
    const now = Date.now()
    const displayName = label.trim() || tr('Quick Makros', 'Quick Macros')
    const round1 = (v: number) => Math.round(v * 10) / 10
    const entry: FoodLogEntry = {
      id: `fl_qm_${now.toString(36)}`,
      date: dateIso,
      timestamp: now,
      meal_slot: inferDefaultMealSlot(),
      food_item_id: `quick_macro_${now.toString(36)}`,
      name: displayName,
      grams: Math.max(1, Math.round(p + c + f)),
      display_amount: tr('Quick Makros', 'Quick Macros'),
      input_mode: 'manual',
      computed_nutrients: {
        kcal: effectiveKcal,
        protein_g: round1(p),
        carbs_g: round1(c),
        fat_g: round1(f),
        fiber_g: 0,
        sodium_mg: 0,
        potassium_mg: 0,
        magnesium_mg: 0,
        iron_mg: 0,
        zinc_mg: 0,
        vitamin_d_ug: 0,
        vitamin_b12_ug: 0,
        vitamin_c_mg: 0,
        data_source: 'user_custom',
        source_label: 'Quick Macros',
      },
    }
    onLog(entry)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Quick Makros eintragen', 'Quick Macro Entry')}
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
        className="w-full max-w-md n-card p-4 space-y-4 animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="font-tech text-[10px] tracking-[0.14em] text-[#9E9E9E] uppercase flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D71921]" />
              <Flame className="w-3 h-3 text-[#FFFFFF]" />
              <span>{tr('QUICK MAKROS', 'QUICK MACROS')}</span>
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5">
              {tr('Makros direkt loggen', 'Log macros directly')}
            </h2>
          </div>
          <button
            type="button"
            aria-label={tr('Schließen', 'Close')}
            onClick={() => {
              playUiTick()
              onClose()
            }}
            className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 1. Optional Label */}
        <label className="block space-y-1">
          <span className="font-tech text-[10px] tracking-[0.1em] text-[#8E8E8E] uppercase px-1">
            {tr('BEZEICHNUNG (OPTIONAL)', 'LABEL (OPTIONAL)')}
          </span>
          <input
            id="quick-macro-label"
            type="text"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={tr('Mensa / Restaurant', 'Mensa / Restaurant')}
            className="w-full h-10 px-3.5 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
          />
        </label>

        {/* 2–4. Protein / Carbs / Fat Inputs */}
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              {
                id: 'quick-macro-p',
                label: 'PROTEIN (g)',
                value: proteinStr,
                setter: setProteinStr,
              },
              {
                id: 'quick-macro-c',
                label: 'CARBS (g)',
                value: carbsStr,
                setter: setCarbsStr,
              },
              {
                id: 'quick-macro-f',
                label: tr('FETT (g)', 'FAT (g)'),
                value: fatStr,
                setter: setFatStr,
              },
            ] as const
          ).map((field) => (
            <label key={field.id} className="n-card-soft p-2.5 space-y-1.5 block">
              <span className="block font-tech text-[9px] tracking-[0.08em] text-[#8E8E8E] uppercase">
                {field.label}
              </span>
              <input
                id={field.id}
                type="text"
                inputMode="decimal"
                value={field.value}
                onChange={(e) =>
                  field.setter(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))
                }
                placeholder="0"
                className="w-full h-9 px-2 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-sm font-bold text-[#FFFFFF] text-center placeholder:text-[#4A4A4A] focus:outline-none focus:border-[#FFFFFF]"
              />
            </label>
          ))}
        </div>

        {/* Live Auto-Calculated Kcal Display (with optional override) */}
        <div className="n-card-soft px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div>
            <div className="font-tech text-[10px] tracking-[0.1em] text-[#8E8E8E] uppercase">
              {kcalOverride !== null
                ? tr('KCAL (MANUELL)', 'KCAL (OVERRIDE)')
                : tr('KCAL (4P + 4C + 9F)', 'KCAL (4P + 4C + 9F)')}
            </div>
            <div className="font-tech text-[10px] text-[#666666] mt-0.5">
              {tr('Tippen zum Überschreiben', 'Tap number to override')}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {kcalOverride !== null && (
              <button
                type="button"
                aria-label={tr('Automatisch berechnen', 'Reset to auto')}
                onClick={() => {
                  playUiTick()
                  setKcalOverride(null)
                }}
                className="touch-btn w-7 h-7 rounded-full bg-[#1F1F1F] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC]"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <div className="flex items-baseline gap-1 px-2.5 py-1 rounded-xl bg-[#000000] border border-white/[0.14]">
              <input
                id="quick-macro-kcal"
                type="text"
                inputMode="numeric"
                value={kcalOverride !== null ? kcalOverride : String(autoKcal)}
                onChange={(e) =>
                  setKcalOverride(e.target.value.replace(/[^0-9]/g, '').slice(0, 5))
                }
                aria-label="Kcal"
                className="w-14 bg-transparent text-right font-tech text-base font-bold text-[#FFFFFF] focus:outline-none"
              />
              <span className="font-tech text-[10px] text-[#8E8E8E]">kcal</span>
            </div>
          </div>
        </div>

        {/* 1-Tap Log Button */}
        <button
          id="quick-macro-log-btn"
          type="button"
          disabled={!canLog}
          onClick={handleConfirm}
          className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2"
        >
          <Check className="w-4 h-4" strokeWidth={2.6} />
          <span>{tr('LOGGEN', 'LOG')}</span>
        </button>
      </div>
    </div>
  )
}
