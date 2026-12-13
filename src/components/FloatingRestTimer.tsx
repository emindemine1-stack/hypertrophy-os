import { ArrowRight, Pause, Play, SkipForward } from 'lucide-react'
import { formatClock } from '../utils/hypertrophyEngine'

export interface ActiveRestState {
  exerciseName: string
  totalSeconds: number
  remainingSeconds: number
  endAt: number
  paused: boolean
  isSupersetTransition: boolean
  nextTargetHint: string | null
}

interface FloatingRestTimerProps {
  timer: ActiveRestState
  onAdjust: (deltaSec: number) => void
  onTogglePause: () => void
  onSkip: () => void
}

export function FloatingRestTimer({
  timer,
  onAdjust,
  onTogglePause,
  onSkip,
}: FloatingRestTimerProps) {
  const segments = 14
  const ratio =
    timer.totalSeconds > 0 ? Math.max(0, Math.min(1, timer.remainingSeconds / timer.totalSeconds)) : 0
  const lit = Math.ceil(ratio * segments)

  return (
    <div className="fixed inset-x-0 bottom-[78px] z-40 flex justify-center px-3 pointer-events-none">
      <div
        role="region"
        aria-label="Rest-Timer"
        className="w-full max-w-md pointer-events-auto rounded-[28px] bg-[#111111]/96 backdrop-blur-xl border border-white/[0.2] shadow-[0_18px_40px_rgba(0,0,0,0.9)] p-3.5 space-y-2 animate-sheet"
      >
        {/* Segmented LED progress strip */}
        {!timer.isSupersetTransition && (
          <div className="flex items-center gap-1">
            {Array.from({ length: segments }, (_, i) => (
              <span
                key={i}
                className={`h-1 flex-1 rounded-full ${
                  i < lit ? (timer.paused ? 'bg-[#8E8E8E]' : 'bg-[#D71921]') : 'bg-white/[0.12]'
                }`}
              />
            ))}
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-tech text-[11px] text-[#8E8E8E] truncate uppercase">
              {timer.isSupersetTransition
                ? 'SUPERSATZ // 0:00 PAUSE'
                : `PAUSE // ${timer.exerciseName}`}
            </div>
            <div className="flex items-baseline gap-2 mt-0.5">
              <span
                id="floating-rest-clock"
                className={`font-tech text-2xl font-bold leading-none ${
                  timer.isSupersetTransition || (timer.remainingSeconds <= 5 && !timer.paused)
                    ? 'text-[#D71921]'
                    : 'text-[#FFFFFF]'
                }`}
              >
                {timer.isSupersetTransition ? '00:00' : formatClock(timer.remainingSeconds)}
              </span>
              {timer.isSupersetTransition && (
                <span className="inline-flex items-center gap-1 font-tech text-xs font-bold text-[#FFFFFF]">
                  <ArrowRight className="w-3.5 h-3.5 text-[#D71921]" />
                  WEITER ZU A2
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!timer.isSupersetTransition && (
              <>
                <button
                  type="button"
                  onClick={() => onAdjust(-15)}
                  className="touch-btn h-10 px-2.5 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-xs font-bold text-[#FFFFFF]"
                >
                  -15
                </button>
                <button
                  type="button"
                  onClick={() => onAdjust(30)}
                  className="touch-btn h-10 px-2.5 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-xs font-bold text-[#FFFFFF]"
                >
                  +30
                </button>
                <button
                  type="button"
                  onClick={onTogglePause}
                  aria-label={timer.paused ? 'Fortsetzen' : 'Pausieren'}
                  className="touch-btn w-10 h-10 rounded-full bg-[#1C1C1C] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF]"
                >
                  {timer.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onSkip}
              aria-label="Timer schließen"
              className="touch-btn h-10 px-3 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold flex items-center gap-1"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Next Target Weight Hint */}
        {timer.nextTargetHint && (
          <div className="pt-1.5 border-t border-dashed border-white/[0.12] flex items-center justify-between font-tech text-xs">
            <span className="text-[#7D7D7D]">NÄCHSTES ZIEL //</span>
            <span className="font-bold text-[#FFFFFF] truncate ml-2">{timer.nextTargetHint}</span>
          </div>
        )}
      </div>
    </div>
  )
}
