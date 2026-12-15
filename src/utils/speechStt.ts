// ============================================================================
// HYPERTROPHY OS — Language-Agnostic Speech-to-Text Engine
// 1) Primary (when Gemini API key is set): Records audio via MediaRecorder
//    (audio/mp4 on iOS Safari, audio/webm on Chrome) and transcribes via
//    Gemini Flash — automatically detects German, English, Russian, Turkish,
//    and mixed code-switching regardless of the app UI language!
// 2) Fallback (without key): Native Web Speech Recognition with OS default.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react'

const GEMINI_API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models'
const STT_MODELS = ['gemini-2.5-flash', 'gemini-flash-latest'] as const

interface SpeechRecognitionAlternativeLike {
  transcript: string
}

interface SpeechRecognitionResultLike {
  isFinal: boolean
  length: number
  [index: number]: SpeechRecognitionAlternativeLike
}

interface SpeechRecognitionEventLike {
  resultIndex: number
  results: {
    length: number
    [index: number]: SpeechRecognitionResultLike
  }
}

interface SpeechRecognitionErrorEventLike {
  error: string
}

interface SpeechRecognitionLike {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onstart: (() => void) | null
  onresult: ((e: SpeechRecognitionEventLike) => void) | null
  onerror: ((e: SpeechRecognitionErrorEventLike) => void) | null
  onend: (() => void) | null
  start: () => void
  stop: () => void
  abort: () => void
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor
    webkitSpeechRecognition?: SpeechRecognitionCtor
  }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

function isMediaRecorderSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices?.getUserMedia) &&
    typeof MediaRecorder !== 'undefined'
  )
}

export function isSpeechSttSupported(): boolean {
  return isMediaRecorderSupported() || getSpeechRecognitionCtor() !== null
}

function pickAudioMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return ''
  }
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ]
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime
  }
  return ''
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : ''
      const commaIdx = result.indexOf(',')
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result)
    }
    reader.onerror = () => reject(new Error('AUDIO_READ_FAILED'))
    reader.readAsDataURL(blob)
  })
}

