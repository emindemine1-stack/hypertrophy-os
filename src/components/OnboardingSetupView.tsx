import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Flame,
  HeartPulse,
  KeyRound,
  Loader2,
  Mic,
  MicOff,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  User,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { MICRONUTRIENT_TARGETS } from '../data/nutritionSeed'
import type { OnboardingPayload } from '../data/tabulaRasa'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMicroLabel } from '../i18n/translations'
import type { BiologicalSex } from '../types/hypertrophy'
import type {
  CoachingMode,
  DailyNeatLevel,
  MacroPreference,
  PersonalNutritionGoal,
} from '../types/personal'
import {
  analyzeHealthProfile,
  getHealthQuickChips,
  translateHealthProfile,
} from '../utils/aiHealthProfiler'
import { getGeminiApiKey, setGeminiApiKey } from '../utils/foodWaterfall'
import {
  clearHealthProfile,
  getLocalizedHealthText,
  writeHealthProfile,
  type CoreMicroKey,
  type HealthCustomizationProfile,
} from '../utils/healthProfileStore'
import { allocateProtectedMacros } from '../utils/nutritionEngine'
import { neatLevelToFactor, trainingFreqToFactor } from '../utils/personalEngine'
import { useSpeechStt } from '../utils/speechStt'
import { formatLiters } from '../utils/waterStore'

interface OnboardingSetupViewProps {
  onComplete: (payload: OnboardingPayload) => void
  onImportBackup: (rawJson: string) => void
}

