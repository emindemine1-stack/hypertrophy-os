import { Plus, Search, X } from 'lucide-react'
import { useState } from 'react'
import type { Exercise, MuscleGroup } from '../types/hypertrophy'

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
  title = 'Übung hinzufügen',
  showTargets = true,
  exercises,
  onSelectExisting,
  onCreateCustom,
  onClose,
}: AddExerciseModalProps) {
  const [mode, setMode] = useState<'custom' | 'library'>('custom')
  const [query, setQuery] = useState('')
  const [sets, setSets] = useState(3)
  const [repsMin, setRepsMin] = useState(8)
  const [repsMax, setRepsMax] = useState(12)
  const [restSec, setRestSec] = useState(120)

  const [customName, setCustomName] = useState('')
  const [customMuscle, setCustomMuscle] = useState<MuscleGroup>('Brust')

  const filtered = exercises.filter((ex) => {
    const q = query.trim().toLowerCase()
    if (!q) return true
    return (
      ex.name.toLowerCase().includes(q) || ex.primary_muscle.toLowerCase().includes(q)
    )
  })

  const handleCreate = () => {
    const trimmed = customName.trim()
    if (!trimmed) return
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
    onCreateCustom(newEx, sets, repsMin, repsMax, restSec)
    onClose()
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md n-card p-4 space-y-3.5 animate-sheet max-h-[86vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-[#FFFFFF]">{title}</h2>
          <button
            type="button"
            aria-label="Schließen"
            onClick={onClose}
            className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switch: Manual first, Library optional */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-full bg-[#000000] border border-white/[0.12]">
          <button
            type="button"
            onClick={() => setMode('custom')}
            className={`touch-btn h-9 rounded-full text-xs font-semibold ${
              mode === 'custom' ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#9E9E9E]'
            }`}
          >
            Manuell anlegen
          </button>
          <button
            type="button"
            onClick={() => setMode('library')}
            className={`touch-btn h-9 rounded-full text-xs font-semibold ${
              mode === 'library' ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#9E9E9E]'
            }`}
          >
            Bibliothek
          </button>
        </div>

        {/* Target Sets, Reps, Rest */}
        {showTargets && (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="n-card-soft p-2 space-y-1">
              <div className="text-[10px] font-medium text-[#8E8E8E]">Sätze</div>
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
              <div className="text-[10px] font-medium text-[#8E8E8E]">Ziel-Wdh</div>
              <div className="flex items-center justify-center gap-1 font-tech text-xs font-bold">
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Minimale Wiederholungen"
                  value={repsMin}
                  onChange={(e) =>
                    setRepsMin(Math.max(1, Number(e.target.value.replace(/[^0-9]/g, '')) || 6))
                  }
                  className="w-8 bg-[#000000] rounded-lg text-center py-0.5 text-xs text-[#FFFFFF]"
                />
                <span>–</span>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label="Maximale Wiederholungen"
                  value={repsMax}
                  onChange={(e) =>
                    setRepsMax(Math.max(1, Number(e.target.value.replace(/[^0-9]/g, '')) || 10))
                  }
                  className="w-8 bg-[#000000] rounded-lg text-center py-0.5 text-xs text-[#FFFFFF]"
                />
              </div>
            </div>

            <div className="n-card-soft p-2 space-y-1">
              <div className="text-[10px] font-medium text-[#8E8E8E]">Pause</div>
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

        {mode === 'custom' ? (
          <div className="space-y-2.5">
            <input
              type="text"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate()
              }}
              placeholder="Übungsname (z. B. Bankdrücken, Latzug)"
              autoFocus
              className="w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
            />
            <select
              value={customMuscle}
              onChange={(e) => setCustomMuscle(e.target.value as MuscleGroup)}
              className="w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF]"
            >
              {ALL_MUSCLES.map((m) => (
                <option key={m} value={m}>
                  Muskelgruppe: {m}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCreate}
              disabled={!customName.trim()}
              className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold disabled:opacity-35"
            >
              Hinzufügen
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-[#7D7D7D] absolute left-3.5 top-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Übung oder Muskel suchen…"
                className="w-full h-10 pl-10 pr-4 rounded-full bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />
            </div>

            <div className="space-y-1.5 max-h-60 overflow-y-auto">
              {filtered.map((ex) => (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => {
                    onSelectExisting(ex.id, sets, repsMin, repsMax, restSec)
                    onClose()
                  }}
                  className="touch-btn w-full p-3 rounded-2xl bg-[#161616] hover:bg-[#1E1E1E] border border-white/[0.1] flex items-center justify-between gap-2 text-left"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#FFFFFF] truncate">{ex.name}</div>
                    <div className="text-xs text-[#8E8E8E] mt-0.5">
                      {ex.primary_muscle} · {ex.default_rest_sec}s Pause
                    </div>
                  </div>
                  <Plus className="w-4 h-4 text-[#FFFFFF] shrink-0" />
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
