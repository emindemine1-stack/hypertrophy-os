import { Pause, Play, SkipForward } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import { formatClock } from '../utils/hypertrophyEngine'

export interface ActiveRestState {
  exerciseName: string
  totalSeconds: number
  remainingSeconds: number
  endAt: number
  paused: boolean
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
  const { tr } = useLanguage()
  const segments = 14
  const ratio =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(1, timer.remainingSeconds / timer.totalSeconds))
      : 0
  const lit = Math.ceil(ratio * segments)

  return (
    <div className="fixed inset-x-0 bottom-[78px] z-40 flex justify-center px-3 pointer-events-none">
      <div
        role="region"
        aria-label={tr('Pausen-Timer', 'Rest timer')}
        className="w-full max-w-md pointer-events-auto rounded-[24px] bg-[#111111]/95 backdrop-blur-xl border border-white/[0.18] shadow-[0_16px_36px_rgba(0,0,0,0.9)] p-3 space-y-2 animate-sheet"
      >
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

        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#8E8E8E] truncate">
              {tr('Pause', 'Rest')} · {timer.exerciseName}
            </div>
            <div
              id="floating-rest-clock"
              className={`font-tech text-2xl font-bold leading-none mt-0.5 ${
                timer.remainingSeconds <= 5 && !timer.paused ? 'text-[#D71921]' : 'text-[#FFFFFF]'
              }`}
            >
              {formatClock(timer.remainingSeconds)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onAdjust(-15)}
              className="touch-btn h-9 px-2.5 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-xs font-bold text-[#FFFFFF]"
            >
              -15s
            </button>
            <button
              type="button"
              onClick={() => onAdjust(30)}
              className="touch-btn h-9 px-2.5 rounded-full bg-[#1C1C1C] border border-white/[0.12] font-tech text-xs font-bold text-[#FFFFFF]"
            >
              +30s
            </button>
            <button
              type="button"
              onClick={onTogglePause}
              aria-label={timer.paused ? tr('Fortsetzen', 'Resume') : tr('Pausieren', 'Pause')}
              className="touch-btn w-9 h-9 rounded-full bg-[#1C1C1C] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF]"
            >
              {timer.paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onSkip}
              aria-label={tr('Timer schließen', 'Close timer')}
              className="touch-btn h-9 px-3 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold flex items-center justify-center"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
