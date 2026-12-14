import { Check, Copy, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodLogEntry, MealSlot } from '../types/nutrition'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface CopyYesterdayModalProps {
  yesterdayLogs: FoodLogEntry[]
  onConfirm: (selectedEntries: FoodLogEntry[]) => void
  onClose: () => void
}

const SLOT_ORDER: MealSlot[] = ['fruehstueck', 'mittag', 'abend', 'snack', 'intra_workout']

export function CopyYesterdayModal({
  yesterdayLogs,
  onConfirm,
  onClose,
}: CopyYesterdayModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()

  // All yesterday's entries pre-selected by default
  const [selectedIds, setSelectedIds] = useState<Set<string>>(
    () => new Set(yesterdayLogs.map((e) => e.id))
  )
  const [activeSlotFilter, setActiveSlotFilter] = useState<MealSlot | 'all'>('all')

  const slotLabel = (slot: MealSlot): string => {
    switch (slot) {
      case 'fruehstueck':
        return tr('Frühstück', 'Breakfast')
      case 'mittag':
        return tr('Mittag', 'Lunch')
      case 'abend':
        return tr('Abend', 'Dinner')
      case 'intra_workout':
        return 'Intra'
      default:
        return 'Snack'
    }
  }

  const availableSlots = useMemo(() => {
    const present = new Set(yesterdayLogs.map((e) => e.meal_slot))
    return SLOT_ORDER.filter((s) => present.has(s))
  }, [yesterdayLogs])

  const handleSelectSlot = (slot: MealSlot | 'all') => {
    playUiTick()
    setActiveSlotFilter(slot)
    if (slot === 'all') {
      setSelectedIds(new Set(yesterdayLogs.map((e) => e.id)))
    } else {
      setSelectedIds(new Set(yesterdayLogs.filter((e) => e.meal_slot === slot).map((e) => e.id)))
    }
  }

  const toggleEntry = (id: string) => {
    playUiTick()
    setSelectedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  const selectedEntries = useMemo(
    () => yesterdayLogs.filter((e) => selectedIds.has(e.id)),
    [yesterdayLogs, selectedIds]
  )

  const totals = useMemo(
    () =>
      selectedEntries.reduce(
        (acc, e) => ({
          kcal: acc.kcal + Math.round(e.computed_nutrients.kcal),
          p: Math.round((acc.p + e.computed_nutrients.protein_g) * 10) / 10,
          c: Math.round((acc.c + e.computed_nutrients.carbs_g) * 10) / 10,
          f: Math.round((acc.f + e.computed_nutrients.fat_g) * 10) / 10,
        }),
        { kcal: 0, p: 0, c: 0, f: 0 }
      ),
    [selectedEntries]
  )

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Gestern kopieren', 'Copy Yesterday')}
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
            <div className="font-tech text-[10px] tracking-[0.14em] text-[#9E9E9E] uppercase flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#D71921]" />
              <Copy className="w-3 h-3 text-[#FFFFFF]" />
              <span>{tr('GESTERN KOPIEREN', 'COPY YESTERDAY')}</span>
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5">
              {tr('Mahlzeiten übernehmen', 'Clone yesterday’s meals')}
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

        {/* Meal Slot Quick-Select Chips */}
        {availableSlots.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => handleSelectSlot('all')}
              className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold border whitespace-nowrap ${
                activeSlotFilter === 'all'
                  ? 'bg-[#D71921]/18 border-[#D71921] text-[#FFFFFF]'
                  : 'bg-[#121212] border-white/[0.12] text-[#9E9E9E]'
              }`}
            >
              {tr('Alle', 'All')} ({yesterdayLogs.length})
            </button>
            {availableSlots.map((slot) => {
              const count = yesterdayLogs.filter((e) => e.meal_slot === slot).length
              return (
                <button
                  key={slot}
                  type="button"
                  onClick={() => handleSelectSlot(slot)}
                  className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold border whitespace-nowrap ${
                    activeSlotFilter === slot
                      ? 'bg-[#D71921]/18 border-[#D71921] text-[#FFFFFF]'
                      : 'bg-[#121212] border-white/[0.12] text-[#9E9E9E]'
                  }`}
                >
                  {slotLabel(slot)} ({count})
                </button>
              )
            })}
          </div>
        )}

        {/* Multi-Select Checklist */}
        <div className="overflow-y-auto space-y-1.5 flex-1 min-h-0 pr-0.5">
          {yesterdayLogs.map((entry) => {
            const checked = selectedIds.has(entry.id)
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() => toggleEntry(entry.id)}
                className={`touch-btn w-full text-left px-3 py-2.5 rounded-2xl border flex items-center gap-2.5 ${
                  checked
                    ? 'bg-[#161616] border-white/[0.2]'
                    : 'bg-[#0B0B0B] border-white/[0.07] opacity-55'
                }`}
              >
                <span
                  className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                    checked
                      ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                      : 'bg-transparent border-white/[0.25]'
                  }`}
                >
                  {checked && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#FFFFFF] truncate">
                      {entry.name}
                    </span>
                    <span className="font-tech text-[9px] px-1.5 py-0.5 rounded bg-white/[0.08] text-[#9E9E9E] shrink-0 uppercase">
                      {slotLabel(entry.meal_slot)}
                    </span>
                  </div>
                  <div className="font-tech text-[10px] text-[#8E8E8E] mt-0.5">
                    {entry.display_amount ?? `${entry.grams}g`} · {entry.computed_nutrients.kcal}{' '}
                    kcal · P{entry.computed_nutrients.protein_g} · C
                    {entry.computed_nutrients.carbs_g} · F{entry.computed_nutrients.fat_g}
                  </div>
                </div>
              </button>
            )
          })}
        </div>

        {/* Summary & 1-Tap Copy Selected */}
        <div className="pt-2 n-divider space-y-2.5">
          <div className="flex items-center justify-between font-tech text-xs px-1">
            <span className="text-[#8E8E8E]">
              {tr('AUSWAHL', 'SELECTED')} ({selectedEntries.length})
            </span>
            <span className="text-[#FFFFFF] font-bold">
              {totals.kcal} kcal · P {totals.p}g · C {totals.c}g · F {totals.f}g
            </span>
          </div>

          <button
            id="copy-yesterday-confirm-btn"
            type="button"
            disabled={selectedEntries.length === 0}
            onClick={() => {
              playSetComplete()
              onConfirm(selectedEntries)
            }}
            className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-xs font-bold tracking-[0.14em] uppercase flex items-center justify-center gap-2"
          >
            <Copy className="w-4 h-4" />
            <span>{tr('AUSWAHL KOPIEREN', 'COPY SELECTED')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