async function transcribeAudioWithGemini(
  apiKey: string,
  base64Audio: string,
  mimeType: string
): Promise<string> {
  const cleanMime = (mimeType || 'audio/mp4').split(';')[0]
  const payload = {
    contents: [
      {
        role: 'user',
        parts: [
          {
            inlineData: {
              mimeType: cleanMime,
              data: base64Audio,
            },
          },
          {
            text: 'Transcribe this audio message verbatim in the exact language(s) spoken (e.g. German, English, Russian, Turkish, or mixed). Output ONLY the plain transcribed text without quotes, labels, or explanations. If no speech is audible, return an empty string.',
          },
        ],
      },
    ],
    generationConfig: {
      temperature: 0,
      maxOutputTokens: 300,
    },
  }

  let lastErr: Error | null = null
  for (const model of STT_MODELS) {
    const res = await fetch(
      `${GEMINI_API_BASE}/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      }
    )
    if (res.ok) {
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>
      }
      const text =
        data.candidates?.[0]?.content?.parts
          ?.map((p) => p.text ?? '')
          .join(' ')
          .trim() ?? ''
      return text.replace(/^["'„“]+|["'“”]+$/g, '').trim()
    }
    lastErr = new Error(`STT_HTTP_${res.status}`)
    if (res.status === 401 || res.status === 403) break
  }

  throw lastErr ?? new Error('STT_FAILED')
}

export function useSpeechStt(
  apiKey: string,
  onTranscript: (fullText: string) => void
) {
  const supported = isSpeechSttSupported()
  const [listening, setListening] = useState(false)
  const [transcribing, setTranscribing] = useState(false)
  const [errorCode, setErrorCode] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const cancelNextTranscribeRef = useRef(false)
  const prefixRef = useRef<string>('')
  const onTranscriptRef = useRef(onTranscript)
  const apiKeyRef = useRef(apiKey)

  useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  useEffect(() => {
    apiKeyRef.current = apiKey
  }, [apiKey])

  const releaseStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop()
        } catch {
          // ignore
        }
      })
      streamRef.current = null
    }
  }, [])

  /** Hard-cancel any active mic session without transcribing (used on send/log/close) */
  const stop = useCallback(() => {
    cancelNextTranscribeRef.current = true

    const rec = recognitionRef.current
    if (rec) {
      recognitionRef.current = null
      rec.onstart = null
      rec.onresult = null
      rec.onerror = null
      rec.onend = null
      try {
        rec.abort()
      } catch {
        try {
          rec.stop()
        } catch {
          // ignore
        }
      }
    }

    const mr = recorderRef.current
    if (mr) {
      recorderRef.current = null
      mr.ondataavailable = null
      mr.onstop = null
      mr.onerror = null
      try {
        if (mr.state !== 'inactive') mr.stop()
      } catch {
        // ignore
      }
    }

    chunksRef.current = []
    releaseStream()
    setListening(false)
  }, [releaseStream])

  /** Finish recording and transcribe (used when user taps mic to stop speaking) */
  const finishAndTranscribe = useCallback(() => {
    const mr = recorderRef.current
    if (mr && mr.state !== 'inactive') {
      cancelNextTranscribeRef.current = false
      try {
        mr.stop()
      } catch {
        stop()
      }
      return
    }
    stop()
  }, [stop])

  const startNativeRecognition = useCallback((currentInputValue: string) => {
    const Ctor = getSpeechRecognitionCtor()
    if (!Ctor) return
    prefixRef.current = currentInputValue.trim()

    try {
      const rec = new Ctor()
      // Empty lang lets the OS/browser auto-detect rather than forcing the app UI language
      rec.lang = ''
      rec.continuous = false
      rec.interimResults = true
      rec.maxAlternatives = 1

      rec.onstart = () => setListening(true)
      rec.onresult = (event) => {
        let spoken = ''
        for (let i = 0; i < event.results.length; i++) {
          const res = event.results[i]
          if (res?.[0]?.transcript) spoken += res[0].transcript
        }
        const cleanSpoken = spoken.trim()
        const combined = prefixRef.current
          ? cleanSpoken
            ? `${prefixRef.current} ${cleanSpoken}`
            : prefixRef.current
          : cleanSpoken
        onTranscriptRef.current(combined)
      }
      rec.onerror = (event) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setErrorCode('not-allowed')
        } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
          setErrorCode(event.error || 'error')
        }
        setListening(false)
        recognitionRef.current = null
      }
      rec.onend = () => {
        setListening(false)
        recognitionRef.current = null
      }
      recognitionRef.current = rec
      rec.start()
    } catch {
      setListening(false)
      setErrorCode('start-failed')
    }
  }, [])

  const start = useCallback(
    async (currentInputValue: string) => {
      stop()
      setErrorCode(null)
      prefixRef.current = currentInputValue.trim()

      const key = apiKeyRef.current.trim()
      if (key && isMediaRecorderSupported()) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
          streamRef.current = stream
          const mimeType = pickAudioMimeType()
          const mr = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream)
          chunksRef.current = []
          cancelNextTranscribeRef.current = false

          mr.ondataavailable = (ev) => {
            if (ev.data && ev.data.size > 0) {
              chunksRef.current.push(ev.data)
            }
          }

          mr.onerror = () => {
            releaseStream()
            recorderRef.current = null
            setListening(false)
            setErrorCode('record-error')
          }

          mr.onstop = () => {
            const chunks = chunksRef.current
            const finalMime = mr.mimeType || mimeType || 'audio/mp4'
            chunksRef.current = []
            recorderRef.current = null
            releaseStream()
            setListening(false)

            if (cancelNextTranscribeRef.current || chunks.length === 0) return

            const blob = new Blob(chunks, { type: finalMime })
            if (blob.size < 400) return

            setTranscribing(true)
            void blobToBase64(blob)
              .then((b64) => transcribeAudioWithGemini(key, b64, finalMime))
              .then((spoken) => {
                if (!spoken) return
                const combined = prefixRef.current
                  ? `${prefixRef.current} ${spoken}`
                  : spoken
                onTranscriptRef.current(combined)
              })
              .catch(() => {
                setErrorCode('transcribe-failed')
              })
              .finally(() => {
                setTranscribing(false)
              })
          }

          recorderRef.current = mr
          mr.start(250)
          setListening(true)
          return
        } catch (err) {
          releaseStream()
          const name = err instanceof Error ? err.name : ''
          if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
            setErrorCode('not-allowed')
            return
          }
          // Fall back to native SpeechRecognition if MediaRecorder fails
        }
      }

      startNativeRecognition(currentInputValue)
    },
    [releaseStream, startNativeRecognition, stop]
  )

  const toggle = useCallback(
    (currentInputValue: string) => {
      if (listening) {
        finishAndTranscribe()
      } else if (!transcribing) {
        void start(currentInputValue)
      }
    },
    [finishAndTranscribe, listening, start, transcribing]
  )

  useEffect(() => {
    return () => {
      stop()
    }
  }, [stop])

  return {
    supported,
    listening,
    transcribing,
    errorCode,
    clearError: () => setErrorCode(null),
    start,
    stop,
    toggle,
  }
}
