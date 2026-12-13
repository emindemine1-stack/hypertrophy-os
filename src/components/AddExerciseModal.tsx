import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMuscle } from '../i18n/translations'
import type { Exercise, MuscleGroup } from '../types/hypertrophy'
import { useVisualViewport } from '../utils/useVisualViewport'

const ALL_MUSCLES: MuscleGroup[] = [
  'Brust',
  'Rücken',
  'Schultern (Vorne)',
  'Schultern (Seite)',
  'Schultern (Hinten)',
  'Bizeps',
  'Trizeps',
  'Quads',
  'Hamstrings',
  'Glutes',
  'Waden',
  'Core',
]

interface AddExerciseModalProps {
  title?: string
  showTargets?: boolean
  exercises: Exercise[]
  onSelectExisting: (
    exerciseId: string,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onCreateCustom: (
    exercise: Exercise,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onClose: () => void
}

export function AddExerciseModal({
  title,
  showTargets = true,
  exercises,
  onSelectExisting,
  onCreateCustom,
  onClose,
}: AddExerciseModalProps) {
  const { lang, tr } = useLanguage()
  const vp = useVisualViewport()
  const [mode, setMode] = useState<'custom' | 'library'>('custom')
  const [query, setQuery] = useState('')
  const [sets, setSets] = useState(3)
  const [repsMinText, setRepsMinText] = useState('8')
  const [repsMaxText, setRepsMaxText] = useState('12')
  const [restSec, setRestSec] = useState(120)

  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Brust')

  const getParsedReps = () => {
    const rMin = Math.max(1, Number(repsMinText) || 8)
    const rMax = Math.max(rMin, Number(repsMaxText) || rMin)
    return { rMin, rMax }
  }

  const filtered = exercises.filter((ex) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      ex.name.toLowerCase().includes(q) ||
      ex.primary_muscle.toLowerCase().includes(q) ||
      translateMuscle(ex.primary_muscle, lang).toLowerCase().includes(q)
    )
  })

  const handleCreate = () => {
    const trimmed = customName.trim()
    if (!trimmed) return
    const { rMin, rMax } = getParsedReps()
    const newEx: Exercise = {
      id: `ex_custom_${Date.now().toString(36)}`,
      name: trimmed,
      category: 'compound',
      primary_muscle: customMuscle,
      secondary_muscles: [],
      default_rest_sec: restSec,
      tempo: '',
      grip_note: '',
      cues: [],
      video_url: '',
      video_timestamp_sec: 0,
      substitutions: [],
    }
    onCreateCustom(newEx, sets, rMin, rMax, restSec)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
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
        className="w-full max-w-md n-card flex flex-col max-h-full overflow-hidden animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Fixed Modal Header */}
        <div className="p-4 pb-3 space-y-3 shrink-0 border-b border-white/[0.08]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-bold text-[#FFFFFF]">
              {title ?? tr('Übung hinzufügen', 'Add exercise')}
            </h2>
            <button
              type="button"
              aria-label={tr('Schließen', 'Close')}
              onClick={onClose}
              className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.12]">
            <button
              type="button"
              onClick={() => setMode('custom')}
              className={`touch-btn h-9 rounded-full text-xs font-semibold ${
                mode === 'custom' ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#9E9E9E]'
              }`}
            >
              {tr('Manuell anlegen', 'Create custom')}
            </button>
            <button
              type="button"
              onClick={() => setMode('library')}
              className={`touch-btn h-9 rounded-full text-xs font-semibold ${
                mode === 'library' ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#9E9E9E]'
              }`}
            >
              {tr('Bibliothek', 'Library')}
            </button>
          </div>
        </div>

        {/* Scrollable Body — Primary Input Always First (Never Hidden Behind Keyboard!) */}
        <div className="p-4 pt-3 space-y-3 overflow-y-auto flex-1 min-h-0 overscroll-contain">
          {mode === 'custom' ? (
            <>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreate()
                }}
                placeholder={tr(
                  'Übungsname (z. B. Bankdrücken, Latzug)',
                  'Exercise name (e.g. Bench Press, Lat Pulldown)'
                )}
                className="w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.18] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />

