import { BarChart3, CalendarDays, ChevronLeft, ChevronRight, Layers } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMuscle } from '../i18n/translations'
import type { Exercise, Program, WorkoutLog } from '../types/hypertrophy'
import { computeWeeklyMuscleVolume, countSessionWorkingSets } from '../utils/hypertrophyEngine'
import { playUiTick } from '../utils/soundEngine'

interface VolumeOverviewViewProps {
  program: Program
  exercises: Exercise[]
  activeWorkout: WorkoutLog | null
  workoutHistory: WorkoutLog[]
  nowMs: number
}

function toLocalDateKey(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function VolumeOverviewView({
  program,
  exercises,
  activeWorkout,
  workoutHistory,
  nowMs,
}: VolumeOverviewViewProps) {
  const { lang, tr, locale } = useLanguage()

  const todayDate = useMemo(() => new Date(nowMs), [nowMs])
  const todayKey = useMemo(() => toLocalDateKey(nowMs), [nowMs])
  const [monthOffset, setMonthOffset] = useState(0)
  const [selectedDayKey, setSelectedDayKey] = useState<string | null>(null)

  const rows = useMemo(
    () => computeWeeklyMuscleVolume(program, exercises, activeWorkout, workoutHistory, nowMs),
    [program, exercises, activeWorkout, workoutHistory, nowMs]
  )

  const totalPlannedDirect = useMemo(
    () => rows.reduce((sum, r) => sum + r.directPlanned, 0),
    [rows]
  )
  const totalLoggedDirect = useMemo(
    () => rows.reduce((sum, r) => sum + r.directCompleted, 0),
    [rows]
  )

  // Map YYYY-MM-DD -> workouts trained on that date (completed history + active workout if >=1 set done)
  const sessionsByDate = useMemo(() => {
    const map = new Map<string, Array<{ id: string; name: string; sets: number }>>()
    const addSession = (log: WorkoutLog) => {
      const counts = countSessionWorkingSets(log)
      if (counts.completed <= 0 && !log.finished_at) return
      const key = toLocalDateKey(log.finished_at ?? log.started_at)
      const list = map.get(key) ?? []
      list.push({
        id: log.id,
        name: log.workout_name,
        sets: counts.completed,
      })
      map.set(key, list)
    }

    for (const h of workoutHistory) addSession(h)
    if (activeWorkout) addSession(activeWorkout)
    return map
  }, [workoutHistory, activeWorkout])

  // Build calendar cells for the displayed month (Monday-first grid)
  const calendarData = useMemo(() => {
    const viewDate = new Date(todayDate.getFullYear(), todayDate.getMonth() + monthOffset, 1)
    const year = viewDate.getFullYear()
    const month = viewDate.getMonth()
    const monthLabel = viewDate.toLocaleDateString(locale, { month: 'long', year: 'numeric' })

    const daysInMonth = new Date(year, month + 1, 0).getDate()
    // JS getDay(): 0=Sun..6=Sat -> Monday-first offset: 0=Mon..6=Sun
    const firstWeekdayOffset = (viewDate.getDay() + 6) % 7

    const cells: Array<{
      key: string
      dayNum: number | null
      isToday: boolean
      trainedCount: number
    }> = []

    for (let i = 0; i < firstWeekdayOffset; i++) {
      cells.push({ key: `pad_${i}`, dayNum: null, isToday: false, trainedCount: 0 })
    }

    let trainedDaysInMonth = 0
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const sessions = sessionsByDate.get(dateKey) ?? []
      if (sessions.length > 0) trainedDaysInMonth += 1
      cells.push({
        key: dateKey,
        dayNum: d,
        isToday: dateKey === todayKey,
        trainedCount: sessions.length,
      })
    }

    return { monthLabel, cells, trainedDaysInMonth }
  }, [todayDate, monthOffset, locale, sessionsByDate, todayKey])

  const weekdayHeaders =
    lang === 'de'
      ? ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']
      : lang === 'ru'
        ? ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
        : lang === 'tr'
          ? ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz']
          : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  const selectedSessions = selectedDayKey ? (sessionsByDate.get(selectedDayKey) ?? []) : []

  return (
    <div className="pb-28">
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">
          {tr('Volumen', 'Volume')}
        </h1>
        <p className="text-xs text-[#8E8E8E]">
          {tr('Working Sets & Trainingstage', 'Working sets & training days')}
        </p>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        <section className="grid grid-cols-3 gap-2 text-center">
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">{tr('Tage', 'Days')}</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {program.workouts.length}
            </div>
          </div>
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">{tr('Geplant / Wo', 'Planned / wk')}</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {totalPlannedDirect}
            </div>
          </div>
          <div className="n-card p-3">
            <div className="text-[11px] text-[#8E8E8E]">{tr('Geloggt (7T)', 'Logged (7d)')}</div>
            <div className="font-tech text-lg font-bold text-[#FFFFFF] mt-0.5">
              {totalLoggedDirect}
            </div>
          </div>
        </section>

        {/* Monthly Training Calendar Window */}
        <section aria-label={tr('Trainingskalender', 'Training calendar')} className="n-card p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <CalendarDays className="w-4 h-4 text-[#FFFFFF] shrink-0" />
              <h2 className="text-sm font-bold text-[#FFFFFF] capitalize truncate">
                {calendarData.monthLabel}
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="px-2.5 py-1 rounded-full bg-[#181818] border border-white/[0.12] font-tech text-[11px] text-[#FFFFFF]">
                {calendarData.trainedDaysInMonth}{' '}
                {calendarData.trainedDaysInMonth === 1 ? tr('Tag', 'day') : tr('Tage', 'days')}
              </span>
              <button
                type="button"
                aria-label={tr('Vorheriger Monat', 'Previous month')}
                onClick={() => {
                  playUiTick()
                  setMonthOffset((o) => o - 1)
                  setSelectedDayKey(null)
                }}
                className="touch-btn w-7 h-7 rounded-full bg-[#181818] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC]"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={monthOffset >= 0}
                aria-label={tr('Nächster Monat', 'Next month')}
                onClick={() => {
                  playUiTick()
                  setMonthOffset((o) => Math.min(0, o + 1))
                  setSelectedDayKey(null)
                }}
                className="touch-btn w-7 h-7 rounded-full bg-[#181818] border border-white/[0.12] disabled:opacity-30 flex items-center justify-center text-[#CCCCCC]"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday labels */}
          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-medium text-[#707070]">
            {weekdayHeaders.map((wd) => (
              <span key={wd}>{wd}</span>
            ))}
          </div>

          {/* Month day cells */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarData.cells.map((cell) => {
              if (cell.dayNum === null) {
                return <div key={cell.key} className="h-9" />
              }
              const trained = cell.trainedCount > 0
              const isSelected = selectedDayKey === cell.key
              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={!trained}
                  onClick={() => {
                    playUiTick()
                    setSelectedDayKey(isSelected ? null : cell.key)
                  }}
                  className={`touch-btn h-9 rounded-xl font-tech text-xs flex flex-col items-center justify-center transition-colors ${
                    trained
                      ? isSelected
                        ? 'bg-[#D71921] text-[#FFFFFF] font-bold'
                        : 'bg-[#FFFFFF] text-[#000000] font-bold'
                      : cell.isToday
                        ? 'bg-[#161616] border border-white/40 text-[#FFFFFF] font-semibold'
                        : 'bg-[#0D0D0D] text-[#666666]'
                  }`}
                >
                  <span>{cell.dayNum}</span>
                </button>
              )
            })}
          </div>

          {/* Selected trained day details */}
          {selectedDayKey && selectedSessions.length > 0 ? (
            <div className="n-card-soft px-3 py-2.5 space-y-1 animate-pop">
              <div className="text-[11px] font-semibold text-[#8E8E8E]">
                {new Date(`${selectedDayKey}T12:00:00`).toLocaleDateString(locale, {
                  weekday: 'short',
                  day: '2-digit',
                  month: 'short',
                })}
              </div>
              {selectedSessions.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#FFFFFF] truncate">{s.name}</span>
                  <span className="font-tech text-[#9E9E9E] shrink-0">
                    {s.sets} {tr('Sätze', 'sets')}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div className="flex items-center justify-between text-[11px] text-[#7D7D7D] pt-0.5">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#FFFFFF]" />
                {tr('Trainiert', 'Trained')}
              </span>
              <span>
                {calendarData.trainedDaysInMonth === 0
                  ? tr('Noch kein Workout diesen Monat', 'No workouts logged this month yet')
                  : tr('Tag antippen für Details', 'Tap a trained day for details')}
              </span>
            </div>
          )}
        </section>

        {/* Working Sets per Muscle */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#8E8E8E]">
              <Layers className="w-3.5 h-3.5 text-[#FFFFFF]" />
              <span>{tr('Working Sets pro Muskel', 'Working sets per muscle')}</span>
            </div>
            <div className="flex items-center gap-2.5 text-[11px] text-[#8E8E8E]">
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#FFFFFF]" /> {tr('Direkt', 'Direct')}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-[#666666]" /> {tr('Indirekt', 'Indirect')}
              </span>
            </div>
          </div>

          {rows.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <BarChart3 className="w-6 h-6 text-[#666666] mx-auto" />
              <div className="text-sm font-semibold text-[#FFFFFF]">
                {tr('Noch kein Volumen', 'No volume yet')}
              </div>
              <p className="text-xs text-[#8E8E8E] max-w-xs mx-auto leading-relaxed">
                {tr(
                  'Lege im Workout-Tab deine Trainingstage und Übungen an — hier siehst du automatisch deine direkten und indirekten Sätze pro Muskel.',
                  'Create your training days and exercises in the Workout tab — your direct and indirect sets per muscle will appear here automatically.'
                )}
              </p>
            </div>
          ) : (
            <div className="space-y-3.5">
              {rows.map((row) => {
                const scaleMax = Math.max(row.targetMax + 2, row.totalPlanned + 2, 16)
                const directPct = Math.min(100, (row.directPlanned / scaleMax) * 100)
                const indirectPct = Math.min(100 - directPct, (row.indirectPlanned / scaleMax) * 100)

                return (
                  <div key={row.muscle} className="space-y-1.5">
                    <div className="flex items-baseline justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#FFFFFF]">
                        {translateMuscle(row.muscle, lang)}
                      </span>
                      <div className="font-tech text-[11px] flex items-center gap-1.5">
                        <span className="text-[#FFFFFF] font-bold">
                          {row.totalPlanned} {tr('Sets', 'sets')}
                        </span>
                        <span className="text-[#7D7D7D]">
                          ({row.directPlanned}D
                          {row.indirectPlanned > 0 ? ` + ${row.indirectPlanned}I` : ''})
                        </span>
                      </div>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex">
                      <div
                        className="h-full bg-[#FFFFFF] transition-all duration-300"
                        style={{ width: `${directPct}%` }}
                      />
                      <div
                        className="h-full bg-[#666666] transition-all duration-300"
                        style={{ width: `${indirectPct}%` }}
                      />
                    </div>

                    {row.totalCompleted > 0 && (
                      <div className="text-[11px] text-[#8E8E8E]">
                        {tr('Letzte 7 Tage geloggt', 'Logged last 7d')}: {row.directCompleted}{' '}
                        {tr('direkt', 'direct')}
                        {row.indirectCompleted > 0
                          ? ` + ${row.indirectCompleted} ${tr('indirekt', 'indirect')}`
                          : ''}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
