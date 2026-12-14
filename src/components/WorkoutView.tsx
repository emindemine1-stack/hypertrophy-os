import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Clock,
  Dumbbell,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { translateMuscle } from '../i18n/translations'
import type {
  Exercise,
  ExerciseLog,
  TemplateExercise,
  WorkoutLog,
  WorkoutTemplate,
} from '../types/hypertrophy'
import {
  countSessionWorkingSets,
  formatClock,
  formatInputWeight,
  formatWeight,
  getPreviousWorkingSet,
  parseDecimal,
} from '../utils/hypertrophyEngine'
import { AddExerciseModal } from './AddExerciseModal'

interface WorkoutViewProps {
  workouts: WorkoutTemplate[]
  exercises: Exercise[]
  activeWorkout: WorkoutLog | null
  workoutHistory: WorkoutLog[]
  elapsedSec: number
  onCreateDay: (name: string) => void
  onRenameDay: (dayId: string, name: string) => void
  onMoveDay: (dayId: string, direction: 'up' | 'down') => void
  onDeleteDay: (dayId: string) => void
  onAddExerciseToDay: (
    dayId: string,
    exerciseId: string,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onCreateExerciseAndAddToDay: (
    dayId: string,
    exercise: Exercise,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onUpdateDayExercise: (
    dayId: string,
    templateExerciseId: string,
    patch: Partial<TemplateExercise>
  ) => void
  onMoveDayExercise: (
    dayId: string,
    templateExerciseId: string,
    direction: 'up' | 'down'
  ) => void
  onDeleteDayExercise: (dayId: string, templateExerciseId: string) => void
  onStartWorkout: (dayId: string) => void
  onFinishWorkout: () => void
  onDiscardWorkout: () => void
  onUpdateSetField: (
    exLogId: string,
    setId: string,
    field: 'weight' | 'reps',
    value: string
  ) => void
  onStepSetField: (
    exLogId: string,
    setId: string,
    field: 'weight' | 'reps',
    delta: number
  ) => void
  onToggleSetComplete: (exLogId: string, setId: string) => void
  onAddSetToExercise: (exLogId: string) => void
  onRemoveSetFromExercise: (exLogId: string, setId: string) => void
  onUpdateExerciseNote: (exLogId: string, note: string) => void
  onSwapActiveExercise: (exLogId: string, newExerciseId: string) => void
  onCreateAndSwapActiveExercise: (exLogId: string, newExercise: Exercise) => void
  onAddExerciseToActive: (
    exerciseId: string,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onCreateAndAddExerciseToActive: (
    exercise: Exercise,
    sets: number,
    repsMin: number,
    repsMax: number,
    restSec: number
  ) => void
  onRemoveExerciseFromActive: (exLogId: string) => void
  onOpenAiCoach: () => void
}

export function WorkoutView(props: WorkoutViewProps) {
  const { lang, tr, locale } = useLanguage()
  const {
    workouts,
    exercises,
    activeWorkout,
    workoutHistory,
    elapsedSec,
    onCreateDay,
    onRenameDay,
    onMoveDay,
    onDeleteDay,
    onAddExerciseToDay,
    onCreateExerciseAndAddToDay,
    onUpdateDayExercise,
    onMoveDayExercise,
    onDeleteDayExercise,
    onStartWorkout,
    onFinishWorkout,
    onDiscardWorkout,
    onUpdateSetField,
    onStepSetField,
    onToggleSetComplete,
    onAddSetToExercise,
    onRemoveSetFromExercise,
    onUpdateExerciseNote,
    onSwapActiveExercise,
    onCreateAndSwapActiveExercise,
    onAddExerciseToActive,
    onCreateAndAddExerciseToActive,
    onRemoveExerciseFromActive,
    onOpenAiCoach,
  } = props

  const [viewingDaysWhileActive, setViewingDaysWhileActive] = useState(false)
  const [creatingDay, setCreatingDay] = useState(false)
  const [newDayName, setNewDayName] = useState('')
  const [editingDayId, setEditingDayId] = useState<string | null>(null)
  const [addModalDayId, setAddModalDayId] = useState<string | null>(null)
  const [addToActiveOpen, setAddToActiveOpen] = useState(false)
  const [swapExLogId, setSwapExLogId] = useState<string | null>(null)
  const [confirmFinish, setConfirmFinish] = useState(false)

  const exerciseMap = new Map(exercises.map((e) => [e.id, e]))
  const showActiveScreen = Boolean(activeWorkout) && !viewingDaysWhileActive

  const handleCreateDaySubmit = () => {
    const trimmed = newDayName.trim()
    if (!trimmed) return
    onCreateDay(trimmed)
    setNewDayName('')
    setCreatingDay(false)
  }

  // =========================================================================
  // VIEW A: ACTIVE WORKOUT
  // =========================================================================
  if (showActiveScreen && activeWorkout) {
    const counts = countSessionWorkingSets(activeWorkout)
    const pct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0

    return (
      <div className="pb-32">
        <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setViewingDaysWhileActive(true)}
                aria-label={tr('Zu Trainingstagen', 'Back to training days')}
                className="touch-btn w-9 h-9 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#FFFFFF] shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold tracking-tight text-[#FFFFFF] truncate">
                  {activeWorkout.workout_name}
                </h1>
                <div className="flex items-center gap-2 text-xs text-[#8E8E8E]">
                  <span className="inline-flex items-center gap-1 font-tech">
                    <Clock className="w-3 h-3" />
                    {formatClock(elapsedSec)}
                  </span>
                  <span>·</span>
                  <span className="font-tech">
                    {counts.completed}/{counts.total} {tr('Sätze', 'sets')}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setAddToActiveOpen(true)}
              className="touch-btn h-9 px-3 rounded-full bg-[#181818] border border-white/[0.14] text-xs font-semibold text-[#FFFFFF] flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{tr('Übung', 'Exercise')}</span>
            </button>
          </div>

          <div className="mt-2.5 h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
            <div
              className="h-full bg-[#FFFFFF] transition-all duration-300"
              style={{ width: `${pct}%` }}
            />
          </div>
        </header>

        <div className="px-3 pt-3.5 space-y-3">
          {activeWorkout.exercises.length === 0 ? (
            <div className="n-card p-6 text-center space-y-3">
              <p className="text-sm text-[#9E9E9E]">
                {tr('Noch keine Übungen in diesem Workout.', 'No exercises in this workout yet.')}
              </p>
              <button
                type="button"
                onClick={() => setAddToActiveOpen(true)}
                className="touch-btn h-11 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{tr('Übung hinzufügen', 'Add exercise')}</span>
              </button>
            </div>
          ) : (
            activeWorkout.exercises.map((exLog) => (
              <CompactExerciseCard
                key={exLog.id}
                exLog={exLog}
                exercise={exerciseMap.get(exLog.exercise_id)}
                workoutHistory={workoutHistory}
                onUpdateSetField={onUpdateSetField}
                onStepSetField={onStepSetField}
                onToggleSetComplete={onToggleSetComplete}
                onAddSet={() => onAddSetToExercise(exLog.id)}
                onRemoveSet={(setId) => onRemoveSetFromExercise(exLog.id, setId)}
                onUpdateNote={(note) => onUpdateExerciseNote(exLog.id, note)}
                onOpenSwap={() => setSwapExLogId(exLog.id)}
                onRemoveExercise={() => onRemoveExerciseFromActive(exLog.id)}
              />
            ))
          )}

          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => setAddToActiveOpen(true)}
              className="touch-btn w-full h-11 rounded-full bg-[#151515] border border-white/[0.14] text-sm font-semibold text-[#FFFFFF] flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Übung hinzufügen', 'Add exercise')}</span>
            </button>

            {!confirmFinish ? (
              <button
                type="button"
                onClick={() => setConfirmFinish(true)}
                className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>{tr('Workout beenden', 'Finish workout')}</span>
              </button>
            ) : (
              <div className="n-card p-3.5 space-y-2.5 animate-pop">
                <p className="text-xs text-[#CCCCCC] text-center">
                  {tr(
                    `Workout speichern (${counts.completed} von ${counts.total} Sätzen abgehakt)?`,
                    `Save workout (${counts.completed} of ${counts.total} sets completed)?`
                  )}
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmFinish(false)}
                    className="touch-btn h-10 rounded-full bg-[#1C1C1C] text-xs font-semibold text-[#CCCCCC]"
                  >
                    {tr('Weiter', 'Resume')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmFinish(false)
                      setViewingDaysWhileActive(false)
                      onDiscardWorkout()
                    }}
                    className="touch-btn h-10 rounded-full bg-[#1C1C1C] border border-white/[0.12] text-xs font-semibold text-[#9E9E9E]"
                  >
                    {tr('Verwerfen', 'Discard')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmFinish(false)
                      setViewingDaysWhileActive(false)
                      onFinishWorkout()
                    }}
                    className="touch-btn h-10 rounded-full bg-[#FFFFFF] text-xs font-bold text-[#000000]"
                  >
                    {tr('Speichern', 'Save')}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {addToActiveOpen && (
          <AddExerciseModal
            title={tr('Übung zum Workout hinzufügen', 'Add exercise to workout')}
            exercises={exercises}
            onSelectExisting={(exId, sets, rMin, rMax, rest) =>
              onAddExerciseToActive(exId, sets, rMin, rMax, rest)
            }
            onCreateCustom={(ex, sets, rMin, rMax, rest) =>
              onCreateAndAddExerciseToActive(ex, sets, rMin, rMax, rest)
            }
            onClose={() => setAddToActiveOpen(false)}
          />
        )}

        {swapExLogId && (
          <AddExerciseModal
            title={tr('Übung tauschen', 'Swap exercise')}
            showTargets={false}
            exercises={exercises}
            onSelectExisting={(exId) => onSwapActiveExercise(swapExLogId, exId)}
            onCreateCustom={(ex) => onCreateAndSwapActiveExercise(swapExLogId, ex)}
            onClose={() => setSwapExLogId(null)}
          />
        )}
      </div>
    )
  }

  // =========================================================================
  // VIEW B: WORKOUT START PAGE (MANUAL SPLITS & DAYS)
  // =========================================================================
  return (
    <div className="pb-28">
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Workout</h1>
            <p className="text-xs text-[#8E8E8E] truncate">
              {tr('Eigene Splits & Trainingstage', 'Custom splits & training days')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onOpenAiCoach}
              className="touch-btn h-9 px-3 rounded-full bg-[#161616] border border-white/[0.16] text-[#FFFFFF] text-xs font-semibold flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{tr('AI Coach', 'AI Coach')}</span>
            </button>
            <button
              type="button"
              onClick={() => setCreatingDay((v) => !v)}
              className="touch-btn h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center gap-1"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('Tag', 'Day')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-3.5">
        {activeWorkout && (
          <button
            type="button"
            onClick={() => setViewingDaysWhileActive(false)}
            className="touch-btn w-full n-card p-3.5 border-[#D71921]/60 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D71921]">
                <span className="w-2 h-2 rounded-full bg-[#D71921] n-pulse" />
                <span>{tr('Laufendes Workout', 'Active workout')}</span>
              </div>
              <div className="text-sm font-bold text-[#FFFFFF] truncate mt-0.5">
                {activeWorkout.workout_name} · {formatClock(elapsedSec)}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0">
              {tr('Fortsetzen', 'Resume')}
            </span>
          </button>
        )}

        {creatingDay && (
          <div className="n-card p-4 space-y-3 animate-pop">
            <div className="text-sm font-bold text-[#FFFFFF]">
              {tr('Neuer Trainingstag', 'New training day')}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newDayName}
                onChange={(e) => setNewDayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateDaySubmit()
                }}
                placeholder={tr(
                  'z. B. Push, Pull, Beine, Oberkörper…',
                  'e.g. Push, Pull, Legs, Upper…'
                )}
                autoFocus
                className="flex-1 min-w-0 w-full h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.16] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                type="button"
                disabled={!newDayName.trim()}
                onClick={handleCreateDaySubmit}
                className="touch-btn h-11 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
              >
                {tr('Anlegen', 'Create')}
              </button>
            </div>
          </div>
        )}

        {workouts.length === 0 ? (
          <div className="n-card p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#1A1A1A] border border-white/[0.1] flex items-center justify-center text-[#FFFFFF]">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#FFFFFF]">
                {tr('Noch keine Trainingstage', 'No training days yet')}
              </h2>
              <p className="text-xs text-[#8E8E8E] leading-relaxed">
                {tr(
                  'Lege deinen eigenen Split manuell an — oder lass dir vom AI Coach anhand deiner Tage, Fokus-Muskeln & PDFs einen Plan bauen.',
                  'Create your own split manually — or let the AI Coach build a custom plan from your days, focus muscles & PDFs.'
                )}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setCreatingDay(true)}
                className="touch-btn h-11 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>{tr('Ersten Trainingstag anlegen', 'Create first training day')}</span>
              </button>
              <button
                type="button"
                onClick={onOpenAiCoach}
                className="touch-btn h-11 px-5 rounded-full bg-[#161616] border border-white/[0.16] text-[#FFFFFF] text-sm font-semibold inline-flex items-center justify-center gap-1.5"
              >
                <Sparkles className="w-4 h-4" />
                <span>{tr('Mit AI Coach erstellen', 'Build with AI Coach')}</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {workouts.map((day, idx) => {
              const isEditing = editingDayId === day.id
              const totalSets = day.exercises.reduce((sum, te) => sum + te.working_sets, 0)

              return (
                <section key={day.id} className="n-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          type="text"
                          value={day.name}
                          onChange={(e) => onRenameDay(day.id, e.target.value)}
                          aria-label={tr('Trainingstag umbenennen', 'Rename training day')}
                          className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.2] text-sm font-bold text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                        />
                      ) : (
                        <h2 className="text-base font-bold text-[#FFFFFF] truncate">{day.name}</h2>
                      )}
                      <div className="text-xs text-[#8E8E8E] mt-0.5">
                        {day.exercises.length}{' '}
                        {day.exercises.length === 1
                          ? tr('Übung', 'exercise')
                          : tr('Übungen', 'exercises')}{' '}
                        · {totalSets} {tr('Sätze', 'sets')}
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={tr('Bearbeiten', 'Edit')}
                        onClick={() => setEditingDayId(isEditing ? null : day.id)}
                        className={`touch-btn h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1 border ${
                          isEditing
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#181818] border-white/[0.12] text-[#CCCCCC]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isEditing ? tr('Fertig', 'Done') : tr('Bearbeiten', 'Edit')}</span>
                      </button>

                      {!isEditing && (
                        <button
                          type="button"
                          onClick={() => {
                            setViewingDaysWhileActive(false)
                            onStartWorkout(day.id)
                          }}
                          className="touch-btn h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center gap-1"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Start</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {!isEditing && day.exercises.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {day.exercises.map((te) => {
                        const ex = exerciseMap.get(te.exercise_id)
                        return (
                          <span
                            key={te.id}
                            className="px-2.5 py-1 rounded-full bg-[#171717] border border-white/[0.08] text-[11px] text-[#CCCCCC]"
                          >
                            {ex?.name ?? tr('Übung', 'Exercise')} · {te.working_sets}×
                            {te.target_reps_min}–{te.target_reps_max}
                          </span>
                        )
                      })}
                    </div>
                  )}

                  {!isEditing && day.exercises.length === 0 && (
                    <button
                      type="button"
                      onClick={() => setAddModalDayId(day.id)}
                      className="touch-btn w-full h-9 rounded-full bg-[#171717] border border-dashed border-white/[0.16] text-xs font-medium text-[#9E9E9E] flex items-center justify-center gap-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{tr('Übungen hinzufügen', 'Add exercises')}</span>
                    </button>
                  )}

                  {isEditing && (
                    <div className="space-y-3 pt-2 n-divider animate-pop">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveDay(day.id, 'up')}
                            aria-label={tr('Nach oben', 'Move up')}
                            className="touch-btn w-8 h-8 rounded-full bg-[#1B1B1B] border border-white/[0.1] disabled:opacity-30 flex items-center justify-center text-[#FFFFFF]"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === workouts.length - 1}
                            onClick={() => onMoveDay(day.id, 'down')}
                            aria-label={tr('Nach unten', 'Move down')}
                            className="touch-btn w-8 h-8 rounded-full bg-[#1B1B1B] border border-white/[0.1] disabled:opacity-30 flex items-center justify-center text-[#FFFFFF]"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDayId(null)
                            onDeleteDay(day.id)
                          }}
                          className="touch-btn h-8 px-3 rounded-full bg-[#1A0D0E] border border-[#D71921]/40 text-xs font-semibold text-[#D71921] flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{tr('Tag löschen', 'Delete day')}</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        {day.exercises.map((te, eIdx) => {
                          const ex = exerciseMap.get(te.exercise_id)
                          const rest = te.rest_sec_override ?? ex?.default_rest_sec ?? 120
                          return (
                            <div key={te.id} className="n-card-soft p-3 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#FFFFFF] truncate">
                                    {ex?.name ?? tr('Übung', 'Exercise')}
                                  </div>
                                  <div className="text-[11px] text-[#8E8E8E]">
                                    {ex
                                      ? translateMuscle(ex.primary_muscle, lang)
                                      : tr('Allgemein', 'General')}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={eIdx === 0}
                                    onClick={() => onMoveDayExercise(day.id, te.id, 'up')}
                                    aria-label={tr('Übung nach oben', 'Move exercise up')}
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] disabled:opacity-30 flex items-center justify-center text-[#CCCCCC]"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={eIdx === day.exercises.length - 1}
                                    onClick={() => onMoveDayExercise(day.id, te.id, 'down')}
                                    aria-label={tr('Übung nach unten', 'Move exercise down')}
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] disabled:opacity-30 flex items-center justify-center text-[#CCCCCC]"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteDayExercise(day.id, te.id)}
                                    aria-label={tr('Übung entfernen', 'Remove exercise')}
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] flex items-center justify-center text-[#8E8E8E] hover:text-[#FFFFFF]"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              <div className="grid grid-cols-3 gap-1.5 text-center font-tech text-[11px]">
                                <div className="rounded-xl bg-[#0D0D0D] px-2 py-1.5 flex items-center justify-between">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        working_sets: Math.max(1, te.working_sets - 1),
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    −
                                  </button>
                                  <span className="font-bold text-[#FFFFFF]">
                                    {te.working_sets} {tr('S', 'S')}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        working_sets: Math.min(10, te.working_sets + 1),
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    +
                                  </button>
                                </div>

                                <div className="rounded-xl bg-[#0D0D0D] px-2 py-1.5 flex items-center justify-between">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        target_reps_min: Math.max(1, te.target_reps_min - 1),
                                        target_reps_max: Math.max(2, te.target_reps_max - 1),
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    −
                                  </button>
                                  <span className="font-bold text-[#FFFFFF]">
                                    {te.target_reps_min}–{te.target_reps_max}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        target_reps_min: te.target_reps_min + 1,
                                        target_reps_max: te.target_reps_max + 1,
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    +
                                  </button>
                                </div>

                                <div className="rounded-xl bg-[#0D0D0D] px-2 py-1.5 flex items-center justify-between">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        rest_sec_override: Math.max(30, rest - 30),
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    −
                                  </button>
                                  <span className="font-bold text-[#FFFFFF]">{rest}s</span>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdateDayExercise(day.id, te.id, {
                                        rest_sec_override: Math.min(300, rest + 30),
                                      })
                                    }
                                    className="w-5 h-5 rounded-full bg-[#222222] text-[#FFFFFF]"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          )
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setAddModalDayId(day.id)}
                        className="touch-btn w-full h-10 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Plus className="w-4 h-4" />
                        <span>{tr('Übung hinzufügen', 'Add exercise')}</span>
                      </button>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}

        {workoutHistory.length > 0 && (
          <section className="pt-2 space-y-2">
            <h3 className="text-xs font-semibold text-[#8E8E8E] px-1">
              {tr('Letzte Workouts', 'Recent workouts')}
            </h3>
            <div className="space-y-1.5">
              {workoutHistory.slice(0, 4).map((log) => {
                const c = countSessionWorkingSets(log)
                const dateStr = new Date(log.finished_at ?? log.started_at).toLocaleDateString(
                  locale,
                  { day: '2-digit', month: '2-digit' }
                )
                return (
                  <div
                    key={log.id}
                    className="n-card-soft px-3.5 py-2.5 flex items-center justify-between text-xs"
                  >
                    <span className="font-semibold text-[#FFFFFF] truncate">
                      {log.workout_name}
                    </span>
                    <span className="font-tech text-[#8E8E8E] shrink-0">
                      {dateStr} · {c.completed} {tr('Sätze', 'sets')}
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>

      {addModalDayId && (
        <AddExerciseModal
          title={tr('Übung zum Tag hinzufügen', 'Add exercise to day')}
          exercises={exercises}
          onSelectExisting={(exId, sets, rMin, rMax, rest) =>
            onAddExerciseToDay(addModalDayId, exId, sets, rMin, rMax, rest)
          }
          onCreateCustom={(ex, sets, rMin, rMax, rest) =>
            onCreateExerciseAndAddToDay(addModalDayId, ex, sets, rMin, rMax, rest)
          }
          onClose={() => setAddModalDayId(null)}
        />
      )}
    </div>
  )
}

interface CompactExerciseCardProps {
  exLog: ExerciseLog
  exercise?: Exercise
  workoutHistory: WorkoutLog[]
  onUpdateSetField: (
    exLogId: string,
    setId: string,
    field: 'weight' | 'reps',
    value: string
  ) => void
  onStepSetField: (
    exLogId: string,
    setId: string,
    field: 'weight' | 'reps',
    delta: number
  ) => void
  onToggleSetComplete: (exLogId: string, setId: string) => void
  onAddSet: () => void
  onRemoveSet: (setId: string) => void
  onUpdateNote: (note: string) => void
  onOpenSwap: () => void
  onRemoveExercise: () => void
}

function CompactExerciseCard({
  exLog,
  exercise,
  workoutHistory,
  onUpdateSetField,
  onStepSetField,
  onToggleSetComplete,
  onAddSet,
  onRemoveSet,
  onUpdateNote,
  onOpenSwap,
  onRemoveExercise,
}: CompactExerciseCardProps) {
  const { lang, tr } = useLanguage()
  const workingSets = exLog.sets.filter((s) => s.set_type === 'working')

  return (
    <section className="n-card p-3 space-y-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#FFFFFF] leading-tight truncate">
            {exercise?.name ?? tr('Übung', 'Exercise')}
          </h2>
          <div className="text-[11px] text-[#8E8E8E] mt-0.5">
            {exercise ? translateMuscle(exercise.primary_muscle, lang) : tr('Muskel', 'Muscle')} ·{' '}
            {tr('Ziel', 'Target')} {exLog.target_reps_min}–{exLog.target_reps_max}{' '}
            {tr('Wdh', 'reps')} · {exLog.rest_sec}s {tr('Pause', 'rest')}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSwap}
            className="touch-btn h-8 px-2.5 rounded-full bg-[#1A1A1A] border border-white/[0.12] text-[11px] font-semibold text-[#CCCCCC] flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{tr('Übung tauschen', 'Swap')}</span>
          </button>
          <button
            type="button"
            aria-label={tr('Übung entfernen', 'Remove exercise')}
            onClick={onRemoveExercise}
            className="touch-btn w-8 h-8 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#7D7D7D] hover:text-[#FFFFFF]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <input
        type="text"
        value={exLog.note ?? ''}
        onChange={(e) => onUpdateNote(e.target.value)}
        placeholder={tr('Kurze Notiz (optional)…', 'Short note (optional)…')}
        className="w-full h-9 px-3 rounded-xl bg-[#0A0A0A] border border-white/[0.08] text-xs text-[#CCCCCC] placeholder:text-[#555555] focus:outline-none focus:border-white/[0.25]"
      />

      <div className="grid grid-cols-[20px_50px_1fr_1fr_36px] items-center gap-1.5 px-1 text-[10px] font-semibold text-[#7D7D7D] uppercase">
        <span className="text-center">#</span>
        <span className="truncate">{tr('Letztes', 'Last')}</span>
        <span className="text-center">KG</span>
        <span className="text-center">{tr('WDH', 'REPS')}</span>
        <span className="text-center">✓</span>
      </div>

      <div className="space-y-1.5">
        {workingSets.map((set, idx) => {
          const prev = getPreviousWorkingSet(workoutHistory, exLog.exercise_id, idx + 1)
          const prevWeightNum = prev ? parseDecimal(prev.weight) : null
          const prevLabel =
            prev && prevWeightNum !== null && prev.reps
              ? `${formatWeight(prevWeightNum)}×${prev.reps}`
              : prev?.reps
                ? `—×${prev.reps}`
                : '—'

          return (
            <div
              key={set.id}
              className={`grid grid-cols-[20px_50px_1fr_1fr_36px] items-center gap-1.5 rounded-2xl px-1 py-1 transition-colors ${
                set.completed
                  ? 'bg-white/[0.08] border border-white/[0.16]'
                  : 'bg-[#0B0B0B] border border-white/[0.07]'
              }`}
            >
              <span className="font-tech text-xs font-bold text-center text-[#9E9E9E]">
                {idx + 1}
              </span>

              <button
                type="button"
                disabled={!prev}
                onClick={() => {
                  if (!prev) return
                  if (prev.weight) {
                    const w = parseDecimal(prev.weight)
                    onUpdateSetField(
                      exLog.id,
                      set.id,
                      'weight',
                      w !== null ? formatInputWeight(w) : prev.weight
                    )
                  }
                  if (prev.reps) {
                    onUpdateSetField(exLog.id, set.id, 'reps', prev.reps)
                  }
                }}
                title={tr('Letzten Wert übernehmen', 'Copy last values')}
                className="font-tech text-[11px] text-[#7D7D7D] truncate text-left disabled:cursor-default"
              >
                {prevLabel}
              </button>

              <div className="flex items-center h-9 rounded-full bg-[#151515] border border-white/[0.1] px-0.5">
                <button
                  type="button"
                  aria-label={tr('Gewicht verringern', 'Decrease weight')}
                  onClick={() => onStepSetField(exLog.id, set.id, 'weight', -2.5)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`${tr('Satz', 'Set')} ${idx + 1} kg`}
                  value={set.weight}
                  placeholder="0"
                  onChange={(e) => onUpdateSetField(exLog.id, set.id, 'weight', e.target.value)}
                  className="w-full min-w-0 bg-transparent text-center font-tech text-sm font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none px-0.5"
                />
                <button
                  type="button"
                  aria-label={tr('Gewicht erhöhen', 'Increase weight')}
                  onClick={() => onStepSetField(exLog.id, set.id, 'weight', 2.5)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  +
                </button>
              </div>

              <div className="flex items-center h-9 rounded-full bg-[#151515] border border-white/[0.1] px-0.5">
                <button
                  type="button"
                  aria-label={tr('Wiederholungen verringern', 'Decrease reps')}
                  onClick={() => onStepSetField(exLog.id, set.id, 'reps', -1)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`${tr('Satz', 'Set')} ${idx + 1} ${tr('Wiederholungen', 'reps')}`}
                  value={set.reps}
                  placeholder="0"
                  onChange={(e) => onUpdateSetField(exLog.id, set.id, 'reps', e.target.value)}
                  className="w-full min-w-0 bg-transparent text-center font-tech text-sm font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none px-0.5"
                />
                <button
                  type="button"
                  aria-label={tr('Wiederholungen erhöhen', 'Increase reps')}
                  onClick={() => onStepSetField(exLog.id, set.id, 'reps', 1)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                aria-label={`${tr('Satz', 'Set')} ${idx + 1} ${tr('abhaken', 'complete')}`}
                onClick={() => onToggleSetComplete(exLog.id, set.id)}
                className={`touch-btn w-9 h-9 rounded-full flex items-center justify-center border ${
                  set.completed
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#1C1C1C] border-white/[0.16] text-[#8E8E8E]'
                }`}
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
              </button>
            </div>
          )
        })}
      </div>

      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={onAddSet}
          className="touch-btn flex-1 h-9 rounded-full bg-[#171717] border border-white/[0.1] text-xs font-semibold text-[#CCCCCC] flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{tr('Satz hinzufügen', 'Add set')}</span>
        </button>
        {workingSets.length > 1 && (
          <button
            type="button"
            aria-label={tr('Letzten Satz entfernen', 'Remove last set')}
            onClick={() => onRemoveSet(workingSets[workingSets.length - 1].id)}
            className="touch-btn h-9 px-3 rounded-full bg-[#171717] border border-white/[0.08] text-xs text-[#7D7D7D]"
          >
            − {tr('Satz', 'Set')}
          </button>
        )}
      </div>
    </section>
  )
}
