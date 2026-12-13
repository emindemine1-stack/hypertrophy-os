import { AlertTriangle, X } from 'lucide-react'
import { RPE_SCALE } from '../utils/hypertrophyEngine'

interface RpePickerModalProps {
  exerciseName: string
  isLastSet: boolean
  isDeload: boolean
  currentRpe: number | null
  onSelect: (rpe: number) => void
  onClose: () => void
}

export function RpePickerModal({
  exerciseName,
  isLastSet,
  isDeload,
  currentRpe,
  onSelect,
  onClose,
}: RpePickerModalProps) {
  const standardRpes = RPE_SCALE.filter((r) => r.value <= 10)
  const beyondRpes = RPE_SCALE.filter((r) => r.value > 10)

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="RPE auswählen"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-3"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md n-card p-4 space-y-3.5 animate-sheet max-h-[88vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-tech text-xs tracking-[0.14em] text-[#D71921] uppercase">
              {isLastSet ? 'LSRPE // LETZTER ARBEITSSATZ' : 'AUTOREGULIERUNG // RPE 6–13'}
            </div>
            <h2 className="text-base font-bold text-[#FFFFFF] mt-0.5">{exerciseName}</h2>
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

        {isDeload && (
          <div className="rounded-2xl bg-[#1A0809] border border-[#D71921] p-3 flex items-start gap-2 text-xs text-[#FFFFFF]">
            <AlertTriangle className="w-4 h-4 text-[#D71921] mt-0.5 shrink-0" />
            <span>
              <strong>Deload-Modus aktiv:</strong> Vermeide Sätze bis zum Muskelversagen (RPE ≥ 9,5).
              Zielbereich: RPE 6,5–7,5.
            </span>
          </div>
        )}

        {/* 6.0 - 10.0 Clean Failure Scale */}
        <div className="space-y-1.5">
          <div className="font-tech text-[11px] tracking-wider text-[#8E8E8E] uppercase">
            6.0 – 10.0 // BIS ZUM SAUBEREN MUSKELVERSAGEN
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {standardRpes.map((opt) => {
              const selected = currentRpe === opt.value
              const deloadWarn = isDeload && opt.value >= 9.5
              return (
                <button
                  key={opt.value}
                  id={`rpe-option-${opt.label}`}
                  type="button"
                  onClick={() => onSelect(opt.value)}
                  className={`touch-btn w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left ${
                    selected
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : deloadWarn
                        ? 'bg-[#1A0809] border-[#D71921]/60 text-[#FFFFFF]'
                        : 'bg-[#161616] border-white/[0.1] text-[#FFFFFF] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-tech text-sm font-bold w-9 shrink-0">{opt.label}</span>
                    <span
                      className={`text-xs truncate ${
                        selected ? 'text-black/80' : 'text-[#A3A3A3]'
                      }`}
                    >
                      {opt.description}
                    </span>
                  </div>
                  <span
                    className={`font-tech text-[11px] font-bold shrink-0 px-2 py-0.5 rounded-full ${
                      selected
                        ? 'bg-black text-white'
                        : opt.zone === 'failure'
                          ? 'bg-[#D71921]/20 text-[#D71921]'
                          : 'bg-white/[0.08] text-[#CCCCCC]'
                    }`}
                  >
                    {opt.short}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* 11.0 - 13.0 Beyond Failure Scale */}
        <div className="space-y-1.5 pt-2 n-divider">
          <div className="font-tech text-[11px] tracking-wider text-[#D71921] uppercase">
            11.0 – 13.0 // INTENSITÄTSTECHNIKEN ÜBER VERSAGEN
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {beyondRpes.map((opt) => {
              const selected = currentRpe === opt.value
              return (
                <button
                  key={opt.value}
                  id={`rpe-option-${opt.label}`}
                  type="button"
                  onClick={() => onSelect(opt.value)}
                  className={`touch-btn w-full px-3.5 py-2.5 rounded-2xl border flex items-center justify-between gap-3 text-left ${
                    selected
                      ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                      : 'bg-[#160B0C] border-[#D71921]/35 text-[#FFFFFF] hover:border-[#D71921]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-tech text-sm font-bold w-9 shrink-0 text-[#D71921] data-[sel=true]:text-white" data-sel={selected}>
                      {opt.label}
                    </span>
                    <span className="text-xs text-[#CCCCCC] truncate">{opt.description}</span>
                  </div>
                  <span className="font-tech text-[11px] font-bold shrink-0 px-2 py-0.5 rounded-full bg-[#D71921]/25 text-[#FFFFFF]">
                    {opt.short}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}
