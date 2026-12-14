import { Check, Minus, Pill, Plus, Search, Trash2, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { FoodItem, FoodLogEntry } from '../types/nutrition'
import {
  createSuppStackItemFromFood,
  rescaleSuppStackItem,
  sumSuppStack,
  type SuppStackItem,
} from '../utils/dailySuppStack'
import { searchLocalFoods } from '../utils/foodWaterfall'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface SuppStackModalProps {
  initialItems: SuppStackItem[]
  mergedCatalog: FoodItem[]
  foodLogs: FoodLogEntry[]
  onSave: (items: SuppStackItem[]) => void
  onSaveAndLog?: (items: SuppStackItem[]) => void
  onClose: () => void
}

type AddMode = 'search' | 'custom'

function parseNum(raw: string): number {
  const n = Number(raw.replace(',', '.'))
  return Number.isFinite(n) && n >= 0 ? n : 0
}

export function SuppStackModal({
  initialItems,
  mergedCatalog,
  foodLogs,
  onSave,
  onSaveAndLog,
  onClose,
}: SuppStackModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const [items, setItems] = useState<SuppStackItem[]>(initialItems)
  const [addMode, setAddMode] = useState<AddMode>('search')
  const [query, setQuery] = useState('')

  // Custom entry state
  const [customName, setCustomName] = useState('')
  const [customBrand, setCustomBrand] = useState('')
  const [customGrams, setCustomGrams] = useState('30')
  const [customP, setCustomP] = useState('')
  const [customC, setCustomC] = useState('')
  const [customF, setCustomF] = useState('')

  const totals = useMemo(() => sumSuppStack(items), [items])

  const searchHits = useMemo(() => {
    if (query.trim().length < 2) return []
    return searchLocalFoods(query, 15, mergedCatalog, foodLogs)
  }, [query, mergedCatalog, foodLogs])

  const customPNum = parseNum(customP)
  const customCNum = parseNum(customC)
  const customFNum = parseNum(customF)
  const customAutoKcal = Math.round(4 * customPNum + 4 * customCNum + 9 * customFNum)

  const handleAddFromSearch = (food: FoodItem) => {
    playUiTick()
    setItems((prev) => [...prev, createSuppStackItemFromFood(food)])
    setQuery('')
  }

  const handleAddCustom = () => {
    const name = customName.trim()
    if (!name) return
    playUiTick()
    const grams = Math.max(0.1, parseNum(customGrams) || 30)
    const nextItem: SuppStackItem = {
      id: `ss_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      brand: customBrand.trim() || undefined,
      grams: Math.round(grams * 10) / 10,
      kcal: customAutoKcal,
      p: Math.round(customPNum * 10) / 10,
      c: Math.round(customCNum * 10) / 10,
      f: Math.round(customFNum * 10) / 10,
    }
    setItems((prev) => [...prev, nextItem])
    setCustomName('')
    setCustomBrand('')
    setCustomGrams('30')
    setCustomP('')
    setCustomC('')
    setCustomF('')
  }

  const handleAdjustGrams = (id: string, nextGrams: number) => {
    if (!Number.isFinite(nextGrams) || nextGrams <= 0) return
    setItems((prev) =>
      prev.map((item) => (item.id === id ? rescaleSuppStackItem(item, nextGrams) : item))
    )
  }

  const handleRemove = (id: string) => {
    playUiTick()
    setItems((prev) => prev.filter((item) => item.id !== id))
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Daily Supp Stack bearbeiten', 'Edit Daily Supp Stack')}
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
              <Pill className="w-3 h-3 text-[#FFFFFF]" />
              <span>DAILY SUPP STACK</span>
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5">
              {tr('1-Tap Supplement-Stack', '1-Tap Supplement Stack')}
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

        {/* Scrollable body */}
        <div className="overflow-y-auto space-y-3 flex-1 min-h-0 pr-0.5">
          {/* Current Stack Items */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="font-tech text-[10px] tracking-[0.12em] text-[#8E8E8E] uppercase">
                {tr('DEIN STACK', 'YOUR STACK')} ({items.length})
              </span>
              {items.length > 0 && (
                <span className="font-tech text-[10px] text-[#CCCCCC]">
                  {totals.kcal} kcal · P {totals.p}g · C {totals.c}g · F {totals.f}g
                </span>
              )}
            </div>

            {items.length === 0 ? (
              <div className="n-card-soft p-3.5 text-center text-xs text-[#7D7D7D]">
                {tr(
                  'Noch leer — füge unten Whey, Kreatin, Omega-3 oder eigene Einträge hinzu.',
                  'Empty — add whey, creatine, omega-3, or custom items below.'
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="n-card-soft px-3 py-2.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-[#FFFFFF] truncate">{item.name}</div>
                      {item.brand && (
                        <div className="text-[10px] text-[#7D7D7D] truncate">{item.brand}</div>
                      )}
                      <div className="font-tech text-[10px] text-[#8E8E8E] mt-0.5">
                        {item.kcal} kcal · P{item.p} · C{item.c} · F{item.f}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center h-8 rounded-full bg-[#000000] border border-white/[0.14] p-0.5">
                        <button
                          type="button"
                          aria-label={tr('Gramm verringern', 'Decrease grams')}
                          onClick={() => {
                            playUiTick()
                            const step = item.grams <= 10 ? 1 : 5
                            handleAdjustGrams(item.id, Math.max(1, item.grams - step))
                          }}
                          className="touch-btn w-6 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={String(item.grams)}
                          onChange={(e) => {
                            const v = parseNum(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 5))
                            if (v > 0) handleAdjustGrams(item.id, v)
                          }}
                          aria-label={tr('Gramm', 'Grams')}
                          className="w-10 bg-transparent text-center font-tech text-[11px] font-bold text-[#FFFFFF] focus:outline-none"
                        />
                        <span className="font-tech text-[9px] text-[#7D7D7D] pr-1">g</span>
                        <button
                          type="button"
                          aria-label={tr('Gramm erhöhen', 'Increase grams')}
                          onClick={() => {
                            playUiTick()
                            const step = item.grams < 10 ? 1 : 5
                            handleAdjustGrams(item.id, item.grams + step)
                          }}
                          className="touch-btn w-6 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>

                      <button
                        type="button"
                        aria-label={tr('Entfernen', 'Remove')}
                        onClick={() => handleRemove(item.id)}
                        className="touch-btn w-7 h-7 rounded-full bg-[#1E1E1E] flex items-center justify-center text-[#8E8E8E] hover:text-[#FFFFFF]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add to Stack Section */}
          <div className="pt-2 n-divider space-y-2.5">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.12]">
              {(
                [
                  { id: 'search', label: tr('Suche / Verlauf', 'Search / History') },
                  { id: 'custom', label: tr('Eigener Eintrag', 'Custom Entry') },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    playUiTick()
                    setAddMode(tab.id)
                  }}
                  className={`touch-btn h-8 rounded-full font-tech text-[10px] font-bold uppercase tracking-[0.06em] ${
                    addMode === tab.id ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {addMode === 'search' ? (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#7D7D7D] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={tr(
                      'Whey, Kreatin, Vitamin D suchen…',
                      'Search whey, creatine, vitamin D…'
                    )}
                    className="w-full h-9 pl-8 pr-3 rounded-full bg-[#000000] border border-white/[0.16] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>

                {query.trim().length >= 2 && (
                  <div className="max-h-40 overflow-y-auto space-y-1 pr-0.5">
                    {searchHits.length === 0 ? (
                      <div className="text-[11px] text-[#7D7D7D] px-2 py-1.5">
                        {tr(
                          'Kein lokaler Treffer — nutze „Eigener Eintrag“.',
                          'No local match — use "Custom Entry".'
                        )}
                      </div>
                    ) : (
                      searchHits.map((hit) => (
                        <button
                          key={`${hit.source}_${hit.item.id}`}
                          type="button"
                          onClick={() => handleAddFromSearch(hit.item)}
                          className="touch-btn w-full text-left px-2.5 py-2 rounded-xl bg-[#0C0C0C] hover:bg-[#161616] border border-white/[0.08] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold text-[#FFFFFF] truncate">
                              {hit.item.name}
                            </div>
                            {hit.item.brand && (
                              <div className="text-[10px] text-[#7D7D7D] truncate">
                                {hit.item.brand}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-tech text-[10px] text-[#9E9E9E]">
                              P{hit.item.nutrients_per_100g.protein_g} ·{' '}
                              {hit.item.nutrients_per_100g.kcal} kcal/100g
                            </span>
                            <span className="w-6 h-6 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="n-card-soft p-3 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={tr('Name (z. B. Whey Isolate)', 'Name (e.g. Whey Isolate)')}
                    className="h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                  />
                  <input
                    type="text"
                    value={customBrand}
                    onChange={(e) => setCustomBrand(e.target.value)}
                    placeholder={tr('Marke (optional)', 'Brand (optional)')}
                    className="h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {[
                    { label: 'g', value: customGrams, setter: setCustomGrams, placeholder: '30' },
                    { label: 'P (g)', value: customP, setter: setCustomP, placeholder: '24' },
                    { label: 'C (g)', value: customC, setter: setCustomC, placeholder: '2' },
                    { label: 'F (g)', value: customF, setter: setCustomF, placeholder: '1' },
                  ].map((field) => (
                    <label key={field.label} className="space-y-0.5">
                      <span className="block font-tech text-[9px] text-[#8E8E8E] px-1">
                        {field.label}
                      </span>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={field.value}
                        onChange={(e) =>
                          field.setter(e.target.value.replace(/[^0-9.,]/g, '').slice(0, 6))
                        }
                        placeholder={field.placeholder}
                        className="w-full h-9 px-2 rounded-xl bg-[#000000] border border-white/[0.14] font-tech text-xs text-[#FFFFFF] text-center placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                      />
                    </label>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="font-tech text-[11px] text-[#9E9E9E]">
                    ≈ {customAutoKcal} kcal
                  </span>
                  <button
                    type="button"
                    disabled={!customName.trim()}
                    onClick={handleAddCustom}
                    className="touch-btn h-8 px-3.5 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] font-tech text-[10px] font-bold uppercase flex items-center gap-1"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{tr('Hinzufügen', 'Add')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2 n-divider flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              playUiTick()
              onSave(items)
            }}
            className="touch-btn flex-1 h-11 rounded-full bg-[#1A1A1A] border border-white/[0.16] text-[#FFFFFF] font-tech text-xs font-bold tracking-[0.1em] uppercase"
          >
            {tr('Speichern', 'Save')}
          </button>
          {onSaveAndLog && items.length > 0 && (
            <button
              type="button"
              onClick={() => {
                playSetComplete()
                onSaveAndLog(items)
              }}
              className="touch-btn flex-1 h-11 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold tracking-[0.1em] uppercase flex items-center justify-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" strokeWidth={2.6} />
              <span>{tr('Speichern & Loggen', 'Save & Log')}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
