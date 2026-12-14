import {
  Award,
  BarChart3,
  Camera,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Download,
  Dumbbell,
  Flame,
  Mic,
  Pill,
  Scale,
  Share2,
  ShieldCheck,
  Sparkles,
  Timer,
  User,
  Utensils,
  X,
  Zap,
} from 'lucide-react'
import { useEffect, useState, type ComponentType } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import type { MainViewTab } from '../types/hypertrophy'
import { playNavTick, playUiTick, playWorkoutFinish } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface AppWalkthroughModalProps {
  onSelectTab: (tab: MainViewTab) => void
  onClose: (finalTab?: MainViewTab) => void
}

interface TourFeatureItem {
  icon: ComponentType<{ className?: string }>
  titleDe: string
  titleEn: string
  descDe: string
  descEn: string
}

interface TourStep {
  id: string
  tab?: MainViewTab
  badgeDe: string
  badgeEn: string
  titleDe: string
  titleEn: string
  subtitleDe: string
  subtitleEn: string
  icon: ComponentType<{ className?: string }>
  features: TourFeatureItem[]
  tipDe: string
  tipEn: string
}

const TOUR_STEPS: TourStep[] = [
  {
    id: 'overview',
    badgeDe: 'ORIENTIERUNG',
    badgeEn: 'ORIENTATION',
    titleDe: 'Willkommen in Hypertrophy OS',
    titleEn: 'Welcome to Hypertrophy OS',
    subtitleDe:
      'Deine All-in-One App für Muskelaufbau, Ernährung & Motivation. Unten in der Leiste findest du 5 Hauptbereiche — alles läuft 100 % offline auf deinem Gerät.',
    subtitleEn:
      'Your all-in-one app for hypertrophy, nutrition & consistency. The bottom bar has 5 core tabs — everything runs 100% locally on your device.',
    icon: Compass,
    features: [
      {
        icon: Dumbbell,
        titleDe: 'Workout · Training loggen',
        titleEn: 'Workout · Log sessions',
        descDe: 'Sätze, Gewichte, Reps & automatischer Pausen-Timer.',
        descEn: 'Sets, weights, reps & automatic rest timer.',
      },
      {
        icon: Utensils,
        titleDe: 'Food · Essen & Makros',
        titleEn: 'Food · Meals & macros',
        descDe: 'Barcode-Scan, KI-Eingabe, Quick-Makros & Supplements.',
        descEn: 'Barcode scan, AI entry, quick macros & supplements.',
      },
      {
        icon: BarChart3,
        titleDe: 'Volumen · Muskel-Check',
        titleEn: 'Volume · Muscle check',
        descDe: 'Sieh genau, wie viele Sätze jede Muskelgruppe diese Woche hatte.',
        descEn: 'Track weekly effective sets per muscle group.',
      },
      {
        icon: Award,
        titleDe: 'Lemurmin · Dein Buddy',
        titleEn: 'Lemurmin · Your buddy',
        descDe: 'Levelt von LVL 1 bis 7 hoch, wenn du Training & Food durchziehst.',
        descEn: 'Levels up from LVL 1 to 7 as you hit gym & food goals.',
      },
    ],
    tipDe: 'Tippe auf „Weiter“ — die App schaltet im Hintergrund live in jeden Tab, damit du dich sofort zurechtfindest.',
    tipEn: 'Tap "Next" — the app switches live into each tab behind this guide so you immediately see where everything lives.',
  },
  {
    id: 'workout',
    tab: 'workout',
    badgeDe: 'TAB 1 · WORKOUT',
    badgeEn: 'TAB 1 · WORKOUT',
    titleDe: 'Training tracken & steigern',
    titleEn: 'Track & overload workouts',
    subtitleDe:
      'Hier wählst du deinen Trainingstag, trägst Gewicht & Wiederholungen ein und hakst jeden Satz ab.',
    subtitleEn:
      'Pick your training day, log weight & reps, and check off every set as you go.',
    icon: Dumbbell,
    features: [
      {
        icon: CheckCircle2,
        titleDe: 'Satz-Häkchen (Done)',
        titleEn: 'Set Checkmark (Done)',
        descDe: 'Hakt den Satz ab und startet sofort automatisch deinen Pausen-Timer.',
        descEn: 'Completes the set and automatically kicks off your rest timer.',
      },
      {
        icon: Timer,
        titleDe: 'Floating Pausen-Timer',
        titleEn: 'Floating Rest Timer',
        descDe: 'Schwebt unten mit +15s / −15s / Pause und klingelt sanft, wenn die Pause rum ist.',
        descEn: 'Floats at the bottom with +15s / −15s / pause and chimes gently when time is up.',
      },
      {
        icon: Zap,
        titleDe: 'Übungen anpassen & beenden',
        titleEn: 'Customize & Finish',
        descDe: 'Über „+ Übung“ fügst du spontan Übungen hinzu; am Ende speichert „Workout beenden“ alles.',
        descEn: 'Use "+ Exercise" to add movements on the fly; tap "Finish Workout" to save.',
      },
    ],
    tipDe: 'Deine letzten Gewichte stehen immer direkt als Referenz neben dem Satz — versuch jede Woche 1 Rep oder etwas mehr Gewicht zu schlagen.',
    tipEn: 'Your previous numbers stay visible right next to each set — aim to beat them by 1 rep or a small weight bump.',
  },
  {
    id: 'food',
    tab: 'food',
    badgeDe: 'TAB 2 · FOOD',
    badgeEn: 'TAB 2 · FOOD',
    titleDe: 'Ernährung in Sekunden loggen',
    titleEn: 'Log nutrition in seconds',
    subtitleDe:
      'Oben siehst du live deine Kalorien, Protein, Carbs & Fett für heute. Darunter hast du 5 schnelle Wege zum Eintragen:',
    subtitleEn:
      'Your daily calories, protein, carbs & fat sit live at the top. Below are 5 fast ways to log:',
    icon: Utensils,
    features: [
      {
        icon: Camera,
        titleDe: 'Barcode-Scanner',
        titleEn: 'Barcode Scanner',
        descDe: 'Scanne Verpackungen direkt mit der Kamera oder gib den Code ein.',
        descEn: 'Scan food packages with your camera or type the barcode.',
      },
      {
        icon: Sparkles,
        titleDe: 'KI-Assistent',
        titleEn: 'AI Food Assistant',
        descDe: 'Beschreib dein Essen einfach als Text (z.B. „200g Hähnchen + Reis“) oder scanne Etiketten.',
        descEn: 'Describe your meal in plain text (e.g. "200g chicken & rice") or scan labels.',
      },
      {
        icon: Zap,
        titleDe: 'Quick-Makros & Gestern kopieren',
        titleEn: 'Quick Macros & Copy Yesterday',
        descDe: 'Trag Makros ohne Lebensmittel-Suche ein oder übernimm Mahlzeiten von gestern mit 1 Tipp.',
        descEn: 'Log raw macros fast or copy yesterday’s meals in one tap.',
      },
      {
        icon: Pill,
        titleDe: 'Supplement-Stack',
        titleEn: 'Supplement Stack',
        descDe: 'Hake Kreatin, Omega-3, Vitamin D & Co. täglich ab — inkl. Mikronährstoff-Anrechnung.',
        descEn: 'Check off creatine, omega-3, vitamin D & more daily with micro tracking.',
      },
    ],
    tipDe: 'Du kannst oben am Datum jederzeit zwischen Tagen hin- und herspringen, um etwas nachzutragen.',
    tipEn: 'Use the date switcher at the top to jump back and log meals for earlier days.',
  },
  {
    id: 'volume',
    tab: 'volume',
    badgeDe: 'TAB 3 · VOLUMEN',
    badgeEn: 'TAB 3 · VOLUME',
    titleDe: 'Wochen-Volumen im Blick',
    titleEn: 'Weekly volume at a glance',
    subtitleDe:
      'Alle absolvierten Sätze aus dem Workout-Tab werden hier automatisch pro Muskelgruppe zusammengezählt.',
    subtitleEn:
      'Every completed set from the Workout tab is automatically tallied per muscle group here.',
    icon: BarChart3,
    features: [
      {
        icon: BarChart3,
        titleDe: 'Effektive Sätze pro Muskel',
        titleEn: 'Effective Sets per Muscle',
        descDe: 'Zeigt auf einen Blick, wie viele harte Sätze Brust, Rücken, Beine & Arme diese Woche bekamen.',
        descEn: 'See at a glance how many hard sets chest, back, legs & arms got this week.',
      },
      {
        icon: CheckCircle2,
        titleDe: 'Zielbereich treffen',
        titleEn: 'Hit Your Sweet Spot',
        descDe: 'Hilft dir, Schwachstellen zu erkennen und weder zu wenig noch unnötig viel zu trainieren.',
        descEn: 'Spots undertrained muscles and keeps you right inside your growth zone.',
      },
    ],
    tipDe: 'Ideal für den Wochen-Check am Freitag oder Samstag: So siehst du sofort, was im letzten Workout noch fehlt.',
    tipEn: 'Check this tab late in the week to see which muscle groups still need a few sets.',
  },
  {
    id: 'avatar',
    tab: 'avatar',
    badgeDe: 'TAB 4 · LEMURMIN',
    badgeEn: 'TAB 4 · LEMURMIN',
    titleDe: 'Dein Trainings-Buddy & Streak',
    titleEn: 'Your training buddy & streak',
    subtitleDe:
      'Lemurmin spiegelt deine Konstanz von Montag bis Sonntag wider — je besser du durchziehst, desto krasser wird er (LVL 1 bis 7).',
    subtitleEn:
      'Lemurmin reflects your Mon–Sun consistency — the steadier you are, the stronger he evolves (LVL 1 to 7).',
    icon: Award,
    features: [
      {
        icon: Flame,
        titleDe: '100-Punkte Wochen-Sync',
        titleEn: '100-Point Weekly Sync',
        descDe: 'Bis zu 60 Pkt durch Gym-Sessions + 40 Pkt durch Food/Protein. Ab 50 Pkt Hold, ab 80 Pkt Level-Up!',
        descEn: 'Up to 60 pts from workouts + 40 pts from food/protein. 50+ holds your level, 80+ levels up!',
      },
      {
        icon: Mic,
        titleDe: 'Antippen & eigene Sounds',
        titleEn: 'Tap & Custom Voice Studio',
        descDe: 'Tippe auf den Lemur für Reaktionen — über das Mikrofon oben rechts kannst du eigene Sounds einsprechen!',
        descEn: 'Tap the lemur for reactions — use the top-right mic button to record your own voice clips!',
      },
      {
        icon: Share2,
        titleDe: 'Share Card (PNG)',
        titleEn: 'Share Card (PNG)',
        descDe: 'Exportiere ganz unten eine fertige Wochen-Karte zum Teilen mit Freunden.',
        descEn: 'Export a crisp weekly progress card at the bottom to share.',
      },
    ],
    tipDe: 'Unten im Lemurmin-Tab kannst du dein Wochenziel für Gym-Tage und Food-Tage flexibel an deinen Alltag anpassen.',
    tipEn: 'Adjust your weekly gym and food day goals right inside the Lemurmin tab anytime.',
  },
  {
    id: 'personal',
    tab: 'personal',
    badgeDe: 'TAB 5 · PROFIL',
    badgeEn: 'TAB 5 · PROFILE',
    titleDe: 'Gewicht, Ziele & Einstellungen',
    titleEn: 'Weight, goals & settings',
    subtitleDe:
      'Deine Steuerzentrale für Körperdaten, Kalorienziele, Sprache, Sound und Datensicherung.',
    subtitleEn:
      'Your control center for bodyweight trends, calorie targets, language, sound & backups.',
    icon: User,
    features: [
      {
        icon: Scale,
        titleDe: 'Gewicht & Trend-Linie',
        titleEn: 'Weight & Trend Line',
        descDe: 'Trag dein Gewicht ein — der Trend glättet tägliche Wasserschwankungen automatisch raus.',
        descEn: 'Log your weight — the trend curve smooths out daily water fluctuations.',
      },
      {
        icon: ShieldCheck,
        titleDe: 'Makro-Rechner & Recovery Mode',
        titleEn: 'Macro Calculator & Recovery Mode',
        descDe: 'Berechne Kalorien/Protein für Bulk, Cut oder Recomp und schütze deine Streak bei Krankheit/Urlaub.',
        descEn: 'Calculate bulk/cut/recomp targets and protect your streak during illness or travel.',
      },
      {
        icon: Download,
        titleDe: 'Backup & KI-Zusammenfassung',
        titleEn: 'Backup & AI Summary',
        descDe: 'Sichere jederzeit alle Daten als JSON-Backup oder kopiere eine Wochen-Analyse für Gemini.',
        descEn: 'Export a full JSON backup anytime or copy a weekly coaching summary for Gemini.',
      },
    ],
    tipDe: 'Da alle Daten nur lokal auf deinem Handy liegen, lohnt sich ab und zu ein kurzes JSON-Backup ganz unten im Profil.',
    tipEn: 'Since all data stays locally on your phone, grab a quick JSON backup at the bottom of Profile every now and then.',
  },
  {
    id: 'ready',
    badgeDe: 'STARTKLAR',
    badgeEn: 'READY TO GO',
    titleDe: 'Dein täglicher Flow in 3 Schritten',
    titleEn: 'Your daily flow in 3 steps',
    subtitleDe:
      'Mehr brauchst du gar nicht — halte es simpel und zieh einfach Woche für Woche durch:',
    subtitleEn:
      'That’s all you need — keep it simple and stack consistent weeks:',
    icon: Check,
    features: [
      {
        icon: Dumbbell,
        titleDe: '1. Im Gym: Workout starten & Sätze abhaken',
        titleEn: '1. At the gym: Start workout & check sets',
        descDe: 'Der Pausen-Timer und das Muskel-Volumen laufen vollautomatisch mit.',
        descEn: 'Rest timer and weekly muscle volume update automatically.',
      },
      {
        icon: Copy,
        titleDe: '2. Über den Tag: Essen & Protein loggen',
        titleEn: '2. Through the day: Log meals & protein',
        descDe: 'Mit Barcode, KI oder „Gestern kopieren“ dauert das keine 30 Sekunden.',
        descEn: 'Takes under 30 seconds with barcode scan, AI, or Copy Yesterday.',
      },
      {
        icon: Award,
        titleDe: '3. Am Wochenende: Lemurmin levelt hoch',
        titleEn: '3. End of week: Lemurmin levels up',
        descDe: 'Knack 80+ Sync-Punkte für das nächste Level — und viel Spaß beim Boopen!',
        descEn: 'Hit 80+ sync points for the next level — and don’t forget to boop him!',
      },
    ],
    tipDe: 'Du kannst diese Tour jederzeit wieder hier im Profil über „App erklären“ starten.',
    tipEn: 'You can replay this guide anytime from Profile via "App Tour".',
  },
]

