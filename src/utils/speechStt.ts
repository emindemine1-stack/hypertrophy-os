// ============================================================================
// HYPERTROPHY OS — Native Multilingual Speech-to-Text (Web Speech Recognition)
// Zero dependencies, iOS Safari & Chrome compatible, EN / DE / RU / TR aware.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react'

type AppLanguage = 'de' | 'en' | 'ru' | 'tr'

const LANG_LOCALE: Record<AppLanguage, string> = {
  de: 'de-DE',
  en: 'en-US',
  ru: 'ru-RU',
  tr: 'tr-TR',
}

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

export function isSpeechSttSupported(): boolean {
  return getSpeechRecognitionCtor() !== null
}

export function useSpeechStt(
  lang: AppLanguage,
  onTranscript: (fullText: string) => void
) {
  const supported = isSpeechSttSupported()
  const [listening, setListening] = useState(false)
  const [errorCode, setErrorCode] = useState<string | null>(null)

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null)
  const prefixRef = useRef<string>('')
  const onTranscriptRef = useRef(onTranscript)

  useEffect(() => {
    onTranscriptRef.current = onTranscript
  }, [onTranscript])

  const stop = useCallback(() => {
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
    setListening(false)
  }, [])

  const start = useCallback(
    (currentInputValue: string) => {
      const Ctor = getSpeechRecognitionCtor()
      if (!Ctor) return

      // Stop any previous session cleanly
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort()
        } catch {
          // ignore
        }
        recognitionRef.current = null
      }

      setErrorCode(null)
      prefixRef.current = currentInputValue.trim()

      try {
        const rec = new Ctor()
        rec.lang = LANG_LOCALE[lang]
        rec.continuous = false
        rec.interimResults = true
        rec.maxAlternatives = 1

        rec.onstart = () => {
          setListening(true)
        }

        rec.onresult = (event) => {
          let spoken = ''
          for (let i = 0; i < event.results.length; i++) {
            const res = event.results[i]
            if (res?.[0]?.transcript) {
              spoken += res[0].transcript
            }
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
    },
    [lang]
  )

  const toggle = useCallback(
    (currentInputValue: string) => {
      if (listening) {
        stop()
      } else {
        start(currentInputValue)
      }
    },
    [listening, start, stop]
  )

  useEffect(() => {
    return () => {
      const rec = recognitionRef.current
      if (rec) {
        recognitionRef.current = null
        try {
          rec.abort()
        } catch {
          // ignore
        }
      }
    }
  }, [])

  return {
    supported,
    listening,
    errorCode,
    clearError: () => setErrorCode(null),
    start,
    stop,
    toggle,
  }
}