export function OnboardingSetupView({ onComplete, onImportBackup }: OnboardingSetupViewProps) {
  const { lang, setLang, tr, locale } = useLanguage()
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const fileRef = useRef<HTMLInputElement | null>(null)

  const [name, setName] = useState('')
  const [sex, setSex] = useState<BiologicalSex>('male')
  const [age, setAge] = useState('25')
  const [heightCm, setHeightCm] = useState('180')
  const [weightKg, setWeightKg] = useState('78')
  const [neat, setNeat] = useState<DailyNeatLevel>('moderate')

  const [goal, setGoal] = useState<PersonalNutritionGoal>('maintenance')
  const [weeklyRatePct, setWeeklyRatePct] = useState(0)
  const [coachingMode, setCoachingMode] = useState<CoachingMode>('coached')
  const [macroPref, setMacroPref] = useState<MacroPreference>('balanced')

  // Step 3 — AI Health & Nutrition Check ("Healthmaxxing")
  const [healthInput, setHealthInput] = useState('')
  const [selectedChipId, setSelectedChipId] = useState<string | null>(null)
  const [healthLoading, setHealthLoading] = useState(false)
  const [healthProfile, setHealthProfile] = useState<HealthCustomizationProfile | null>(null)
  const [showKeyInput, setShowKeyInput] = useState(false)
  const [geminiKey, setGeminiKey] = useState(() => getGeminiApiKey())
  const [keySavedToast, setKeySavedToast] = useState(false)

  const stt = useSpeechStt(geminiKey, (transcript) => {
    setSelectedChipId(null)
    setHealthInput(transcript)
  })

  const healthQuickChips = useMemo(() => getHealthQuickChips(lang), [lang])
  const effectiveHealthInput = useMemo(() => {
    if (!selectedChipId) return healthInput
    return healthQuickChips.find((c) => c.id === selectedChipId)?.text ?? healthInput
  }, [selectedChipId, healthQuickChips, healthInput])

  const localizedHealth = useMemo(
    () => (healthProfile ? getLocalizedHealthText(healthProfile, lang) : null),
    [healthProfile, lang]
  )
  const isTranslatingHealth = Boolean(healthProfile && localizedHealth?.needsTranslation)

  useEffect(() => {
    if (!healthProfile || !localizedHealth?.needsTranslation) return
    let cancelled = false
    void translateHealthProfile(healthProfile, lang, geminiKey).then((translated) => {
      if (!cancelled) setHealthProfile(translated)
    })
    return () => {
      cancelled = true
    }
  }, [healthProfile, localizedHealth?.needsTranslation, lang, geminiKey])

  const parsedAge = Math.max(14, Math.min(90, Number(age) || 25))
  const parsedHeight = Math.max(130, Math.min(230, Number(heightCm) || 180))
  const parsedWeight = Math.max(35, Math.min(220, Number(weightKg.replace(',', '.')) || 78))

  const neatLevels: Array<{ id: DailyNeatLevel; label: string; sub: string }> = [
    { id: 'low', label: tr('Sitzend', 'Sedentary'), sub: tr('<5k Schr.', '<5k steps') },
    { id: 'moderate', label: tr('Moderat', 'Moderate'), sub: '7–9k' },
    { id: 'high', label: tr('Aktiv', 'Active'), sub: '10–13k' },
    { id: 'very_high', label: tr('Sehr hoch', 'Very high'), sub: '14k+' },
  ]

  const livePreview = useMemo(() => {
    const bmr = Math.round(
      sex === 'male'
        ? 10 * parsedWeight + 6.25 * parsedHeight - 5 * parsedAge + 5
        : 10 * parsedWeight + 6.25 * parsedHeight - 5 * parsedAge - 161
    )
    const neatF = neatLevelToFactor(neat)
    const trainF = trainingFreqToFactor(3)
    const tdee = Math.round(bmr * (neatF + trainF))
    const dailyDelta = Math.round((parsedWeight * (weeklyRatePct / 100) * 7700) / 7)
    const targetKcal = Math.max(1350, Math.round((tdee + dailyDelta) / 5) * 5)
    const macros = allocateProtectedMacros(targetKcal, parsedWeight)
    return { bmr, tdee, targetKcal, macros }
  }, [sex, parsedWeight, parsedHeight, parsedAge, neat, weeklyRatePct])

  const handleAnalyzeHealth = async (overrideText?: string) => {
    const query = (overrideText ?? effectiveHealthInput).trim()
    if (!query || healthLoading) return
    stt.stop()
    setHealthLoading(true)
    try {
      const result = await analyzeHealthProfile({
        userMessage: query,
        age: parsedAge,
        sex,
        weightKg: parsedWeight,
        heightCm: parsedHeight,
        goal,
        lang,
        apiKey: geminiKey.trim() || undefined,
      })
      setHealthProfile(result)
    } finally {
      setHealthLoading(false)
    }
  }

  const handleSaveInlineKey = () => {
    const trimmed = geminiKey.trim()
    setGeminiApiKey(trimmed)
    setKeySavedToast(true)
    setTimeout(() => setKeySavedToast(false), 1800)
  }

  const handleFinish = (applyHealth: boolean) => {
    stt.stop()
    const activeHealth = applyHealth ? healthProfile : null
    if (activeHealth) {
      writeHealthProfile(activeHealth)
    } else {
      clearHealthProfile()
    }

    const finalGoal = activeHealth?.recommendedGoal ?? goal
    const finalRate =
      finalGoal === 'maintenance'
        ? 0
        : finalGoal === 'surplus' && weeklyRatePct <= 0
          ? 0.25
          : weeklyRatePct

    onComplete({
      display_name: name.trim(),
      sex,
      age: parsedAge,
      height_cm: parsedHeight,
      weight_kg: parsedWeight,
      daily_neat_level: neat,
      goal: finalGoal,
      weekly_rate_pct: finalRate,
      coaching_mode: coachingMode,
      macro_preference: macroPref,
      kcal_delta: activeHealth?.kcalDelta,
      protein_per_kg: activeHealth?.proteinPerKg,
      water_target_ml: activeHealth?.waterTargetMl,
    })
  }

  const changedMicros = useMemo(() => {
    if (!healthProfile) return []
    return MICRONUTRIENT_TARGETS.filter(
      (m) => healthProfile.microTargetOverrides[m.key as CoreMicroKey] !== undefined
    ).map((m) => ({
      ...m,
      nextTarget: healthProfile.microTargetOverrides[m.key as CoreMicroKey] as number,
    }))
  }, [healthProfile])

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex justify-center">
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-40 bg-[#000000] pointer-events-none notch-shield"
      />
      <div className="w-full max-w-md min-h-screen flex flex-col sm:border-x sm:border-white/[0.1]">
        {/* Safe-Area Sticky Header with Language Toggle */}
        <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D71921]" />
              <span className="font-tech text-xs font-bold tracking-[0.16em] text-[#FFFFFF]">
                HYPERTROPHY
              </span>
            </div>

            {/* EN / DE / RU / TR Switcher */}
            <div
              role="group"
              aria-label={tr('Sprache wählen', 'Select language')}
              className="flex items-center p-0.5 rounded-full bg-[#151515] border border-white/[0.14]"
            >
              {(['en', 'de', 'ru', 'tr'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLang(code)}
                  className={`touch-btn px-2 py-1 rounded-full font-tech text-[10px] font-bold uppercase ${
                    lang === code ? 'bg-[#FFFFFF] text-[#000000]' : 'text-[#8E8E8E]'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="grid grid-cols-3 gap-1.5">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className={`h-1 rounded-full transition-colors ${
                    n <= step ? 'bg-[#FFFFFF]' : 'bg-white/[0.12]'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#7D7D7D]">
              <span className={step === 1 ? 'text-[#FFFFFF] font-semibold' : ''}>
                1. {tr('Profil', 'Profile')}
              </span>
              <span className={step === 2 ? 'text-[#FFFFFF] font-semibold' : ''}>
                2. {tr('Ziel', 'Goal')}
              </span>
              <span className={step === 3 ? 'text-[#FFFFFF] font-semibold' : ''}>
                3. {tr('Gesundheit', 'Health')}
              </span>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 pt-5 pb-6 space-y-4">
          {step === 1 && (
            <div className="space-y-4 animate-pop">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
                  {tr('Dein sauberer Start.', 'Your clean slate.')}
                </h1>
                <p className="text-sm text-[#9E9E9E] leading-relaxed">
                  {tr(
                    'Kein Konto, keine vorgegebenen Pläne. Deine Daten bleiben lokal auf deinem Gerät.',
                    'No account, no prescribed plans. Your data stays private on your device.'
                  )}
                </p>
              </div>

              <section className="n-card p-4 space-y-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#8E8E8E]">
                  <User className="w-3.5 h-3.5 text-[#FFFFFF]" />
                  <span>{tr('Basisdaten', 'Basic stats')}</span>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs text-[#8E8E8E] block">
                    {tr('Vorname (optional)', 'First name (optional)')}
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={tr('z. B. Alex', 'e.g. Alex')}
                    className="w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.15] text-sm text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'male', label: tr('Männlich', 'Male') },
                      { id: 'female', label: tr('Weiblich', 'Female') },
                    ] as const
                  ).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSex(s.id)}
                      className={`touch-btn h-11 rounded-2xl border text-xs font-bold ${
                        sex === s.id
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                          : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#8E8E8E] block">
                      {tr('Alter', 'Age')}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={age}
                      onChange={(e) => setAge(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-full h-11 px-3 rounded-2xl bg-[#000000] border border-white/[0.15] font-tech text-sm font-bold text-center text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#8E8E8E] block">
                      {tr('Größe (cm)', 'Height (cm)')}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-full h-11 px-3 rounded-2xl bg-[#000000] border border-white/[0.15] font-tech text-sm font-bold text-center text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] text-[#8E8E8E] block">
                      {tr('Gewicht (kg)', 'Weight (kg)')}
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      className="w-full h-11 px-3 rounded-2xl bg-[#000000] border border-white/[0.15] font-tech text-sm font-bold text-center text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                    />
                  </div>
                </div>

                <div className="space-y-1.5 pt-2 n-divider">
                  <div className="text-xs text-[#8E8E8E]">
                    {tr('Alltagsaktivität (Schritte)', 'Daily activity (steps)')}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {neatLevels.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setNeat(opt.id)}
                        className={`touch-btn py-2 px-1 rounded-2xl border text-center ${
                          neat === opt.id
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                        }`}
                      >
                        <div className="text-[11px] font-bold">{opt.label}</div>
                        <div className="text-[10px] opacity-75">{opt.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <div className="n-card-soft p-3.5 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#FFFFFF]">
                    {tr('Backup vorhanden?', 'Have a backup?')}
                  </div>
                  <div className="text-[11px] text-[#8E8E8E]">
                    {tr(
                      'JSON-Backup von einem anderen Gerät laden',
                      'Restore a JSON backup from another device'
                    )}
                  </div>
                </div>
                <input
                  ref={fileRef}
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0]
                    if (!f) return
                    f.text().then((txt) => onImportBackup(txt))
                    e.target.value = ''
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="touch-btn h-9 px-3 rounded-full bg-[#242424] border border-white/[0.14] text-xs font-semibold text-[#FFFFFF] flex items-center gap-1.5 shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Import</span>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4 animate-pop">
              <div className="space-y-1">
                <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
                  {tr('Dein Ernährungsziel.', 'Your nutrition goal.')}
                </h1>
                <p className="text-sm text-[#9E9E9E] leading-relaxed">
                  {tr(
                    'Berechnet dein Startbudget. Deinen Trainingsplan baust du danach komplett frei im Workout-Tab.',
                    'Calculates your starting budget. You can build your own workout split freely in the Workout tab.'
                  )}
                </p>
              </div>

              <section className="n-card p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs text-[#8E8E8E]">
                      {tr('Start-Tagesziel', 'Starting daily target')}
                    </div>
                    <div className="font-tech text-3xl font-bold text-[#FFFFFF] mt-0.5">
                      {livePreview.targetKcal.toLocaleString(locale)}{' '}
                      <span className="text-sm font-normal text-[#8E8E8E]">kcal</span>
                    </div>
                    <div className="text-xs text-[#7D7D7D] mt-0.5">
                      TDEE ~{livePreview.tdee.toLocaleString(locale)} · BMR{' '}
                      {livePreview.bmr.toLocaleString(locale)}
                    </div>
                  </div>
                  <div className="w-10 h-10 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#FFFFFF]">
                    <Flame className="w-5 h-5" />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 font-tech text-center">
                  <div className="n-card-soft p-2.5">
                    <div className="text-[10px] text-[#8E8E8E]">Protein</div>
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {livePreview.macros.protein_g}g
                    </div>
                  </div>
                  <div className="n-card-soft p-2.5">
                    <div className="text-[10px] text-[#8E8E8E]">Carbs</div>
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {livePreview.macros.carbs_g}g
                    </div>
                  </div>
                  <div className="n-card-soft p-2.5">
                    <div className="text-[10px] text-[#8E8E8E]">{tr('Fett', 'Fat')}</div>
                    <div className="text-sm font-bold text-[#FFFFFF]">
                      {livePreview.macros.fat_g}g
                    </div>
                  </div>
                </div>
              </section>

              <section className="n-card p-4 space-y-4">
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      {
                        id: 'deficit',
                        label: tr('Defizit', 'Cut'),
                        rate: -0.5,
                        sub: tr('-0,5 %/Wo', '-0.5%/wk'),
                      },
                      {
                        id: 'maintenance',
                        label: tr('Erhalt', 'Maintain'),
                        rate: 0,
                        sub: tr('0,0 %/Wo', '0.0%/wk'),
                      },
                      {
                        id: 'surplus',
                        label: tr('Aufbau', 'Bulk'),
                        rate: 0.25,
                        sub: tr('+0,25 %/Wo', '+0.25%/wk'),
                      },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => {
                        setGoal(g.id)
                        setWeeklyRatePct(g.rate)
                      }}
                      className={`touch-btn py-2.5 rounded-2xl border text-center ${
                        goal === g.id
                          ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                          : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                      }`}
                    >
                      <div className="text-xs font-bold">{g.label}</div>
                      <div className="text-[10px] opacity-75">{g.sub}</div>
                    </button>
                  ))}
                </div>

                <div className="space-y-2 pt-2 n-divider">
                  <div className="text-xs text-[#8E8E8E]">
                    {tr('Coaching-Modus', 'Coaching mode')}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {(
                      [
                        { id: 'coached', label: 'Coached', sub: tr('Auto-Makros', 'Auto macros') },
                        {
                          id: 'collaborative',
                          label: 'Collaborative',
                          sub: tr('Eigene Werte', 'Custom targets'),
                        },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCoachingMode(m.id)}
                        className={`touch-btn p-3 rounded-2xl border text-left ${
                          coachingMode === m.id
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#161616] border-white/[0.1] text-[#9E9E9E]'
                        }`}
                      >
                        <div className="text-xs font-bold">{m.label}</div>
                        <div className="text-[11px] opacity-75">{m.sub}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {coachingMode === 'coached' && (
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'high_carb', label: 'High-Carb' },
                        { id: 'lower_carb', label: 'Lower-Carb' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setMacroPref(p.id)}
                        className={`touch-btn py-2 rounded-full text-xs font-semibold border ${
                          macroPref === p.id
                            ? 'bg-white/[0.18] border-white/40 text-[#FFFFFF]'
                            : 'bg-[#141414] border-white/[0.08] text-[#8E8E8E]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs text-[#8E8E8E]">
                  <ShieldCheck className="w-4 h-4 text-[#FFFFFF] shrink-0" />
                  <span>
                    {tr(
                      'Fett-Minimum & Protein werden bei niedrigem Budget automatisch geschützt.',
                      'Fat minimum & protein are automatically protected at low calorie budgets.'
                    )}
                  </span>
                </div>
              </section>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4 animate-pop">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] border border-white/[0.1] text-[10px] font-tech uppercase tracking-wider text-[#CCCCCC]">
                  <Sparkles className="w-3 h-3 text-[#FFFFFF]" />
                  <span>{tr('Optional · Healthmaxxing AI', 'Optional · Healthmaxxing AI')}</span>
                </div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#FFFFFF]">
                  {tr('Besonderheiten & Gesundheit.', 'Health & special needs.')}
                </h1>
                <p className="text-sm text-[#9E9E9E] leading-relaxed">
                  {tr(
                    'Hast du Krankheiten, Verletzungen, Mängel oder besondere Ziele (z. B. Krebstherapie, Knie-Reha, Eisenmangel)? Unsere AI passt Kalorien, Vitamine & Mineralstoffe passend an.',
                    'Any medical conditions, injuries, deficiencies, or health goals (e.g. cancer therapy, knee rehab, iron deficiency)? Our AI tailors calories, vitamins & minerals accordingly.'
                  )}
                </p>
              </div>

              <section className="n-card p-4 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#FFFFFF]">
                    <HeartPulse className="w-4 h-4 text-[#D71921]" />
                    <span>{tr('AI Gesundheits-Check', 'AI Health Check')}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowKeyInput((prev) => !prev)}
                    className="touch-btn px-2.5 py-1 rounded-full bg-[#181818] border border-white/[0.12] text-[10px] font-tech text-[#9E9E9E] flex items-center gap-1"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>
                      {geminiKey.trim()
                        ? tr('Gemini aktiv', 'Gemini active')
                        : tr('API Key (opt.)', 'API Key (opt.)')}
                    </span>
                  </button>
                </div>

                {showKeyInput && (
                  <div className="n-card-soft p-3 space-y-2 animate-pop">
                    <div className="text-[11px] text-[#9E9E9E]">
                      {tr(
                        'Optional: Mit eigenem Gemini API Key analysiert Gemini Flash frei. Ohne Key nutzt die App die integrierte Gesundheits-Engine.',
                        'Optional: With your own Gemini API key, Gemini Flash analyzes freely. Without a key, the built-in health engine runs locally.'
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="password"
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value)}
                        placeholder="AIza..."
                        className="flex-1 h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.14] text-xs font-tech text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none focus:border-[#FFFFFF]"
                      />
                      <button
                        type="button"
                        onClick={handleSaveInlineKey}
                        className="touch-btn h-9 px-3 rounded-xl bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0"
                      >
                        {keySavedToast ? tr('Gespeichert', 'Saved') : tr('Speichern', 'Save')}
                      </button>
                    </div>
                  </div>
                )}

                {/* Quick example chips */}
                <div className="flex flex-wrap gap-1.5">
                  {healthQuickChips.map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setSelectedChipId(chip.id)
                        setHealthInput(chip.text)
                        void handleAnalyzeHealth(chip.text)
                      }}
                      className="touch-btn px-2.5 py-1.5 rounded-full bg-[#161616] border border-white/[0.1] text-[11px] font-medium text-[#CCCCCC] hover:border-white/30"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                {/* Free-text chat input + Mic */}
                <div className="space-y-2">
                  <div className="relative">
                    <textarea
                      rows={3}
                      value={effectiveHealthInput}
                      onChange={(e) => {
                        setSelectedChipId(null)
                        setHealthInput(e.target.value)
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
                        onClick={() => stt.toggle(effectiveHealthInput)}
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
                    disabled={!effectiveHealthInput.trim() || healthLoading}
                    onClick={() => void handleAnalyzeHealth()}
                    className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold flex items-center justify-center gap-2"
                  >
                    {healthLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{tr('Analysiere...', 'Analyzing...')}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {tr('Kalorien & Mikros anpassen', 'Tailor calories & micros')}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </section>

              {healthProfile && localizedHealth && (
                <section className="n-card p-4 space-y-3.5 border border-white/[0.2] animate-pop">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" />
                      <span className="text-xs font-bold text-[#FFFFFF]">
                        {tr('Deine Anpassungen', 'Your tailored targets')}
                      </span>
                      {isTranslatingHealth && (
                        <span className="font-tech text-[10px] text-[#8E8E8E]">
                          · {tr('Übersetze…', 'Translating…')}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setHealthProfile(null)}
                      className="touch-btn text-[11px] text-[#8E8E8E] flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>{tr('Zurücksetzen', 'Reset')}</span>
                    </button>
                  </div>

                  {localizedHealth.focusHighlights.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {localizedHealth.focusHighlights.map((tag) => (
                        <span
                          key={tag}
                          className="px-2.5 py-1 rounded-full bg-white/[0.1] border border-white/[0.14] text-[10px] font-semibold text-[#FFFFFF]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <p className="text-xs text-[#CCCCCC] leading-relaxed">{localizedHealth.summary}</p>

                  {/* Calorie / Goal / Water Adjustments */}
                  {(healthProfile.kcalDelta !== 0 ||
                    healthProfile.recommendedGoal ||
                    healthProfile.waterTargetMl) && (
                    <div className="grid grid-cols-2 gap-2 font-tech">
                      {(healthProfile.kcalDelta !== 0 || healthProfile.recommendedGoal) && (
                        <div className="n-card-soft p-2.5 space-y-0.5">
                          <div className="text-[10px] text-[#8E8E8E]">
                            {tr('Kalorien / Ziel', 'Calories / Goal')}
                          </div>
                          <div className="text-xs font-bold text-[#FFFFFF]">
                            {healthProfile.kcalDelta > 0
                              ? `+${healthProfile.kcalDelta} kcal`
                              : healthProfile.kcalDelta < 0
                                ? `${healthProfile.kcalDelta} kcal`
                                : tr('Basis', 'Baseline')}
                            {healthProfile.recommendedGoal && (
                              <span className="text-[#9E9E9E] font-normal">
                                {' · '}
                                {healthProfile.recommendedGoal === 'maintenance'
                                  ? tr('Erhalt', 'Maintain')
                                  : healthProfile.recommendedGoal === 'surplus'
                                    ? tr('Aufbau', 'Bulk')
                                    : tr('Defizit', 'Cut')}
                              </span>
                            )}
                          </div>
                        </div>
                      )}
                      {healthProfile.waterTargetMl && (
                        <div className="n-card-soft p-2.5 space-y-0.5">
                          <div className="text-[10px] text-[#8E8E8E]">
                            {tr('Wasser-Ziel', 'Water target')}
                          </div>
                          <div className="text-xs font-bold text-[#FFFFFF]">
                            {formatLiters(healthProfile.waterTargetMl)} / {tr('Tag', 'day')}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Customized Micronutrient Targets */}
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

                  {/* Medical Disclaimer */}
                  {localizedHealth.medicalDisclaimer && (
                    <div className="p-3 rounded-2xl bg-[#1A1510] border border-amber-500/30 flex items-start gap-2.5">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-100/90 leading-relaxed">
                        {localizedHealth.medicalDisclaimer}
                      </p>
                    </div>
                  )}
                </section>
              )}
            </div>
          )}
        </main>

        <footer className="px-4 pb-safe pt-2 flex items-center gap-2">
          {step > 1 && (
            <button
              type="button"
              onClick={() => {
                stt.stop()
                setStep(step === 3 ? 2 : 1)
              }}
              className="touch-btn h-12 px-4 rounded-full bg-[#181818] border border-white/[0.14] text-sm font-semibold text-[#FFFFFF] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tr('Zurück', 'Back')}</span>
            </button>
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep(step === 1 ? 2 : 3)}
              className="touch-btn flex-1 h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
            >
              <span>{tr('Weiter', 'Next')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : healthProfile ? (
            <button
              type="button"
              onClick={() => handleFinish(true)}
              className="touch-btn flex-1 h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{tr('Übernehmen & starten', 'Apply & start')}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => handleFinish(false)}
              className="touch-btn flex-1 h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{tr('Überspringen & starten', 'Skip & start')}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}