const MINI_TABS: { id: MainViewTab; labelDe: string; labelEn: string; icon: ComponentType<{ className?: string }> }[] = [
  { id: 'workout', labelDe: 'Workout', labelEn: 'Workout', icon: Dumbbell },
  { id: 'food', labelDe: 'Food', labelEn: 'Food', icon: Utensils },
  { id: 'volume', labelDe: 'Volumen', labelEn: 'Volume', icon: BarChart3 },
  { id: 'avatar', labelDe: 'Lemurmin', labelEn: 'Lemurmin', icon: Award },
  { id: 'personal', labelDe: 'Profil', labelEn: 'Profile', icon: User },
]

export function AppWalkthroughModal({ onSelectTab, onClose }: AppWalkthroughModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const [stepIdx, setStepIdx] = useState(0)

  const step = TOUR_STEPS[stepIdx] ?? TOUR_STEPS[0]
  const isFirst = stepIdx === 0
  const isLast = stepIdx === TOUR_STEPS.length - 1
  const StepIcon = step.icon

  // Switch background tab live to match the current step
  useEffect(() => {
    if (step.tab) {
      onSelectTab(step.tab)
    }
  }, [step.tab, onSelectTab])

  const goToStep = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TOUR_STEPS.length - 1, nextIdx))
    if (clamped === stepIdx) return
    const target = TOUR_STEPS[clamped]
    if (target.tab && target.tab !== step.tab) {
      playNavTick()
    } else {
      playUiTick()
    }
    setStepIdx(clamped)
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('App-Tour & Erklärung', 'App Tour & Guide')}
      style={{
        top: vp.offsetTop,
        height: vp.height,
        paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 4.75rem)',
      }}
      className="fixed inset-x-0 z-50 flex items-center justify-center bg-[#000000]/72 backdrop-blur-[3px] px-3"
    >
      <div className="w-full max-w-md max-h-full overflow-y-auto rounded-[28px] bg-[#0D0D0D] border border-white/[0.16] shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col">
        {/* Top Progress Bar + Step Counter + Close */}
        <div className="px-4 pt-4 pb-3 border-b border-white/[0.08] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#D71921] text-[#FFFFFF] font-tech text-[10px] font-bold tracking-wider">
                <span className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF]" />
                <span>{tr(step.badgeDe, step.badgeEn)}</span>
              </span>
              <span className="font-tech text-[11px] text-[#8E8E8E] tabular-nums">
                {String(stepIdx + 1).padStart(2, '0')} / {String(TOUR_STEPS.length).padStart(2, '0')}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                playUiTick()
                onClose('personal')
              }}
              aria-label={tr('Tour beenden', 'Close tour')}
              className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#A3A3A3]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Clickable Segmented Progress Bar */}
          <div className="flex items-center gap-1.5">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`${tr('Schritt', 'Step')} ${idx + 1}`}
                onClick={() => goToStep(idx)}
                className={`h-1.5 flex-1 rounded-full transition-all ${
                  idx === stepIdx
                    ? 'bg-[#FFFFFF]'
                    : idx < stepIdx
                      ? 'bg-[#D71921]'
                      : 'bg-white/[0.14]'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Main Content */}
        <div className="p-4 space-y-3.5 overflow-y-auto">
          {/* Hero Icon + Title */}
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#181818] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF] shrink-0">
              <StepIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-extrabold tracking-tight text-[#FFFFFF] leading-tight">
                {tr(step.titleDe, step.titleEn)}
              </h2>
              <p className="text-xs text-[#A3A3A3] mt-1 leading-relaxed">
                {tr(step.subtitleDe, step.subtitleEn)}
              </p>
            </div>
          </div>

          {/* Interactive Mini Bottom-Nav Map */}
          <div className="rounded-2xl bg-[#141414] border border-white/[0.08] p-2">
            <div className="grid grid-cols-5 gap-1">
              {MINI_TABS.map(({ id, labelDe, labelEn, icon: TabIcon }) => {
                const isHighlighted = step.tab === id
                const matchingStepIdx = TOUR_STEPS.findIndex((s) => s.tab === id)
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      if (matchingStepIdx >= 0) goToStep(matchingStepIdx)
                    }}
                    className={`touch-btn py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 transition-all ${
                      isHighlighted
                        ? 'bg-[#FFFFFF] text-[#000000] shadow-sm'
                        : 'text-[#7A7A7A] hover:text-[#CCCCCC]'
                    }`}
                  >
                    <TabIcon className="w-3.5 h-3.5" />
                    <span className="font-tech text-[9px] font-bold truncate max-w-full">
                      {tr(labelDe, labelEn)}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Feature List */}
          <div className="space-y-2">
            {step.features.map((feat, i) => {
              const FeatIcon = feat.icon
              return (
                <div
                  key={i}
                  className="rounded-2xl bg-[#151515] border border-white/[0.08] p-3 flex items-start gap-2.5"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#202020] border border-white/[0.08] flex items-center justify-center text-[#FFFFFF] shrink-0 mt-0.5">
                    <FeatIcon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#FFFFFF]">
                      {tr(feat.titleDe, feat.titleEn)}
                    </div>
                    <div className="text-[11px] text-[#9E9E9E] leading-relaxed mt-0.5">
                      {tr(feat.descDe, feat.descEn)}
                    </div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pro Tip Box */}
          <div className="rounded-2xl bg-[#161616] border border-white/[0.1] px-3 py-2.5 flex items-start gap-2">
            <span className="font-tech text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white/[0.1] text-[#FFFFFF] shrink-0 mt-0.5">
              {tr('Tipp', 'Tip')}
            </span>
            <p className="text-[11px] text-[#CCCCCC] leading-relaxed">
              {tr(step.tipDe, step.tipEn)}
            </p>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 py-3.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={isFirst}
            onClick={() => goToStep(stepIdx - 1)}
            className="touch-btn h-10 px-3.5 rounded-full bg-[#161616] border border-white/[0.12] text-xs font-bold text-[#CCCCCC] inline-flex items-center gap-1 disabled:opacity-35"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>{tr('Zurück', 'Back')}</span>
          </button>

          {isLast ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  playUiTick()
                  onClose('personal')
                }}
                className="touch-btn h-10 px-3.5 rounded-full bg-[#161616] border border-white/[0.12] text-xs font-bold text-[#CCCCCC]"
              >
                {tr('Profil', 'Profile')}
              </button>
              <button
                type="button"
                onClick={() => {
                  playWorkoutFinish()
                  onClose('workout')
                }}
                className="touch-btn h-10 px-4 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold inline-flex items-center gap-1.5"
              >
                <span>{tr('Loslegen', 'Get Started')}</span>
                <Check className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => goToStep(stepIdx + 1)}
              className="touch-btn h-10 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold inline-flex items-center gap-1.5"
            >
              <span>{tr('Weiter', 'Next')}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
