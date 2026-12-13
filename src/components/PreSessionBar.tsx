import { AlertTriangle, CheckCircle2, Flame, Pause, Play, RotateCcw } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ReadinessCheck } from '../types/hypertrophy'
import { playDigitalBlip, unlockAudio, vibrateDevice } from '../utils/audioFeedback'
import { evaluateReadiness, formatClock } from '../utils/hypertrophyEngine'

interface PreSessionBarProps {
  readiness: ReadinessCheck | null
  sustainedDeficitKcal?: number
  onChangeReadiness: (next: ReadinessCheck) => void
}

const WARMUP_PRESETS_MIN = [10, 15, 20]

export function PreSessionBar({
  readiness,
  sustainedDeficitKcal = 0,
  onChangeReadiness,
}: PreSessionBarProps) {
  const current: ReadinessCheck = readiness ?? {
    id: 'rd_active',
    timestamp: 0,
    sleep_cycles: 5,
    soreness_level: 1,
    joint_pain_flag: false,
  }

  const [warmupOpen, setWarmupOpen] = useState(false)
  const [warmupDurationMin, setWarmupDurationMin] = useState(10)
  const [warmupRemainingSec, setWarmupRemainingSec] = useState(10 * 60)
  const [warmupRunning, setWarmupRunning] = useState(false)

  useEffect(() => {
    if (!warmupRunning) return
    const id = window.setInterval(() => {
      setWarmupRemainingSec((prev) => {
        if (prev <= 1) {
          setWarmupRunning(false)
          playDigitalBlip(true)
          vibrateDevice([200, 100, 200])
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(id)
  }, [warmupRunning])

  const evaluation = evaluateReadiness(readiness)

  const patch = (partial: Partial<ReadinessCheck>) => {
    onChangeReadiness({
      ...current,
      ...partial,
      timestamp: Date.now(),
    })
  }

  const selectWarmupMinutes = (mins: number) => {
    setWarmupDurationMin(mins)
    setWarmupRemainingSec(mins * 60)
    setWarmupRunning(false)
  }

  return (
    <section aria-label="Pre-Session Readiness & Warm-up" className="n-card p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="font-tech text-xs tracking-[0.14em] text-[#8E8E8E] uppercase">
          PRE-SESSION // 3-TAP READINESS
        </div>
        <button
          id="toggle-warmup-timer-btn"
          type="button"
          onClick={() => setWarmupOpen((v) => !v)}
          className={`touch-btn px-3 py-1 rounded-full font-tech text-xs font-bold border flex items-center gap-1.5 ${
            warmupRunning
              ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
              : 'bg-[#1A1A1A] border-white/[0.14] text-[#CCCCCC]'
          }`}
        >
          <Flame className="w-3.5 h-3.5" />
          <span>{warmupRunning ? formatClock(warmupRemainingSec) : 'WARM-UP'}</span>
        </button>
      </div>

      {/* 3-Tap Readiness Row */}
      <div className="grid grid-cols-3 gap-2">
        {/* Tap 1: Sleep Cycles */}
        <button
          id="readiness-sleep-btn"
          type="button"
          onClick={() => {
            const next: 3 | 4 | 5 =
              current.sleep_cycles === 5 ? 4 : current.sleep_cycles === 4 ? 3 : 5
            patch({ sleep_cycles: next })
          }}
          className={`touch-btn rounded-2xl p-2.5 text-left border ${
            readiness && current.sleep_cycles <= 3
              ? 'bg-[#1A0809] border-[#D71921]/70'
              : 'bg-[#161616] border-white/[0.1]'
          }`}
        >
          <div className="font-tech text-[10px] tracking-wider text-[#7D7D7D]">SCHLAF</div>
          <div className="font-tech text-sm font-bold text-[#FFFFFF] mt-0.5">
            {current.sleep_cycles === 5
              ? '5+ ZYK'
              : current.sleep_cycles === 4
                ? '4 ZYK'
                : '≤3 ZYK'}
          </div>
          <div className="text-[11px] text-[#8E8E8E]">
            {current.sleep_cycles === 5 ? '7,5h+' : current.sleep_cycles === 4 ? '6,0h' : '≤4,5h'}
          </div>
        </button>

        {/* Tap 2: Soreness */}
        <button
          id="readiness-soreness-btn"
          type="button"
          onClick={() => {
            const next: 1 | 2 | 3 =
              current.soreness_level === 1 ? 2 : current.soreness_level === 2 ? 3 : 1
            patch({ soreness_level: next })
          }}
          className={`touch-btn rounded-2xl p-2.5 text-left border ${
            readiness && current.soreness_level === 3
              ? 'bg-[#1A0809] border-[#D71921]/70'
              : 'bg-[#161616] border-white/[0.1]'
          }`}
        >
          <div className="font-tech text-[10px] tracking-wider text-[#7D7D7D]">KATER</div>
          <div className="font-tech text-sm font-bold text-[#FFFFFF] mt-0.5">
            {current.soreness_level === 1
              ? 'FRISCH'
              : current.soreness_level === 2
                ? 'LEICHT'
                : 'STARK'}
          </div>
          <div className="text-[11px] text-[#8E8E8E]">Stufe {current.soreness_level}/3</div>
        </button>

        {/* Tap 3: Joint Pain / ROM */}
        <button
          id="readiness-joint-btn"
          type="button"
          onClick={() => patch({ joint_pain_flag: !current.joint_pain_flag })}
          className={`touch-btn rounded-2xl p-2.5 text-left border ${
            current.joint_pain_flag
              ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
              : 'bg-[#161616] border-white/[0.1]'
          }`}
        >
          <div
            className={`font-tech text-[10px] tracking-wider ${
              current.joint_pain_flag ? 'text-white/80' : 'text-[#7D7D7D]'
            }`}
          >
            GELENK/ROM
          </div>
          <div className="font-tech text-sm font-bold mt-0.5">
            {current.joint_pain_flag ? 'SCHMERZ' : 'FREI'}
          </div>
          <div
            className={`text-[11px] ${
              current.joint_pain_flag ? 'text-white/90' : 'text-[#8E8E8E]'
            }`}
          >
            {current.joint_pain_flag ? 'ROM limit.' : 'Volle ROM'}
          </div>
        </button>
      </div>

      {/* Reactive Readiness Evaluation */}
      {evaluation && (
        <div
          className={`rounded-2xl p-3 flex items-start gap-2.5 text-xs border animate-pop ${
            evaluation.severity === 'warning'
              ? 'bg-[#1A0809] border-[#D71921] text-[#FFFFFF]'
              : evaluation.severity === 'caution'
                ? 'bg-[#1A160B] border-amber-500/45 text-[#F4F5F7]'
                : 'bg-[#161616] border-white/[0.12] text-[#D4D4D4]'
          }`}
        >
          {evaluation.severity === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-[#FFFFFF] mt-0.5 shrink-0" />
          ) : (
            <AlertTriangle
              className={`w-4 h-4 mt-0.5 shrink-0 ${
                evaluation.severity === 'warning' ? 'text-[#D71921]' : 'text-amber-400'
              }`}
            />
          )}
          <div className="space-y-0.5">
            <div className="font-semibold">{evaluation.title}</div>
            <p className="text-[#A3A3A3] leading-relaxed">{evaluation.recommendation}</p>
          </div>
        </div>
      )}

      {/* Gentle Non-Shaming Calorie Deficit Recovery Note */}
      {sustainedDeficitKcal >= 450 && (
        <div className="rounded-2xl bg-[#161616] border border-dashed border-white/[0.18] px-3 py-2 text-[11px] text-[#CCCCCC] leading-relaxed">
          <span className="font-tech text-[#FFFFFF] font-bold mr-1.5">ERHOLUNG //</span>
          Anhaltendes Kaloriendefizit (~{sustainedDeficitKcal} kcal/Tag) kann die Regeneration
          leicht verlangsamen — Warm-up sauber ausführen & Ziel-RPE einhalten.
        </div>
      )}

      {/* Optional Warm-up Timer (10-20 Min) */}
      {warmupOpen && (
        <div className="pt-2.5 n-divider flex items-center justify-between gap-2 animate-pop">
          <div className="flex items-center gap-1">
            {WARMUP_PRESETS_MIN.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => selectWarmupMinutes(m)}
                className={`touch-btn px-2.5 py-1.5 rounded-full font-tech text-xs font-bold border ${
                  warmupDurationMin === m
                    ? 'bg-[#FFFFFF] text-[#000000] border-[#FFFFFF]'
                    : 'bg-[#1A1A1A] text-[#9E9E9E] border-white/[0.12]'
                }`}
              >
                {m}M
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-tech text-sm font-bold text-[#FFFFFF] px-1">
              {formatClock(warmupRemainingSec)}
            </span>
            <button
              type="button"
              onClick={() => {
                unlockAudio()
                setWarmupRunning((r) => !r)
              }}
              aria-label={warmupRunning ? 'Warm-up pausieren' : 'Warm-up starten'}
              className="touch-btn w-9 h-9 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center"
            >
              {warmupRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              onClick={() => {
                setWarmupRunning(false)
                setWarmupRemainingSec(warmupDurationMin * 60)
              }}
              aria-label="Warm-up zurücksetzen"
              className="touch-btn w-9 h-9 rounded-full bg-[#1C1C1C] text-[#CCCCCC] flex items-center justify-center"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