              <select
                value={customMuscle}
                onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
                className="w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF]"
              >
                {ALL_MUSCLES.map((m) => (
                  <option key={m} value={m}>
                    {tr('Muskelgruppe', 'Muscle group')}: {translateMuscle(m, lang)}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <div className="relative">
              <Search className="w-4 h-4 text-[#7D7D7D] absolute left-3.5 top-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={tr('Übung oder Muskel suchen…', 'Search exercise or muscle…')}
                className="w-full h-10 pl-10 pr-4 rounded-full bg-[#000000] border border-white/[0.18] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />
            </div>
          )}

          {showTargets && (
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="n-card-soft p-2 space-y-1">
                <div className="text-[10px] font-medium text-[#8E8E8E]">{tr('Sätze', 'Sets')}</div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setSets((s) => Math.max(1, s - 1))}
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                  >
                    −
                  </button>
                  <span className="font-tech text-xs font-bold">{sets}</span>
                  <button
                    type="button"
                    onClick={() => setSets((s) => Math.min(10, s + 1))}
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="n-card-soft p-2 space-y-1">
                <div className="text-[10px] font-medium text-[#8E8E8E]">
                  {tr('Ziel-Wdh', 'Target reps')}
                </div>
                <div className="flex items-center justify-center gap-1 font-tech text-xs font-bold">
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={tr('Minimale Wiederholungen', 'Minimum reps')}
                    value={repsMinText}
                    placeholder="8"
                    onChange={(e) => setRepsMinText(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
                    className="w-9 bg-[#000000] rounded-lg text-center py-0.5 text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:ring-1 focus:ring-white/40"
                  />
                  <span>–</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    aria-label={tr('Maximale Wiederholungen', 'Maximum reps')}
                    value={repsMaxText}
                    placeholder="12"
                    onChange={(e) => setRepsMaxText(e.target.value.replace(/[^0-9]/g, '').slice(0, 3))}
                    className="w-9 bg-[#000000] rounded-lg text-center py-0.5 text-xs text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:ring-1 focus:ring-white/40"
                  />
                </div>
              </div>

              <div className="n-card-soft p-2 space-y-1">
                <div className="text-[10px] font-medium text-[#8E8E8E]">{tr('Pause', 'Rest')}</div>
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setRestSec((r) => Math.max(30, r - 30))}
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                  >
                    −
                  </button>
                  <span className="font-tech text-xs font-bold">{restSec}s</span>
                  <button
                    type="button"
                    onClick={() => setRestSec((r) => Math.min(300, r + 30))}
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] text-xs font-bold"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          )}

          {mode === 'library' && (
            <div className="space-y-1.5">
              {filtered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    const { rMin, rMax } = getParsedReps()
                    onSelectExisting(ex.id, sets, rMin, rMax, restSec)
                    onClose()
                  }}
                  className="touch-btn w-full p-3 rounded-2xl bg-[#161616] hover:bg-[#1E1E1E] border border-white/[0.1] flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#FFFFFF] truncate">{ex.name}</div>
                    <div className="text-xs text-[#8E8E8E] mt-0.5">
                      {translateMuscle(ex.primary_muscle, lang)} · {ex.default_rest_sec}s{' '}
                      {tr('Pause', 'rest')}
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-[#FFFFFF] shrink-0" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sticky Submit Footer in Custom Mode (Always Visible Above Keyboard) */}
        {mode === 'custom' && (
          <div className="p-3.5 pt-2.5 border-t border-white/[0.08] shrink-0">
            <button
              type="button"
              onClick={handleCreate}
              disabled={!customName.trim()}
              className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold disabled:opacity-35"
            >
              {tr('Hinzufügen', 'Add')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
