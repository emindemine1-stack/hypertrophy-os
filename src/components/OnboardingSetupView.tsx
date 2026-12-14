import { ArrowLeft, ArrowRight, Check, Flame, ShieldCheck, Upload, User } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import type { OnboardingPayload } from '../data/tabulaRasa'
import { useLanguage } from '../i18n/LanguageContext'
import type { BiologicalSex } from '../types/hypertrophy'
import type {
  CoachingMode,
  DailyNeatLevel,
  MacroPreference,
  PersonalNutritionGoal,
} from '../types/personal'
import { allocateProtectedMacros } from '../utils/nutritionEngine'
import { neatLevelToFactor, trainingFreqToFactor } from '../utils/personalEngine'

interface OnboardingSetupViewProps {
  onComplete: (payload: OnboardingPayload) => void
  onImportBackup: (rawJson: string) => void
}

export function OnboardingSetupView({ onComplete, onImportBackup }: OnboardingSetupViewProps) {
  const { lang, setLang, tr, locale } = useLanguage()
  const [step, setStep] = useState<1 | 2>(1)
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

  const handleFinish = () => {
    onComplete({
      display_name: name.trim(),
      sex,
      age: parsedAge,
      height_cm: parsedHeight,
      weight_kg: parsedWeight,
      daily_neat_level: neat,
      goal,
      weekly_rate_pct: weeklyRatePct,
      coaching_mode: coachingMode,
      macro_preference: macroPref,
    })
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex justify-center">
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-40 bg-[#000000] pointer-events-none notch-shield"
      />
      <div className="w-full max-w-md min-h-screen flex flex-col sm:border-x sm:border-white/[0.1]">
        {/* Safe-Area Sticky Header with DE / EN Language Toggle */}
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
            <div className="grid grid-cols-2 gap-1.5">
              {[1, 2].map((n) => (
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
        </main>

        <footer className="px-4 pb-safe pt-2 flex items-center gap-2">
          {step === 2 && (
            <button
              type="button"
              onClick={() => setStep(1)}
              className="touch-btn h-12 px-4 rounded-full bg-[#181818] border border-white/[0.14] text-sm font-semibold text-[#FFFFFF] flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{tr('Zurück', 'Back')}</span>
            </button>
          )}
          {step === 1 ? (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="touch-btn flex-1 h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
            >
              <span>{tr('Weiter', 'Next')}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFinish}
              className="touch-btn flex-1 h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{tr('Loslegen', 'Get started')}</span>
            </button>
          )}
        </footer>
      </div>
    </div>
  )
}
