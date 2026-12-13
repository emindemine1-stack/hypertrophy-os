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
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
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
  // Split & Day Management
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
  // Active Workout Actions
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
}

export function WorkoutView(props: WorkoutViewProps) {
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
  // VIEW A: AKTIVES WORKOUT (RADIKAL ENTSCHLACKT, EINHAND-KOMPAKT)
  // =========================================================================
  if (showActiveScreen && activeWorkout) {
    const counts = countSessionWorkingSets(activeWorkout)
    const pct = counts.total > 0 ? Math.round((counts.completed / counts.total) * 100) : 0

    return (
      <div className="pb-32">
        {/* iOS Safe-Area Sticky Header */}
        <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setViewingDaysWhileActive(true)}
                aria-label="Zu Trainingstagen"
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
                    {counts.completed}/{counts.total} Sätze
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
              <span>Übung</span>
            </button>
          </div>

          {/* Slim progress bar */}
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
                Noch keine Übungen in diesem Workout.
              </p>
              <button
                type="button"
                onClick={() => setAddToActiveOpen(true)}
                className="touch-btn h-11 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Übung hinzufügen</span>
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

          {/* Add Exercise & Finish Workout Footer */}
          <div className="pt-2 space-y-2.5">
            <button
              type="button"
              onClick={() => setAddToActiveOpen(true)}
              className="touch-btn w-full h-11 rounded-full bg-[#151515] border border-white/[0.14] text-sm font-semibold text-[#FFFFFF] flex items-center justify-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Übung hinzufügen</span>
            </button>

            {!confirmFinish ? (
              <button
                type="button"
                onClick={() => setConfirmFinish(true)}
                className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4 stroke-[2.5]" />
                <span>Workout beenden</span>
              </button>
            ) : (
              <div className="n-card p-3.5 space-y-2.5 animate-pop">
                <p className="text-xs text-[#CCCCCC] text-center">
                  Workout speichern ({counts.completed} von {counts.total} Sätzen abgehakt)?
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setConfirmFinish(false)}
                    className="touch-btn h-10 rounded-full bg-[#1C1C1C] text-xs font-semibold text-[#CCCCCC]"
                  >
                    Weiter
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
                    Verwerfen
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
                    Speichern
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Add Exercise to Active Workout Modal */}
        {addToActiveOpen && (
          <AddExerciseModal
            title="Übung zum Workout hinzufügen"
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

        {/* Swap Exercise Modal */}
        {swapExLogId && (
          <AddExerciseModal
            title="Übung tauschen"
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
  // VIEW B: WORKOUT-STARTSEITE (EIGENE SPLITS & TRAININGSTAGE MANUELL)
  // =========================================================================
  return (
    <div className="pb-28">
      {/* iOS Safe-Area Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Workout</h1>
            <p className="text-xs text-[#8E8E8E]">Eigene Splits & Trainingstage</p>
          </div>
          <button
            type="button"
            onClick={() => setCreatingDay((v) => !v)}
            className="touch-btn h-9 px-3.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>Trainingstag</span>
          </button>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-3.5">
        {/* Resume Active Workout Banner if paused in background */}
        {activeWorkout && (
          <button
            type="button"
            onClick={() => setViewingDaysWhileActive(false)}
            className="touch-btn w-full n-card p-3.5 border-[#D71921]/60 flex items-center justify-between gap-3 text-left"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#D71921]">
                <span className="w-2 h-2 rounded-full bg-[#D71921] n-pulse" />
                <span>Laufendes Workout</span>
              </div>
              <div className="text-sm font-bold text-[#FFFFFF] truncate mt-0.5">
                {activeWorkout.workout_name} · {formatClock(elapsedSec)}
              </div>
            </div>
            <span className="px-3 py-1.5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold shrink-0">
              Fortsetzen
            </span>
          </button>
        )}

        {/* Create New Training Day Form */}
        {creatingDay && (
          <div className="n-card p-4 space-y-3 animate-pop">
            <div className="text-sm font-bold text-[#FFFFFF]">Neuer Trainingstag</div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newDayName}
                onChange={(e) => setNewDayName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleCreateDaySubmit()
                }}
                placeholder="z. B. Push, Pull, Beine, Oberkörper…"
                autoFocus
                className="flex-1 h-11 px-4 rounded-2xl bg-[#000000] border border-white/[0.16] text-sm text-[#FFFFFF] placeholder:text-[#666666] focus:outline-none focus:border-[#FFFFFF]"
              />
              <button
                type="button"
                disabled={!newDayName.trim()}
                onClick={handleCreateDaySubmit}
                className="touch-btn h-11 px-4 rounded-full bg-[#FFFFFF] disabled:opacity-35 text-[#000000] text-xs font-bold shrink-0"
              >
                Anlegen
              </button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {workouts.length === 0 ? (
          <div className="n-card p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-full bg-[#1A1A1A] border border-white/[0.1] flex items-center justify-center text-[#FFFFFF]">
              <Dumbbell className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h2 className="text-base font-bold text-[#FFFFFF]">Noch keine Trainingstage</h2>
              <p className="text-xs text-[#8E8E8E] leading-relaxed">
                Lege deinen eigenen Split manuell an — z. B. Push, Pull, Beine oder beliebige
                eigene Tage — und füge deine Übungen hinzu.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setCreatingDay(true)}
              className="touch-btn h-11 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-sm font-bold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>Ersten Trainingstag anlegen</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {workouts.map((day, idx) => {
              const isEditing = editingDayId === day.id
              const totalSets = day.exercises.reduce((sum, te) => sum + te.working_sets, 0)

              return (
                <section key={day.id} className="n-card p-4 space-y-3">
                  {/* Day Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <input
                          type="text"
                          value={day.name}
                          onChange={(e) => onRenameDay(day.id, e.target.value)}
                          aria-label="Trainingstag umbenennen"
                          className="w-full h-9 px-3 rounded-xl bg-[#000000] border border-white/[0.2] text-sm font-bold text-[#FFFFFF] focus:outline-none focus:border-[#FFFFFF]"
                        />
                      ) : (
                        <h2 className="text-base font-bold text-[#FFFFFF] truncate">{day.name}</h2>
                      )}
                      <div className="text-xs text-[#8E8E8E] mt-0.5">
                        {day.exercises.length} {day.exercises.length === 1 ? 'Übung' : 'Übungen'} ·{' '}
                        {totalSets} Sätze
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label="Bearbeiten"
                        onClick={() => setEditingDayId(isEditing ? null : day.id)}
                        className={`touch-btn h-9 px-3 rounded-full text-xs font-semibold flex items-center gap-1 border ${
                          isEditing
                            ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                            : 'bg-[#181818] border-white/[0.12] text-[#CCCCCC]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>{isEditing ? 'Fertig' : 'Bearbeiten'}</span>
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

                  {/* Compact Exercise Preview (Collapsed) */}
                  {!isEditing && day.exercises.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {day.exercises.map((te) => {
                        const ex = exerciseMap.get(te.exercise_id)
                        return (
                          <span
                            key={te.id}
                            className="px-2.5 py-1 rounded-full bg-[#171717] border border-white/[0.08] text-[11px] text-[#CCCCCC]"
                          >
                            {ex?.name ?? 'Übung'} · {te.working_sets}×{te.target_reps_min}–
                            {te.target_reps_max}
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
                      <span>Übungen hinzufügen</span>
                    </button>
                  )}

                  {/* Full Day Editor (Sort, Delete, Manage Exercises) */}
                  {isEditing && (
                    <div className="space-y-3 pt-2 n-divider animate-pop">
                      {/* Day Sort & Delete Controls */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => onMoveDay(day.id, 'up')}
                            aria-label="Nach oben"
                            className="touch-btn w-8 h-8 rounded-full bg-[#1B1B1B] border border-white/[0.1] disabled:opacity-30 flex items-center justify-center text-[#FFFFFF]"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === workouts.length - 1}
                            onClick={() => onMoveDay(day.id, 'down')}
                            aria-label="Nach unten"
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
                          <span>Tag löschen</span>
                        </button>
                      </div>

                      {/* Exercise List inside Editor */}
                      <div className="space-y-2">
                        {day.exercises.map((te, eIdx) => {
                          const ex = exerciseMap.get(te.exercise_id)
                          const rest = te.rest_sec_override ?? ex?.default_rest_sec ?? 120
                          return (
                            <div key={te.id} className="n-card-soft p-3 space-y-2">
                              <div className="flex items-center justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="text-sm font-semibold text-[#FFFFFF] truncate">
                                    {ex?.name ?? 'Übung'}
                                  </div>
                                  <div className="text-[11px] text-[#8E8E8E]">
                                    {ex?.primary_muscle ?? 'Allgemein'}
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    disabled={eIdx === 0}
                                    onClick={() => onMoveDayExercise(day.id, te.id, 'up')}
                                    aria-label="Übung nach oben"
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] disabled:opacity-30 flex items-center justify-center text-[#CCCCCC]"
                                  >
                                    <ArrowUp className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={eIdx === day.exercises.length - 1}
                                    onClick={() => onMoveDayExercise(day.id, te.id, 'down')}
                                    aria-label="Übung nach unten"
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] disabled:opacity-30 flex items-center justify-center text-[#CCCCCC]"
                                  >
                                    <ArrowDown className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteDayExercise(day.id, te.id)}
                                    aria-label="Übung entfernen"
                                    className="touch-btn w-7 h-7 rounded-full bg-[#222222] flex items-center justify-center text-[#8E8E8E] hover:text-[#FFFFFF]"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              </div>

                              {/* Inline Targets: Sätze, Ziel-Wdh, Pause */}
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
                                    {te.working_sets} S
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
                        <span>Übung hinzufügen</span>
                      </button>
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        )}

        {/* Recent Completed Workouts */}
        {workoutHistory.length > 0 && (
          <section className="pt-2 space-y-2">
            <h3 className="text-xs font-semibold text-[#8E8E8E] px-1">Letzte Workouts</h3>
            <div className="space-y-1.5">
              {workoutHistory.slice(0, 4).map((log) => {
                const c = countSessionWorkingSets(log)
                const dateStr = new Date(log.finished_at ?? log.started_at).toLocaleDateString(
                  'de-DE',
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
                      {dateStr} · {c.completed} Sätze
                    </span>
                  </div>
                )
              })}
            </div>
          </section>
        )}
      </div>

      {/* Add Exercise to Day Modal */}
      {addModalDayId && (
        <AddExerciseModal
          title="Übung zum Tag hinzufügen"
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

// ============================================================================
// ULTRA-COMPACT ONE-HANDED EXERCISE CARD (ACTIVE WORKOUT)
// Strictly: Name, Optional Note, Swap Button, Single-Row Sets, + Satz
// ============================================================================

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
  const workingSets = exLog.sets.filter((s) => s.set_type === 'working')

  return (
    <section className="n-card p-3 space-y-2.5">
      {/* Exercise Title + Swap Button */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-base font-bold text-[#FFFFFF] leading-tight truncate">
            {exercise?.name ?? 'Übung'}
          </h2>
          <div className="text-[11px] text-[#8E8E8E] mt-0.5">
            {exercise?.primary_muscle ?? 'Muskel'} · Ziel {exLog.target_reps_min}–
            {exLog.target_reps_max} Wdh · {exLog.rest_sec}s Pause
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onOpenSwap}
            className="touch-btn h-8 px-2.5 rounded-full bg-[#1A1A1A] border border-white/[0.12] text-[11px] font-semibold text-[#CCCCCC] flex items-center gap-1"
          >
            <RefreshCw className="w-3 h-3" />
            <span>Übung tauschen</span>
          </button>
          <button
            type="button"
            aria-label="Übung entfernen"
            onClick={onRemoveExercise}
            className="touch-btn w-8 h-8 rounded-full bg-[#1A1A1A] flex items-center justify-center text-[#7D7D7D] hover:text-[#FFFFFF]"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Optional Compact Note Field */}
      <input
        type="text"
        value={exLog.note ?? ''}
        onChange={(e) => onUpdateNote(e.target.value)}
        placeholder="Kurze Notiz (optional)…"
        className="w-full h-9 px-3 rounded-xl bg-[#0A0A0A] border border-white/[0.08] text-xs text-[#CCCCCC] placeholder:text-[#555555] focus:outline-none focus:border-white/[0.25]"
      />

      {/* Compact Single-Row Table Header */}
      <div className="grid grid-cols-[20px_50px_1fr_1fr_36px] items-center gap-1.5 px-1 text-[10px] font-semibold text-[#7D7D7D] uppercase">
        <span className="text-center">#</span>
        <span className="truncate">Letztes</span>
        <span className="text-center">KG</span>
        <span className="text-center">WDH</span>
        <span className="text-center">✓</span>
      </div>

      {/* Single-Row Working Sets */}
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
              {/* Satz-Nr */}
              <span className="font-tech text-xs font-bold text-center text-[#9E9E9E]">
                {idx + 1}
              </span>

              {/* Letztes Mal */}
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
                title="Letzten Wert übernehmen"
                className="font-tech text-[11px] text-[#7D7D7D] truncate text-left disabled:cursor-default"
              >
                {prevLabel}
              </button>

              {/* KG Input mit -/+ */}
              <div className="flex items-center h-9 rounded-full bg-[#151515] border border-white/[0.1] px-0.5">
                <button
                  type="button"
                  aria-label="Gewicht verringern"
                  onClick={() => onStepSetField(exLog.id, set.id, 'weight', -2.5)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={`Satz ${idx + 1} Gewicht in kg`}
                  value={set.weight}
                  placeholder="0"
                  onChange={(e) => onUpdateSetField(exLog.id, set.id, 'weight', e.target.value)}
                  className="w-full min-w-0 bg-transparent text-center font-tech text-sm font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none px-0.5"
                />
                <button
                  type="button"
                  aria-label="Gewicht erhöhen"
                  onClick={() => onStepSetField(exLog.id, set.id, 'weight', 2.5)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  +
                </button>
              </div>

              {/* WDH Input mit -/+ (NEVER STR!) */}
              <div className="flex items-center h-9 rounded-full bg-[#151515] border border-white/[0.1] px-0.5">
                <button
                  type="button"
                  aria-label="Wiederholungen verringern"
                  onClick={() => onStepSetField(exLog.id, set.id, 'reps', -1)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  −
                </button>
                <input
                  type="text"
                  inputMode="numeric"
                  aria-label={`Satz ${idx + 1} Wiederholungen`}
                  value={set.reps}
                  placeholder="0"
                  onChange={(e) => onUpdateSetField(exLog.id, set.id, 'reps', e.target.value)}
                  className="w-full min-w-0 bg-transparent text-center font-tech text-sm font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none px-0.5"
                />
                <button
                  type="button"
                  aria-label="Wiederholungen erhöhen"
                  onClick={() => onStepSetField(exLog.id, set.id, 'reps', 1)}
                  className="touch-btn w-6 h-7 rounded-full bg-[#222222] text-xs font-bold text-[#FFFFFF] flex items-center justify-center shrink-0"
                >
                  +
                </button>
              </div>

              {/* Abhaken-Button */}
              <button
                type="button"
                aria-label={`Satz ${idx + 1} abhaken`}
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

      {/* + Satz hinzufügen (+ subtle remove last set if > 1) */}
      <div className="flex items-center gap-2 pt-0.5">
        <button
          type="button"
          onClick={onAddSet}
          className="touch-btn flex-1 h-9 rounded-full bg-[#171717] border border-white/[0.1] text-xs font-semibold text-[#CCCCCC] flex items-center justify-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Satz hinzufügen</span>
        </button>
        {workingSets.length > 1 && (
          <button
            type="button"
            aria-label="Letzten Satz entfernen"
            onClick={() => onRemoveSet(workingSets[workingSets.length - 1].id)}
            className="touch-btn h-9 px-3 rounded-full bg-[#171717] border border-white/[0.08] text-xs text-[#7D7D7D]"
          >
            − Satz
          </button>
        )}
      </div>
    </section>
  )
}
