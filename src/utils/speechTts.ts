// ============================================================================
// HYPERTROPHY OS — Native Multilingual Text-to-Speech (Web Speech API)
// Zero dependencies, iOS Safari & Chrome compatible, EN / DE / RU / TR aware.
// ============================================================================

import { useCallback, useEffect, useRef, useState } from 'react'

type AppLanguage = 'de' | 'en' | 'ru' | 'tr'

const AUTO_SPEAK_KEY = 'hypertrophy_os_ai_tts_auto_v1'

const LANG_LOCALE: Record<AppLanguage, string> = {
  de: 'de-DE',
  en: 'en-US',
  ru: 'ru-RU',
  tr: 'tr-TR',
}

export function isSpeechTtsSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

export function readAutoSpeakPref(): boolean {
  try {
    return window.localStorage.getItem(AUTO_SPEAK_KEY) === 'true'
  } catch {
    return false
  }
}

export function writeAutoSpeakPref(enabled: boolean): void {
  try {
    window.localStorage.setItem(AUTO_SPEAK_KEY, enabled ? 'true' : 'false')
  } catch {
    // ignore quota errors
  }
}

export function cleanTextForSpeech(raw: string): string {
  return raw
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/^#+\s*/gm, '')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/[·|]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickBestVoice(lang: AppLanguage): SpeechSynthesisVoice | null {
  if (!isSpeechTtsSupported()) return null
  const voices = window.speechSynthesis.getVoices()
  if (!voices.length) return null

  const targetLocale = LANG_LOCALE[lang].toLowerCase()
  const prefix = lang.toLowerCase()

  const matching = voices.filter(
    (v) => v.lang.toLowerCase() === targetLocale || v.lang.toLowerCase().startsWith(`${prefix}-`) || v.lang.toLowerCase() === prefix
  )
  if (!matching.length) return null

  // Prefer natural/enhanced/Google/Siri voices if available
  const preferred =
    matching.find((v) => /enhanced|premium|natural|google|siri|anna|samantha|martha/i.test(v.name)) ??
    matching.find((v) => v.lang.toLowerCase() === targetLocale) ??
    matching[0]

  return preferred ?? null
}

export function stopSpeechTts(): void {
  if (!isSpeechTtsSupported()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // ignore
  }
}

export function useSpeechTts(lang: AppLanguage) {
  const supported = isSpeechTtsSupported()
  const [autoSpeak, setAutoSpeakState] = useState<boolean>(() => readAutoSpeakPref())
  const [speakingId, setSpeakingId] = useState<string | null>(null)
  const activeIdRef = useRef<string | null>(null)

  const setAutoSpeak = useCallback((next: boolean) => {
    setAutoSpeakState(next)
    writeAutoSpeakPref(next)
    if (!next) {
      activeIdRef.current = null
      setSpeakingId(null)
      stopSpeechTts()
    }
  }, [])

  const stop = useCallback(() => {
    activeIdRef.current = null
    setSpeakingId(null)
    stopSpeechTts()
  }, [])

  const speak = useCallback(
    (id: string, rawText: string) => {
      if (!supported) return
      const cleaned = cleanTextForSpeech(rawText)
      if (!cleaned) return

      stopSpeechTts()
      activeIdRef.current = id
      setSpeakingId(id)

      try {
        const utterance = new SpeechSynthesisUtterance(cleaned)
        utterance.lang = LANG_LOCALE[lang]
        utterance.rate = 1.02
        utterance.pitch = 1.0
        const voice = pickBestVoice(lang)
        if (voice) utterance.voice = voice

        const finish = () => {
          if (activeIdRef.current === id) {
            activeIdRef.current = null
            setSpeakingId(null)
          }
        }
        utterance.onend = finish
        utterance.onerror = finish

        window.speechSynthesis.speak(utterance)
      } catch {
        activeIdRef.current = null
        setSpeakingId(null)
      }
    },
    [lang, supported]
  )

  const toggleSpeak = useCallback(
    (id: string, rawText: string) => {
      if (activeIdRef.current === id) {
        stop()
      } else {
        speak(id, rawText)
      }
    },
    [speak, stop]
  )

  // Warm up voices list on mount & cancel speech on unmount
  useEffect(() => {
    if (!supported) return
    window.speechSynthesis.getVoices()
    return () => {
      stopSpeechTts()
    }
  }, [supported])

  return {
    supported,
    autoSpeak,
    setAutoSpeak,
    speakingId,
    speak,
    toggleSpeak,
    stop,
  }
}
