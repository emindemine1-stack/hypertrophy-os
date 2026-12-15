import { Mic, Play, Square, Trash2, Upload, Volume2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import {
  deleteLemurClip,
  getCachedLemurClips,
  MAX_CLIPS_PER_MOOD,
  MAX_RECORD_MS,
  pickSupportedAudioMimeType,
  preloadLemurVoices,
  previewLemurClip,
  saveLemurClip,
  subscribeLemurVoices,
  updateLemurClipPitch,
  type LemurMood,
  type LemurVoiceClip,
} from '../utils/lemurVoiceStore'
import {
  playDeleteOrError,
  playSetComplete,
  playTapFriendly,
  playTapIrritated,
  playTapPissed,
  playUiTick,
} from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface LemurVoiceModalProps {
  onClose: () => void
  onNotify: (msg: string) => void
}

const PITCH_PRESETS = [
  { rate: 1, labelDe: 'Normal', labelEn: 'Normal' },
  { rate: 1.28, labelDe: 'Lemur +', labelEn: 'Lemur +' },
  { rate: 0.84, labelDe: 'Deep −', labelEn: 'Deep −' },
] as const

const MOOD_META: Record<
  LemurMood,
  {
    labelDe: string
    labelEn: string
    tapsDe: string
    tapsEn: string
    sampleQuoteDe: string
    sampleQuoteEn: string
  }
> = {
  friendly: {
    labelDe: 'Friendly',
    labelEn: 'Friendly',
    tapsDe: 'Tipps 1–4',
    tapsEn: 'Taps 1–4',
    sampleQuoteDe: '„Yay! Lass uns wachsen.“ / „Hehe, das kitzelt.“',
    sampleQuoteEn: '"Yay! Let\'s grow." / "Hehe, that tickles."',
  },
  irritated: {
    labelDe: 'Genervt',
    labelEn: 'Irritated',
    tapsDe: 'Tipps 5–7',
    tapsEn: 'Taps 5–7',
    sampleQuoteDe: '„Hey. Jetzt reicht’s.“ / „Lass mich in Ruhe.“',
    sampleQuoteEn: '"Hey. That\'s enough." / "Leave me alone."',
  },
  pissed: {
    labelDe: 'Sauer',
    labelEn: 'Pissed',
    tapsDe: 'Tipps 8–10',
    tapsEn: 'Taps 8–10',
    sampleQuoteDe: '„Genug!“ / „Beweg deinen Hintern ins Gym.“',
    sampleQuoteEn: '"Enough!" / "Move your ass to the gym."',
  },
}

const MOOD_ORDER: LemurMood[] = ['friendly', 'irritated', 'pissed']

export function LemurVoiceModal({ onClose, onNotify }: LemurVoiceModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()

  const [activeMood, setActiveMood] = useState<LemurMood>('friendly')
  const [clips, setClips] = useState<LemurVoiceClip[]>(() => getCachedLemurClips())
  const [isRecording, setIsRecording] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [inputLevel, setInputLevel] = useState(0)
  const [micError, setMicError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const startedAtRef = useRef<number>(0)
  const tickIntervalRef = useRef<number | null>(null)
  const autoStopTimerRef = useRef<number | null>(null)
  const meterRafRef = useRef<number | null>(null)
  const meterCtxRef = useRef<AudioContext | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    void preloadLemurVoices().then((loaded) => setClips(loaded))
    return subscribeLemurVoices(() => {
      setClips(getCachedLemurClips())
    })
  }, [])

  const cleanupRecordingHandles = () => {
    if (tickIntervalRef.current) {
      window.clearInterval(tickIntervalRef.current)
      tickIntervalRef.current = null
    }
    if (autoStopTimerRef.current) {
      window.clearTimeout(autoStopTimerRef.current)
      autoStopTimerRef.current = null
    }
    if (meterRafRef.current) {
      window.cancelAnimationFrame(meterRafRef.current)
      meterRafRef.current = null
    }
    if (meterCtxRef.current) {
      void meterCtxRef.current.close().catch(() => {})
      meterCtxRef.current = null
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop())
      mediaStreamRef.current = null
    }
    mediaRecorderRef.current = null
    setIsRecording(false)
    setElapsedMs(0)
    setInputLevel(0)
  }

  useEffect(() => {
    return () => {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        try {
          mediaRecorderRef.current.stop()
        } catch {
          // ignore
        }
      }
      cleanupRecordingHandles()
    }
  }, [])

  const moodClips = clips.filter((c) => c.mood === activeMood)
  const canAddMore = moodClips.length < MAX_CLIPS_PER_MOOD

  const stopRecording = () => {
    const rec = mediaRecorderRef.current
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop()
      } catch {
        cleanupRecordingHandles()
      }
    } else {
      cleanupRecordingHandles()
    }
  }

  const startRecording = async () => {
    setMicError(null)
    if (!canAddMore) {
      onNotify(
        tr(
          `Max. ${MAX_CLIPS_PER_MOOD} Clips pro Stimmung erreicht`,
          `Max ${MAX_CLIPS_PER_MOOD} clips per mood reached`
        )
      )
      return
    }
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      setMicError(
        tr(
          'Mikrofon-Aufnahme wird in diesem Browser nicht unterstützt. Nutze stattdessen den Datei-Upload.',
          'Microphone recording is not supported in this browser. Use file upload instead.'
        )
      )
      return
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      })
      mediaStreamRef.current = stream
      chunksRef.current = []

      const mimeType = pickSupportedAudioMimeType()
      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
      mediaRecorderRef.current = recorder
      const recordingMood = activeMood

      // Live level meter via temporary AnalyserNode
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
        if (AudioCtor) {
          const meterCtx = new AudioCtor()
          meterCtxRef.current = meterCtx
          const src = meterCtx.createMediaStreamSource(stream)
          const analyser = meterCtx.createAnalyser()
          analyser.fftSize = 256
          src.connect(analyser)
          const data = new Uint8Array(analyser.frequencyBinCount)

          const pump = () => {
            analyser.getByteTimeDomainData(data)
            let sumSq = 0
            for (let i = 0; i < data.length; i++) {
              const norm = (data[i] - 128) / 128
              sumSq += norm * norm
            }
            const rms = Math.sqrt(sumSq / data.length)
            setInputLevel(Math.min(1, rms * 4.5))
            meterRafRef.current = window.requestAnimationFrame(pump)
          }
          meterRafRef.current = window.requestAnimationFrame(pump)
        }
      } catch {
        // Meter optional
      }

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data)
        }
      }

      recorder.onstop = async () => {
        const durationMs = Math.max(150, Date.now() - startedAtRef.current)
        const recordedMime = recorder.mimeType || mimeType || 'audio/webm'
        const blob = new Blob(chunksRef.current, { type: recordedMime })
        chunksRef.current = []
        cleanupRecordingHandles()

        if (blob.size < 256) {
          setMicError(tr('Aufnahme war zu kurz — bitte nochmal versuchen.', 'Recording was too short — try again.'))
          return
        }

        setSaving(true)
        try {
          const saved = await saveLemurClip({
            mood: recordingMood,
            blob,
            durationMs,
          })
          playSetComplete()
          onNotify(tr('Lemur-Sound gespeichert', 'Lemur sound saved'))
          // Play back immediately after a brief moment so user hears it
          window.setTimeout(() => {
            void previewLemurClip(saved)
          }, 180)
        } catch {
          playDeleteOrError()
          setMicError(tr('Konnte Sound nicht speichern.', 'Failed to save sound.'))
        } finally {
          setSaving(false)
        }
      }

      startedAtRef.current = Date.now()
      setIsRecording(true)
      setElapsedMs(0)
      recorder.start()

      tickIntervalRef.current = window.setInterval(() => {
        setElapsedMs(Math.min(MAX_RECORD_MS, Date.now() - startedAtRef.current))
      }, 50)

      autoStopTimerRef.current = window.setTimeout(() => {
        stopRecording()
      }, MAX_RECORD_MS)
    } catch {
      cleanupRecordingHandles()
      setMicError(
        tr(
          'Mikrofon-Zugriff wurde abgelehnt oder ist nicht verfügbar.',
          'Microphone permission denied or unavailable.'
        )
      )
      playDeleteOrError()
    }
  }

  const handleFileUpload = async (file: File | null) => {
    if (!file) return
    setMicError(null)
    if (!canAddMore) {
      onNotify(
        tr(
          `Max. ${MAX_CLIPS_PER_MOOD} Clips pro Stimmung erreicht`,
          `Max ${MAX_CLIPS_PER_MOOD} clips per mood reached`
        )
      )
      return
    }
    if (file.size > 3 * 1024 * 1024) {
      setMicError(tr('Datei ist zu groß (max. 3 MB).', 'File is too large (max 3 MB).'))
      return
    }

    setSaving(true)
    try {
      const cleanName = file.name.replace(/\.[^.]+$/, '').slice(0, 22)
      const saved = await saveLemurClip({
        mood: activeMood,
        blob: file,
        durationMs: 1200,
        label: cleanName || undefined,
      })
      playSetComplete()
      onNotify(tr('Audio importiert', 'Audio imported'))
      window.setTimeout(() => {
        void previewLemurClip(saved)
      }, 150)
    } catch {
      playDeleteOrError()
      setMicError(tr('Konnte Audio-Datei nicht importieren.', 'Failed to import audio file.'))
    } finally {
      setSaving(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleCyclePitch = async (clip: LemurVoiceClip) => {
    const idx = PITCH_PRESETS.findIndex((p) => Math.abs(p.rate - (clip.pitchRate || 1)) < 0.05)
    const next = PITCH_PRESETS[(idx + 1) % PITCH_PRESETS.length]
    await updateLemurClipPitch(clip.id, next.rate)
    void previewLemurClip({ ...clip, pitchRate: next.rate })
  }

  const handleTestDefault = () => {
    if (activeMood === 'friendly') playTapFriendly()
    else if (activeMood === 'irritated') playTapIrritated()
    else playTapPissed()
  }

  const moodInfo = MOOD_META[activeMood]
  const meterBars = 12

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Lemur Custom Sounds', 'Lemur Custom Sounds')}
      style={{
        top: vp.offsetTop,
        height: vp.height,
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 0.75rem)',
      }}
      className="fixed inset-x-0 z-50 flex items-end sm:items-center justify-center bg-[#000000]/80 backdrop-blur-md px-3"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isRecording) {
          playUiTick()
          onClose()
        }
      }}
    >
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-[24px] bg-[#0E0E0E] border border-white/[0.14] shadow-2xl p-4 space-y-4">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#D71921]" />
              <h2 className="text-base font-extrabold tracking-tight text-[#FFFFFF]">
                {tr('Lemur Voice Studio', 'Lemur Voice Studio')}
              </h2>
            </div>
            <p className="font-tech text-[11px] text-[#8E8E8E] mt-1 leading-relaxed">
              {tr(
                'Sprich kurze Soundeffekte ein, die beim Antippen des Lemurs abgespielt werden. Die Texte bleiben unverändert.',
                'Record short voice effects played when tapping Lemurmin. Speech bubble texts stay the same.'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={isRecording}
            onClick={() => {
              playUiTick()
              onClose()
            }}
            aria-label={tr('Schließen', 'Close')}
            className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#A3A3A3] disabled:opacity-40 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mood Selector Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#161616] border border-white/[0.08]">
          {MOOD_ORDER.map((mood) => {
            const info = MOOD_META[mood]
            const count = clips.filter((c) => c.mood === mood).length
            const selected = activeMood === mood
            return (
              <button
                key={mood}
                type="button"
                disabled={isRecording}
                onClick={() => {
                  playUiTick()
                  setActiveMood(mood)
                  setMicError(null)
                }}
                className={`touch-btn rounded-xl py-2 px-2 text-center transition-colors disabled:opacity-50 ${
                  selected
                    ? 'bg-[#FFFFFF] text-[#000000]'
                    : 'text-[#9E9E9E] hover:text-[#FFFFFF]'
                }`}
              >
                <div className="font-tech text-[11px] font-bold flex items-center justify-center gap-1">
                  <span>{tr(info.labelDe, info.labelEn)}</span>
                  {count > 0 && (
                    <span
                      className={`inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold ${
                        selected
                          ? 'bg-[#D71921] text-[#FFFFFF]'
                          : 'bg-[#D71921]/25 text-[#FF6B70]'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </div>
                <div
                  className={`font-tech text-[9px] mt-0.5 ${
                    selected ? 'text-[#444444]' : 'text-[#6E6E6E]'
                  }`}
                >
                  {tr(info.tapsDe, info.tapsEn)}
                </div>
              </button>
            )
          })}
        </div>

        {/* Context Quote Preview */}
        <div className="rounded-2xl bg-[#141414] border border-white/[0.08] px-3 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="font-tech text-[9px] uppercase tracking-wider text-[#7A7A7A]">
              {tr('Sprechblasen in dieser Stufe', 'Speech bubbles in this stage')}
            </div>
            <div className="font-tech text-[11px] text-[#D4D4D4] truncate mt-0.5">
              {tr(moodInfo.sampleQuoteDe, moodInfo.sampleQuoteEn)}
            </div>
          </div>
          <button
            type="button"
            onClick={handleTestDefault}
            className="touch-btn shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#1E1E1E] border border-white/[0.1] font-tech text-[10px] text-[#CCCCCC]"
          >
            <Volume2 className="w-3 h-3" />
            <span>{tr('Default', 'Default')}</span>
          </button>
        </div>

        {/* Recorder Control Card */}
        <div className="rounded-2xl bg-[#141414] border border-white/[0.1] p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-tech text-[10px] uppercase tracking-wider text-[#8E8E8E]">
              {isRecording
                ? tr('Aufnahme läuft …', 'Recording …')
                : tr(`Neuer Clip (${moodClips.length}/${MAX_CLIPS_PER_MOOD})`, `New clip (${moodClips.length}/${MAX_CLIPS_PER_MOOD})`)}
            </span>
            <span className="font-tech text-[11px] font-bold tabular-nums text-[#FFFFFF]">
              {(elapsedMs / 1000).toFixed(1)}s / {(MAX_RECORD_MS / 1000).toFixed(1)}s
            </span>
          </div>

          {/* Nothing-OS Dot-Matrix Level Meter */}
          <div className="flex items-center gap-1 h-5 px-1">
            {Array.from({ length: meterBars }, (_, i) => {
              const threshold = (i + 1) / meterBars
              const lit = isRecording && inputLevel >= threshold * 0.72
              return (
                <span
                  key={i}
                  className={`flex-1 h-2 rounded-full transition-all duration-75 ${
                    lit
                      ? i >= meterBars - 3
                        ? 'bg-[#D71921]'
                        : 'bg-[#FFFFFF]'
                      : 'bg-white/[0.1]'
                  }`}
                />
              )
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={saving || (!isRecording && !canAddMore)}
              onClick={() => {
                if (isRecording) stopRecording()
                else void startRecording()
              }}
              className={`touch-btn flex-1 h-11 rounded-full font-tech text-xs font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-40 ${
                isRecording
                  ? 'bg-[#D71921] text-[#FFFFFF]'
                  : 'bg-[#FFFFFF] text-[#000000]'
              }`}
            >
              {isRecording ? (
                <>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  <span>{tr('Aufnahme stoppen', 'Stop recording')}</span>
                </>
              ) : (
                <>
                  <Mic className="w-4 h-4" />
                  <span>{tr('Einsprechen (max. 3s)', 'Record (max 3s)')}</span>
                </>
              )}
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null
                void handleFileUpload(file)
              }}
            />
            <button
              type="button"
              disabled={isRecording || saving || !canAddMore}
              onClick={() => {
                playUiTick()
                fileInputRef.current?.click()
              }}
              title={tr('Audio-Datei importieren', 'Import audio file')}
              aria-label={tr('Audio-Datei importieren', 'Import audio file')}
              className="touch-btn w-11 h-11 rounded-full bg-[#1C1C1C] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF] disabled:opacity-40 shrink-0"
            >
              <Upload className="w-4 h-4" />
            </button>
          </div>

          {micError && (
            <p className="font-tech text-[11px] text-[#FF6B70] leading-snug">{micError}</p>
          )}
        </div>

        {/* Recorded Clips List */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-tech text-[10px] uppercase tracking-wider text-[#8E8E8E]">
              {tr('Gespeicherte Sounds', 'Saved sounds')}
            </span>
            {moodClips.length > 1 && (
              <span className="font-tech text-[10px] text-[#7A7A7A]">
                {tr('Zufällige Wiedergabe', 'Random shuffle')}
              </span>
            )}
          </div>

          {moodClips.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/[0.12] px-3.5 py-4 text-center">
              <p className="font-tech text-[11px] text-[#8E8E8E]">
                {tr(
                  'Noch kein eigener Sound für diese Stimmung. Aktuell spielt der Creamy-Default-Sound.',
                  'No custom sound for this mood yet. Currently using the creamy default sound.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {moodClips.map((clip) => {
                const preset =
                  PITCH_PRESETS.find((p) => Math.abs(p.rate - (clip.pitchRate || 1)) < 0.05) ??
                  PITCH_PRESETS[0]
                return (
                  <div
                    key={clip.id}
                    className="rounded-2xl bg-[#161616] border border-white/[0.08] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => void previewLemurClip(clip)}
                        aria-label={tr('Abspielen', 'Play')}
                        className="touch-btn w-8 h-8 rounded-full bg-[#FFFFFF] text-[#000000] flex items-center justify-center shrink-0"
                      >
                        <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                      </button>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[#FFFFFF] truncate">
                          {clip.label}
                        </div>
                        <div className="font-tech text-[10px] text-[#8E8E8E]">
                          {(clip.durationMs / 1000).toFixed(1)}s
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleCyclePitch(clip)}
                        className={`touch-btn px-2.5 h-7 rounded-full font-tech text-[10px] font-bold border ${
                          preset.rate !== 1
                            ? 'bg-[#D71921]/20 border-[#D71921]/60 text-[#FF7A7E]'
                            : 'bg-[#1E1E1E] border-white/[0.12] text-[#CCCCCC]'
                        }`}
                      >
                        {tr(preset.labelDe, preset.labelEn)}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playDeleteOrError()
                          void deleteLemurClip(clip.id)
                        }}
                        aria-label={tr('Löschen', 'Delete')}
                        className="touch-btn w-7 h-7 rounded-full bg-[#1E1E1E] border border-white/[0.1] flex items-center justify-center text-[#9E9E9E] hover:text-[#FF6B70]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
