import {
  AlertTriangle,
  Check,
  HeartPulse,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { MICRONUTRIENT_TARGETS } from '../data/nutritionSeed'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMicroLabel } from '../i18n/translations'
import type { BiologicalSex } from '../types/hypertrophy'
import type { PersonalNutritionGoal } from '../types/personal'
import {
  analyzeHealthProfile,
  getHealthQuickChips,
  translateHealthProfile,
} from '../utils/aiHealthProfiler'
import { getGeminiApiKey } from '../utils/foodWaterfall'
import {
  getLocalizedHealthText,
  readHealthProfile,
  type CoreMicroKey,
  type HealthCustomizationProfile,
} from '../utils/healthProfileStore'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useSpeechStt } from '../utils/speechStt'
import { formatLiters } from '../utils/waterStore'

interface HealthCheckModalProps {
  age: number
  sex: BiologicalSex
  weightKg: number
  heightCm: number
  goal: PersonalNutritionGoal
  onApply: (profile: HealthCustomizationProfile | null) => void
  onClose: () => void
}

export function HealthCheckModal({
  age,
  sex,
  weightKg,
  heightCm,
  goal,
  onApply,
  onClose,
}: HealthCheckModalProps) {
  const { lang, tr } = useLanguage()
  const existing = useMemo(() => readHealthProfile(), [])
  const [input, setInput] = useState(() => existing?.userNotes ?? '')
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [draft, setDraft] = useState<HealthCustomizationProfile | null>(() => existing)
  const geminiKey = getGeminiApiKey()

  const stt = useSpeechStt(geminiKey, (transcript) => {
    setSelectedChipId(null)
    setInput(transcript)
  })

  const quickChips = useMemo(() => getHealthQuickChips(lang), [lang])
  const effectiveInput = useMemo(() => {
    if (!selectedChipId) return input
    return quickChips.find((c) => c.id === selectedChipId)?.text ?? input
  }, [selectedChipId, quickChips, input])

  const localizedDraft = useMemo(
    () => (draft ? getLocalizedHealthText(draft, lang) : null),
    [draft, lang]
  )
  const isTranslating = Boolean(draft && localizedDraft?.needsTranslation)

  useEffect(() => {
    if (!draft || !localizedDraft?.needsTranslation) return
    let cancelled = false
    void translateHealthProfile(draft, lang, geminiKey).then((translated) => {
      if (!cancelled) setDraft(translated)
    })
    return () => {
      cancelled = true
    }
  }, [draft, localizedDraft?.needsTranslation, lang, geminiKey])

  const changedMicros = useMemo(() => {
    if (!draft) return []
    return MICRONUTRIENT_TARGETS.filter(
      (m) => draft.microTargetOverrides[m.key as CoreMicroKey] !== undefined
    ).map((m) => ({
      ...m,
      nextTarget: draft.microTargetOverrides[m.key as CoreMicroKey] as number,
    }))
  }, [draft])

  const handleAnalyze = async (overrideText?: string) => {
    const query = (overrideText ?? effectiveInput).trim()
    if (!query || loading) return
    stt.stop()
    playUiTick()
    setLoading(true)
    try {
      const result = await analyzeHealthProfile({
        userMessage: query,
        age,
        sex,
        weightKg,
        heightCm,
        goal,
        lang,
        apiKey: geminiKey.trim() || undefined,
      })
      setDraft(result)
    } finally {
      setLoading(false)
    }
  }

  const handleClose = () => {
    stt.stop()
    onClose()
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={tr('AI Gesundheits-Check', 'AI Health Check')}
        className="w-full max-w-md max-h-[88vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0D0D0D] border border-white/[0.14] overflow-hidden animate-pop"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center shrink-0">
              <HeartPulse className="w-4 h-4 text-[#D71921]" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-[#FFFFFF] truncate">
                {tr('AI Gesundheits-Check', 'AI Health Check')}
              </div>
              <div className="text-[11px] text-[#8E8E8E] truncate">
                {tr('Healthmaxxing · Kalorien & Mikros', 'Healthmaxxing · Calories & Micros')}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label={tr('Schließen', 'Close')}
            className="touch-btn w-8 h-8 rounded-full bg-[#1A1A1A] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <p className="text-xs text-[#9E9E9E] leading-relaxed">
            {tr(
              'Hast du Krankheiten, Verletzungen, Mängel oder besondere Ziele (z. B. Krebstherapie, Knie-Reha, Eisenmangel)? Unsere AI passt Kalorien, Vitamine & Mineralstoffe passend an.',
              'Any medical conditions, injuries, deficiencies, or health goals (e.g. cancer therapy, knee rehab, iron deficiency)? Our AI tailors calories, vitamins & minerals accordingly.'
            )}
          </p>

          {/* Quick chips */}
          <div className="flex flex-wrap gap-1.5">
            {quickChips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setSelectedChipId(chip.id)
                  setInput(chip.text)
                  void handleAnalyze(chip.text)
                }}
                className="touch-btn px-2.5 py-1.5 rounded-full bg-[#161616] border border-white/[0.1] text-[11px] font-medium text-[#CCCCCC] hover:border-white/30"
              >
                {chip.label}
              </button>
            ))}
          </div>

          {/* Input + Mic */}
          <div className="space-y-2">
            <div className="relative">
              <textarea
                rows={3}
                value={effectiveInput}
                onChange={(e) => {
                  setSelectedChipId(null)
                  setInput(e.target.value)
                }}
                placeholder={tr(
                  'z. B. "Ich bin in Krebstherapie" oder "Knieverletzung & Eisenmangel, will gesund bleiben"...',
                  'e.g. "Undergoing cancer therapy" or "Knee injury & low iron, want to optimize health"...'
                )}
                className="w-full p-3.5 pr-12 rounded-2xl bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF] resize-none"
              />
              {stt.supported && (
                <button
                  type="button"
                  onClick={() => stt.toggle(effectiveInput)}
                  disabled={stt.transcribing}
                  aria-label={tr('Spracheingabe', 'Voice input')}
                  className={`touch-btn absolute right-2.5 bottom-2.5 w-9 h-9 rounded-full flex items-center justify-center border transition-colors ${
                    stt.listening
                      ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF] animate-pulse'
                      : 'bg-[#1A1A1A] border-white/[0.14] text-[#CCCCCC]'
                  }`}
                >
                  {stt.transcribing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : stt.listening ? (
                    <MicOff className="w-4 h-4" />
                  ) : (
                    <Mic className="w-4 h-4" />
                  )}
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={!effectiveInput.trim() || loading}
              onClick={() => void handleAnalyze()}
              className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{tr('Analysiere...', 'Analyzing...')}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{tr('Kalorien & Mikros anpassen', 'Tailor calories & micros')}</span>
                </>
              )}
            </button>
          </div>

          {/* Preview Result */}
          {draft && localizedDraft && (
            <section className="n-card p-3.5 space-y-3 border border-white/[0.18] animate-pop">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#FFFFFF] flex items-center gap-1.5">
                  <span>{tr('Deine Anpassungen', 'Your tailored targets')}</span>
                  {isTranslating && (
                    <span className="font-tech text-[10px] font-normal text-[#8E8E8E]">
                      · {tr('Übersetze…', 'Translating…')}
                    </span>
                  )}
                </span>
                <span className="font-tech text-[10px] px-2 py-0.5 rounded-full bg-white/[0.08] text-[#9E9E9E]">
                  {draft.source === 'gemini' ? 'Gemini AI' : tr('Lokal', 'Built-in')}
                </span>
              </div>

              {localizedDraft.focusHighlights.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {localizedDraft.focusHighlights.map((tag) => (
                    <span
                      key={tag}
                      className="px-2.5 py-0.5 rounded-full bg-white/[0.1] border border-white/[0.12] text-[10px] font-semibold text-[#FFFFFF]"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <p className="text-xs text-[#CCCCCC] leading-relaxed">{localizedDraft.summary}</p>

              {(draft.kcalDelta !== 0 || draft.recommendedGoal || draft.waterTargetMl) && (
                <div className="grid grid-cols-2 gap-2 font-tech">
                  {(draft.kcalDelta !== 0 || draft.recommendedGoal) && (
                    <div className="n-card-soft p-2.5 space-y-0.5">
                      <div className="text-[10px] text-[#8E8E8E]">
                        {tr('Kalorien / Ziel', 'Calories / Goal')}
                      </div>
                      <div className="text-xs font-bold text-[#FFFFFF]">
                        {draft.kcalDelta > 0
                          ? `+${draft.kcalDelta} kcal`
                          : draft.kcalDelta < 0
                            ? `${draft.kcalDelta} kcal`
                            : tr('Basis', 'Baseline')}
                        {draft.recommendedGoal && (
                          <span className="text-[#9E9E9E] font-normal">
                            {' · '}
                            {draft.recommendedGoal === 'maintenance'
                              ? tr('Erhalt', 'Maintain')
                              : draft.recommendedGoal === 'surplus'
                                ? tr('Aufbau', 'Bulk')
                                : tr('Defizit', 'Cut')}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  {draft.waterTargetMl && (
                    <div className="n-card-soft p-2.5 space-y-0.5">
                      <div className="text-[10px] text-[#8E8E8E]">
                        {tr('Wasser-Ziel', 'Water target')}
                      </div>
                      <div className="text-xs font-bold text-[#FFFFFF]">
                        {formatLiters(draft.waterTargetMl)} / {tr('Tag', 'day')}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {changedMicros.length > 0 && (
                <div className="space-y-2 pt-2 n-divider">
                  <div className="text-[11px] font-semibold text-[#8E8E8E]">
                    {tr('Angepasste Vitamine & Mineralstoffe', 'Adjusted vitamins & minerals')}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {changedMicros.map((m) => (
                      <div
                        key={m.key}
                        className="n-card-soft px-2.5 py-2 flex items-center justify-between gap-1 text-[11px]"
                      >
                        <span className="text-[#CCCCCC] truncate">
                          {translateMicroLabel(m.key, m.label, lang)}
                        </span>
                        <span className="font-tech font-bold text-[#FFFFFF] shrink-0">
                          {m.nextTarget} {m.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {localizedDraft.medicalDisclaimer && (
                <div className="p-2.5 rounded-2xl bg-[#1A1510] border border-amber-500/30 flex items-start gap-2">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-amber-100/90 leading-relaxed">
                    {localizedDraft.medicalDisclaimer}
                  </p>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 pb-safe border-t border-white/[0.08] flex items-center gap-2 shrink-0 bg-[#0D0D0D]">
          {existing && (
            <button
              type="button"
              onClick={() => {
                stt.stop()
                playUiTick()
                onApply(null)
                onClose()
              }}
              className="touch-btn h-11 px-3.5 rounded-full bg-[#181818] border border-white/[0.14] text-xs font-semibold text-[#CCCCCC] flex items-center gap-1.5 shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{tr('Standard', 'Default')}</span>
            </button>
          )}
          <button
            type="button"
            disabled={!draft}
            onClick={() => {
              if (!draft) return
              stt.stop()
              playSetComplete()
              onApply(draft)
              onClose()
            }}
            className="touch-btn flex-1 h-11 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
          >
            <Check className="w-4 h-4 stroke-[2.5]" />
            <span>{tr('Anpassungen übernehmen', 'Apply targets')}</span>
          </button>
        </div>
      </div>
    </div>
  )
}
