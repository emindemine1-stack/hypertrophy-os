import { Play, RotateCcw, Timer } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { TechniqueType } from '../types/hypertrophy'
import { playDigitalBlip, unlockAudio, vibrateDevice } from '../utils/audioFeedback'

interface InlineIntraTimerProps {
  technique: TechniqueType
  seconds: number
}

export function InlineIntraTimer({ technique, seconds }: InlineIntraTimerProps) {
  const [remaining, setRemaining] = useState(seconds)
  const [running, setRunning] = useState(false)
  const [rounds, setRounds] = useState(0)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      setRemaining((prev) => {
        if (prev <= 1) {
          setRunning(false)
          setRounds((r) => r + 1)
          playDigitalBlip(false)
          vibrateDevice(40)
          return seconds
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [running, seconds])

  const label =
    technique === 'cluster'
      ? `CLUSTER INTRA-REST (${seconds}s)`
      : technique === 'myo_reps'
        ? `MYO-REPS MINI-PAUSE (${seconds}s)`
        : `REST-PAUSE (${seconds}s)`

  return (
    <div className="mt-2 pt-2 border-t border-dashed border-white/[0.12] flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0 font-tech text-[11px] text-[#A3A3A3]">
        <Timer className={`w-3.5 h-3.5 shrink-0 ${running ? 'text-[#D71921]' : 'text-[#7D7D7D]'}`} />
        <span className="truncate">{label}</span>
        {rounds > 0 && (
          <span className="rounded-full bg-white/[0.1] px-1.5 py-0.5 text-[#FFFFFF] shrink-0">
            ×{rounds}
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            unlockAudio()
            if (running) {
              setRunning(false)
            } else {
              setRemaining(seconds)
              setRunning(true)
            }
          }}
          className={`touch-btn h-8 px-3 rounded-full font-tech text-xs font-bold flex items-center gap-1.5 ${
            running
              ? 'bg-[#D71921] text-[#FFFFFF]'
              : 'bg-[#FFFFFF] text-[#000000]'
          }`}
        >
          {!running && <Play className="w-3 h-3 fill-current" />}
          <span>{running ? `${remaining}s` : `${seconds}s START`}</span>
        </button>
        {(running || rounds > 0) && (
          <button
            type="button"
            aria-label="Mini-Timer zurücksetzen"
            onClick={() => {
              setRunning(false)
              setRemaining(seconds)
              setRounds(0)
            }}
            className="touch-btn w-8 h-8 rounded-full bg-[#1C1C1C] text-[#9E9E9E] flex items-center justify-center"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>
    </div>
  )
}
