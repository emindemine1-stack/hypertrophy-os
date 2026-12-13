import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Flame,
  Minus,
  Plus,
  TrendingUp,
  Video,
  X,
} from 'lucide-react'
import { useState } from 'react'
import type { Exercise, ExerciseLog, SetLog, WorkoutLog } from '../types/hypertrophy'
import type { ExercisePreference } from '../types/personal'
import {
  calcDropsetWeight,
  formatClock,
  formatInputWeight,
  formatWeight,
  getPostExerciseProgression,
  getPreviousWorkingSet,
  getRepUnitMeta,
  parseDecimal,
} from '../utils/hypertrophyEngine'
import { InlineIntraTimer } from './InlineIntraTimer'

interface ExerciseCardProps {
  index: number
  exLog: ExerciseLog
  exercise: Exercise
  allExercises: Exercise[]
  history: WorkoutLog[]
  isDeload: boolean
  linkedE1rmKg?: number
  exercisePreference?: ExercisePreference
  onUpdateSet: (setId: string, updater: (prev: SetLog) => SetLog) => void
  onToggleSetComplete: (set: SetLog, prevSet: SetLog | null) => void
  onOpenRpePicker: (setId: string, isLastSet: boolean) => void
  onAddWorkingSet: () => void
  onSwapExercise: (newExerciseId: string) => void
}

export function ExerciseCard({
  index,
  exLog,
  exercise,
  allExercises,
  history,
  isDeload,
  linkedE1rmKg,
  exercisePreference,
  onUpdateSet,
  onToggleSetComplete,
  onOpenRpePicker,
  onAddWorkingSet,
  onSwapExercise,
}: ExerciseCardProps) {
  const prepSets = exLog.sets.filter((s) => s.set_type === 'warmup' || s.set_type === 'feeder')
  const workingSets = exLog.sets.filter((s) => s.set_type === 'working')
  const completedPrep = prepSets.filter((s) => s.completed).length

  const [prepExpanded, setPrepExpanded] = useState(false)
  const [videoOpen, setVideoOpen] = useState(false)
  const [swapOpen, setSwapOpen] = useState(false)

  const repMeta = getRepUnitMeta(workingSets[0]?.rep_format ?? 'range')
  const targetRepText =
    exLog.target_reps_min === exLog.target_reps_max
      ? `${exLog.target_reps_min}`
      : `${exLog.target_reps_min}–${exLog.target_reps_max}`

  const progression = getPostExerciseProgression(exLog, isDeload)

  const handleWeightChange = (set: SetLog, nextWeightStr: string) => {
    const parsed = parseDecimal(nextWeightStr)
    onUpdateSet(set.id, (prev) => {
      if (prev.technique_type !== 'dropset') {
        return { ...prev, weight: nextWeightStr }
      }
      const suggested = parsed !== null ? calcDropsetWeight(parsed) : 0
      return {
        ...prev,
        weight: nextWeightStr,
        dropset: {
          suggested_weight: suggested,
          weight: suggested > 0 ? formatInputWeight(suggested) : prev.dropset?.weight ?? '',
          reps: prev.dropset?.reps ?? '',
          completed: prev.dropset?.completed ?? false,
        },
      }
    })
  }

  const handleStepWeight = (set: SetLog, fallback: number, delta: number) => {
    const cur = parseDecimal(set.weight) ?? fallback
    const next = Math.max(0, Math.round((cur + delta) * 100) / 100)
    handleWeightChange(set, formatInputWeight(next))
  }

  const handleStepReps = (set: SetLog, fallback: number, delta: number) => {
    const cur = parseDecimal(set.reps) ?? fallback
    const next = Math.max(0, Math.round(cur + delta))
    onUpdateSet(set.id, (prev) => ({ ...prev, reps: String(next) }))
  }

  // Personal Tab "Feel" & Gelenk-Manager preferred substitution goes FIRST!
  const preferredSubExercise = exercisePreference?.preferred_substitution_id
    ? allExercises.find((e) => e.id === exercisePreference.preferred_substitution_id) ?? null
    : null

  const baseSubstitutions = exercise.substitutions
    .map((sub) => {
      const target = allExercises.find((e) => e.id === sub.exercise_id)
      return target ? { exercise: target, reason: sub.reason, isPreferred: false } : null
    })
    .filter((x): x is { exercise: Exercise; reason: string; isPreferred: boolean } => x !== null)

  const substitutionExercises = preferredSubExercise
    ? [
        {
          exercise: preferredSubExercise,
          reason:
            exercisePreference?.joint_pain_note
              ? `★ Bevorzugt im Personal Tab · ${exercisePreference.joint_pain_note}`
              : '★ Bevorzugte Alternative aus Feel & Gelenk-Manager',
          isPreferred: true,
        },
        ...baseSubstitutions.filter((s) => s.exercise.id !== preferredSubExercise.id),
      ]
    : baseSubstitutions

  const otherSameMuscle = allExercises.filter(
    (e) =>
      e.id !== exercise.id &&
      e.primary_muscle === exercise.primary_muscle &&
      !substitutionExercises.some((s) => s.exercise.id === e.id)
  )

  const targetPct1rm = exLog.target_reps_max <= 8 ? 80 : exLog.target_reps_max <= 10 ? 75 : 70
  const suggestedPctKg =
    linkedE1rmKg && linkedE1rmKg > 0
      ? Math.round(linkedE1rmKg * (targetPct1rm / 100) * 2) / 2
      : null

  return (
    <article className="n-card p-3.5 space-y-3">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap font-tech text-[11px] text-[#8E8E8E]">
              <span>EX.{String(index + 1).padStart(2, '0')}</span>
              {exLog.superset_badge && (
                <span className="rounded-full bg-[#FFFFFF] text-[#000000] px-2 py-0.5 font-bold">
                  SUPERSATZ {exLog.superset_badge}
                </span>
              )}
              <span className="uppercase">{exercise.primary_muscle}</span>
              <span>·</span>
              <span>TEMPO {exercise.tempo}</span>
              {exercisePreference && (
                <span className="rounded-full bg-white/[0.1] text-[#CCCCCC] px-2 py-0.5 font-bold">
                  FEEL {exercisePreference.feel_rating}/5
                </span>
              )}
              {exLog.is_swapped && (
                <span className="rounded-full bg-[#D71921] text-[#FFFFFF] px-2 py-0.5 font-bold">
                  GETAUSCHT
                </span>
              )}
            </div>

            <h2 className="text-base font-bold tracking-tight text-[#FFFFFF] mt-1 leading-snug">
              {exercise.name}
            </h2>

            <div className="font-tech text-xs text-[#CCCCCC] mt-0.5">
              {workingSets.length} × {targetRepText} {repMeta.unitLabel} @ RPE {exLog.target_rpe}
              <span className="text-[#7D7D7D]">
                {' '}
                // {exLog.rest_sec === 0 ? '0:00 (→ A2)' : `${exLog.rest_sec}s PAUSE`}
              </span>
            </div>

            {linkedE1rmKg && suggestedPctKg && (
              <div className="font-tech text-[11px] text-[#9E9E9E] mt-1">
                1RM-SYNC // e1RM {formatWeight(linkedE1rmKg)} kg → {targetPct1rm} % ≈{' '}
                <strong className="text-[#FFFFFF]">{formatWeight(suggestedPctKg)} kg</strong>
              </div>
            )}
          </div>
        </div>

        {/* Action Pills: Video + Timestamp & Swap */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setVideoOpen(true)}
            className="touch-btn h-8 px-3 rounded-full bg-[#1A1A1A] border border-white/[0.12] font-tech text-[11px] font-bold text-[#E5E5E5] flex items-center gap-1.5"
          >
            <Video className="w-3.5 h-3.5 text-[#D71921]" />
            <span>TECHNIK-VIDEO ({formatClock(exercise.video_timestamp_sec)})</span>
          </button>

          <button
            id={`swap-btn-${exLog.id}`}
            type="button"
            onClick={() => setSwapOpen(true)}
            className="touch-btn h-8 px-3 rounded-full bg-[#1A1A1A] border border-white/[0.12] font-tech text-[11px] font-bold text-[#E5E5E5] flex items-center gap-1.5"
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>ÜBUNG TAUSCHEN</span>
          </button>
        </div>

        {/* 1-2 Visible Coaching Cues & Grip Note */}
        <div className="rounded-2xl bg-[#161616] border border-dashed border-white/[0.12] px-3 py-2 space-y-1">
          <div className="font-tech text-[11px] text-[#8E8E8E]">
            GRIFF // <span className="text-[#CCCCCC]">{exercise.grip_note}</span>
          </div>
          {exercise.cues.slice(0, 2).map((cue, idx) => (
            <div key={idx} className="text-xs text-[#B5B5B5] flex items-start gap-1.5">
              <span className="font-tech text-[#D71921] leading-5">•</span>
              <span>{cue}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Warm-up & Feeder Block (Excluded from Working Volume!) */}
      {prepSets.length > 0 && (
        <div className="rounded-2xl border border-dashed border-white/[0.16] bg-[#0B0B0B] overflow-hidden">
          <button
            id={`prep-toggle-${exLog.id}`}
            type="button"
            onClick={() => setPrepExpanded((v) => !v)}
            className="w-full px-3 py-2.5 flex items-center justify-between gap-2 text-left"
          >
            <div className="flex items-center gap-2 font-tech text-xs">
              <Flame className="w-3.5 h-3.5 text-[#8E8E8E]" />
              <span className="text-[#CCCCCC] font-bold">
                WARM-UP & FEEDER ({completedPrep}/{prepSets.length})
              </span>
              <span className="text-[10px] text-[#6E6E6E] uppercase hidden sm:inline">
                · NICHT IM VOLUMEN
              </span>
            </div>
            <span className="text-[#8E8E8E]">
              {prepExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </span>
          </button>

          {prepExpanded && (
            <div className="px-2.5 pb-2.5 space-y-1.5 border-t border-dashed border-white/[0.1] pt-2">
              <div className="font-tech text-[10px] text-[#6E6E6E] px-1">
                ABHAKEN ZÄHLT NICHT IN DIE WORKING SETS / MUSKELVOLUMEN
              </div>
              {prepSets.map((set) => (
                <div
                  key={set.id}
                  className={`flex items-center gap-2 rounded-full px-2.5 py-1.5 border ${
                    set.completed
                      ? 'bg-[#1A1A1A] border-white/[0.22]'
                      : 'bg-[#111111] border-white/[0.08]'
                  }`}
                >
                  <span
                    className={`font-tech text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      set.set_type === 'warmup'
                        ? 'bg-white/[0.08] text-[#9E9E9E]'
                        : 'bg-white/[0.16] text-[#FFFFFF]'
                    }`}
                  >
                    {set.set_type === 'warmup' ? `WU.${set.set_index}` : `FD.${set.set_index}`}
                  </span>

                  <input
                    type="text"
                    inputMode="decimal"
                    value={set.weight}
                    onChange={(e) =>
                      onUpdateSet(set.id, (prev) => ({ ...prev, weight: e.target.value }))
                    }
                    placeholder="kg"
                    aria-label="Aufwärmgewicht"
                    className="w-16 h-8 rounded-full bg-[#000000] border border-white/[0.12] text-center font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none"
                  />
                  <span className="font-tech text-xs text-[#6E6E6E]">×</span>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={set.reps}
                    onChange={(e) =>
                      onUpdateSet(set.id, (prev) => ({
                        ...prev,
                        reps: e.target.value.replace(/[^0-9]/g, ''),
                      }))
                    }
                    placeholder="Wdh"
                    aria-label="Aufwärmwiederholungen"
                    className="w-14 h-8 rounded-full bg-[#000000] border border-white/[0.12] text-center font-tech text-xs font-bold text-[#FFFFFF] placeholder:text-[#555555] focus:outline-none"
                  />

                  <div className="flex-1" />

                  <button
                    id={`prep-check-${set.id}`}
                    type="button"
                    onClick={() => onToggleSetComplete(set, null)}
                    aria-pressed={set.completed}
                    aria-label={`${set.set_type} Satz abhaken`}
                    className={`touch-btn w-9 h-9 rounded-full flex items-center justify-center border shrink-0 ${
                      set.completed
                        ? 'bg-[#FFFFFF]/80 border-[#FFFFFF] text-[#000000]'
                        : 'bg-[#1A1A1A] border-white/[0.15] text-[#666666]'
                    }`}
                  >
                    <Check className="w-4 h-4" strokeWidth={2.6} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Working Sets */}
      <div className="space-y-2.5">
        {workingSets.map((set) => {
          const prevSet = getPreviousWorkingSet(history, exLog.exercise_id, set.set_index)
          const prevWeight = prevSet ? parseDecimal(prevSet.weight) ?? 0 : 0
          const prevReps = prevSet ? parseDecimal(prevSet.reps) ?? 0 : 0
          const setRepMeta = getRepUnitMeta(set.rep_format)
          const activeWeightNum = parseDecimal(set.weight) ?? prevWeight
          const dropSuggested =
            set.technique_type === 'dropset' ? calcDropsetWeight(activeWeightNum) : 0
          const hasInlineTimer =
            set.technique_type === 'cluster' ||
            set.technique_type === 'myo_reps' ||
            set.technique_type === 'rest_pause'
          const shownRpe = set.lsrpe ?? set.rpe_actual

          return (
            <div
              key={set.id}
              className={`rounded-[20px] p-2.5 border transition-colors ${
                set.completed
                  ? 'bg-[#1D1D1D] border-white/[0.34]'
                  : 'bg-[#0A0A0A] border-white/[0.1]'
              }`}
            >
              {/* Top Row: Set Index + Technique Badge + Previous Week Overload Target + RPE Button */}
              <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
                <div className="flex items-center gap-1.5 min-w-0 flex-wrap font-tech text-[11px]">
                  <span
                    className={`font-bold ${
                      set.completed ? 'text-[#FFFFFF]' : 'text-[#9E9E9E]'
                    }`}
                  >
                    W.{String(set.set_index).padStart(2, '0')}
                  </span>

                  {set.technique_type !== 'standard' && (
                    <span className="rounded-full bg-[#D71921]/20 border border-[#D71921]/60 text-[#FFFFFF] px-2 py-0.5 text-[10px] font-bold uppercase">
                      {set.technique_type === 'dropset'
                        ? 'DROP -30%'
                        : set.technique_type === 'cluster'
                          ? 'CLUSTER'
                          : set.technique_type === 'myo_reps'
                            ? 'MYO-REPS'
                            : 'REST-PAUSE'}
                    </span>
                  )}

                  {prevSet ? (
                    <button
                      type="button"
                      onClick={() => {
                        handleWeightChange(set, prevSet.weight)
                        onUpdateSet(set.id, (p) => ({ ...p, reps: prevSet.reps }))
                      }}
                      className="rounded-full bg-white/[0.06] hover:bg-white/[0.12] px-2 py-0.5 text-[#9E9E9E] hover:text-[#FFFFFF] truncate"
                      title="Vorwochen-Werte übernehmen"
                    >
                      VORWOCHE: {formatWeight(prevWeight)} kg × {prevSet.reps}
                      {prevSet.rpe_actual ? ` @${prevSet.rpe_actual}` : ''}
                    </button>
                  ) : (
                    <span className="text-[#595959]">KEINE VORWOCHE</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => onOpenRpePicker(set.id, set.is_last_set)}
                  className={`touch-btn px-2 py-0.5 rounded-full font-tech text-[11px] font-bold border shrink-0 ${
                    shownRpe !== null
                      ? shownRpe >= 10 || (isDeload && shownRpe >= 9.5)
                        ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                        : 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.14] text-[#8E8E8E]'
                  }`}
                >
                  {shownRpe !== null
                    ? `${set.is_last_set ? 'LSRPE' : 'RPE'} ${shownRpe.toFixed(1)}`
                    : set.is_last_set
                      ? 'LSRPE'
                      : 'RPE'}
                </button>
              </div>

              {/* Main One-Hand Input Row */}
              <div className="flex items-center gap-2">
                {/* Weight Pill Stepper */}
                <div className="flex-1 min-w-0 flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.15] p-1">
                  <button
                    type="button"
                    onClick={() => handleStepWeight(set, prevWeight, -2.5)}
                    aria-label="Gewicht -2,5 kg"
                    className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex-1 min-w-0 flex items-center justify-center px-0.5">
                    <input
                      id={`wk-weight-${set.id}`}
                      type="text"
                      inputMode="decimal"
                      value={set.weight}
                      onChange={(e) => handleWeightChange(set, e.target.value)}
                      placeholder={prevWeight > 0 ? formatInputWeight(prevWeight) : '0'}
                      aria-label={`Working Set ${set.set_index} Gewicht`}
                      className="w-full min-w-0 bg-transparent text-center text-sm font-bold font-tech text-[#FFFFFF] placeholder:text-[#4D4D4D] focus:outline-none"
                    />
                    <span className="font-tech text-[10px] text-[#666666] pr-1 shrink-0">KG</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStepWeight(set, prevWeight, 2.5)}
                    aria-label="Gewicht +2,5 kg"
                    className="touch-btn w-8 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Dynamic Rep Format Pill Stepper (WDH / SEK / STR / AMRAP / 21s) */}
                <div className="w-[122px] shrink-0 flex items-center h-11 rounded-full bg-[#000000] border border-white/[0.15] p-1">
                  <button
                    type="button"
                    onClick={() => handleStepReps(set, prevReps, -1)}
                    aria-label="Weniger"
                    className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <div className="flex-1 min-w-0 flex items-center justify-center px-0.5">
                    <input
                      id={`wk-reps-${set.id}`}
                      type="text"
                      inputMode="numeric"
                      value={set.reps}
                      onChange={(e) =>
                        onUpdateSet(set.id, (prev) => ({
                          ...prev,
                          reps: e.target.value.replace(/[^0-9]/g, ''),
                        }))
                      }
                      placeholder={prevSet ? prevSet.reps : setRepMeta.placeholder}
                      aria-label={`Working Set ${set.set_index} ${setRepMeta.unitLabel}`}
                      className="w-full min-w-0 bg-transparent text-center text-sm font-bold font-tech text-[#FFFFFF] placeholder:text-[#4D4D4D] focus:outline-none"
                    />
                    <span className="font-tech text-[9px] text-[#666666] pr-0.5 shrink-0">
                      {setRepMeta.unitLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStepReps(set, prevReps, 1)}
                    aria-label="Mehr"
                    className="touch-btn w-7 h-full rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC] shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Big Circular Check Switch */}
                <button
                  id={`wk-check-${set.id}`}
                  type="button"
                  onClick={() => onToggleSetComplete(set, prevSet)}
                  aria-pressed={set.completed}
                  aria-label={`Arbeitssatz ${set.set_index} abhaken`}
                  className={`touch-btn w-11 h-11 rounded-full flex items-center justify-center shrink-0 border ${
                    set.completed
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : 'bg-[#161616] border-white/[0.2] text-[#555555] hover:border-white/50'
                  }`}
                >
                  <Check className="w-5 h-5" strokeWidth={2.8} />
                </button>
              </div>

              {/* Automatic -30% Drop-Set Sub-Row */}
              {set.technique_type === 'dropset' && (
                <div className="mt-2.5 pt-2.5 border-t border-dashed border-[#D71921]/45 flex items-center gap-2">
                  <span className="font-tech text-[10px] font-bold text-[#D71921] shrink-0">
                    DROP -30%
                  </span>
                  <div className="flex-1 flex items-center h-9 rounded-full bg-[#160B0C] border border-[#D71921]/40 px-2.5">
                    <input
                      id={`dropset-weight-${set.id}`}
                      type="text"
                      inputMode="decimal"
                      value={set.dropset?.weight ?? (dropSuggested > 0 ? formatInputWeight(dropSuggested) : '')}
                      onChange={(e) =>
                        onUpdateSet(set.id, (prev) => ({
                          ...prev,
                          dropset: {
                            suggested_weight: dropSuggested,
                            weight: e.target.value,
                            reps: prev.dropset?.reps ?? '',
                            completed: prev.dropset?.completed ?? false,
                          },
                        }))
                      }
                      placeholder={dropSuggested > 0 ? formatInputWeight(dropSuggested) : '0'}
                      aria-label="Drop-Set Gewicht (-30%)"
                      className="w-full bg-transparent text-center font-tech text-xs font-bold text-[#FFFFFF] focus:outline-none"
                    />
                    <span className="font-tech text-[10px] text-[#9E9E9E]">KG</span>
                  </div>
                  <div className="w-20 flex items-center h-9 rounded-full bg-[#160B0C] border border-[#D71921]/40 px-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={set.dropset?.reps ?? ''}
                      onChange={(e) =>
                        onUpdateSet(set.id, (prev) => ({
                          ...prev,
                          dropset: {
                            suggested_weight: dropSuggested,
                            weight:
                              prev.dropset?.weight ??
                              (dropSuggested > 0 ? formatInputWeight(dropSuggested) : ''),
                            reps: e.target.value.replace(/[^0-9]/g, ''),
                            completed: prev.dropset?.completed ?? false,
                          },
                        }))
                      }
                      placeholder="Reps"
                      aria-label="Drop-Set Wiederholungen"
                      className="w-full bg-transparent text-center font-tech text-xs font-bold text-[#FFFFFF] focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSet(set.id, (prev) => ({
                        ...prev,
                        dropset: {
                          suggested_weight: dropSuggested,
                          weight:
                            prev.dropset?.weight ||
                            (dropSuggested > 0 ? formatInputWeight(dropSuggested) : ''),
                          reps: prev.dropset?.reps ?? '',
                          completed: !prev.dropset?.completed,
                        },
                      }))
                    }
                    aria-label="Drop-Set abhaken"
                    className={`touch-btn w-9 h-9 rounded-full flex items-center justify-center border shrink-0 ${
                      set.dropset?.completed
                        ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                        : 'bg-[#1A0809] border-[#D71921]/50 text-[#D71921]'
                    }`}
                  >
                    <Check className="w-4 h-4" strokeWidth={2.6} />
                  </button>
                </div>
              )}

              {/* Inline Cluster / Myo-Reps / Rest-Pause Mini-Timer */}
              {hasInlineTimer && (
                <InlineIntraTimer
                  technique={set.technique_type}
                  seconds={set.intra_rest_sec ?? (set.technique_type === 'myo_reps' ? 5 : 20)}
                />
              )}
            </div>
          )
        })}
      </div>

      {/* Add Working Set Button */}
      <button
        type="button"
        onClick={onAddWorkingSet}
        className="touch-btn w-full h-9 rounded-full bg-transparent hover:bg-white/[0.04] border border-dashed border-white/[0.16] font-tech text-[11px] font-bold tracking-wider text-[#9E9E9E] uppercase flex items-center justify-center gap-1.5"
      >
        <Plus className="w-3.5 h-3.5" />
        <span>WORKING SET HINZUFÜGEN</span>
      </button>

      {/* Post-Exercise Double Progression Feedback */}
      {progression && (
        <div
          className={`rounded-2xl p-3 border flex items-start gap-2.5 animate-pop ${
            progression.type === 'increase_weight'
              ? 'bg-[#FFFFFF] text-[#000000] border-[#FFFFFF]'
              : progression.type === 'hold'
                ? 'bg-[#1A0809] text-[#FFFFFF] border-[#D71921]'
                : 'bg-[#181818] text-[#FFFFFF] border-white/[0.22]'
          }`}
        >
          <TrendingUp
            className={`w-4 h-4 mt-0.5 shrink-0 ${
              progression.type === 'increase_weight'
                ? 'text-[#000000]'
                : progression.type === 'hold'
                  ? 'text-[#D71921]'
                  : 'text-[#FFFFFF]'
            }`}
          />
          <div className="space-y-0.5 text-xs">
            <div className="font-tech font-bold uppercase tracking-wide">
              {progression.headline}
            </div>
            <p
              className={
                progression.type === 'increase_weight' ? 'text-black/75' : 'text-[#A3A3A3]'
              }
            >
              {progression.detail}
            </p>
          </div>
        </div>
      )}

      {/* Technique Video Modal */}
      {videoOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-3"
          onClick={() => setVideoOpen(false)}
        >
          <div
            className="w-full max-w-md n-card p-4 space-y-3.5 animate-sheet"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-tech text-xs text-[#D71921] tracking-wider uppercase">
                  TECHNIK-VIDEO // START BEI {formatClock(exercise.video_timestamp_sec)}
                </div>
                <h3 className="text-base font-bold text-[#FFFFFF] mt-0.5">{exercise.name}</h3>
              </div>
              <button
                type="button"
                aria-label="Schließen"
                onClick={() => setVideoOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="n-card-soft p-3.5 space-y-2 text-xs text-[#CCCCCC]">
              <div className="font-tech text-[11px] text-[#8E8E8E]">
                TEMPO {exercise.tempo} · {exercise.grip_note}
              </div>
              <ul className="space-y-1">
                {exercise.cues.map((c, i) => (
                  <li key={i}>• {c}</li>
                ))}
              </ul>
            </div>

            <a
              href={exercise.video_url}
              target="_blank"
              rel="noopener noreferrer"
              className="touch-btn w-full h-11 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-xs font-bold tracking-wider uppercase flex items-center justify-center gap-2"
            >
              <ExternalLink className="w-4 h-4" />
              <span>VIDEO BEI {formatClock(exercise.video_timestamp_sec)} ÖFFNEN</span>
            </a>
          </div>
        </div>
      )}

      {/* Biomechanical Substitution Sheet */}
      {swapOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/85 backdrop-blur-sm p-3"
          onClick={() => setSwapOpen(false)}
        >
          <div
            className="w-full max-w-md n-card p-4 space-y-3 animate-sheet max-h-[80vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-tech text-xs text-[#D71921] tracking-wider uppercase">
                  BIOMECHANISCHER TAUSCH //
                </div>
                <h3 className="text-base font-bold text-[#FFFFFF] mt-0.5">
                  Alternative für {exercise.name}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Schließen"
                onClick={() => setSwapOpen(false)}
                className="w-8 h-8 rounded-full bg-[#1C1C1C] flex items-center justify-center text-[#CCCCCC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {substitutionExercises.length > 0 && (
              <div className="space-y-1.5">
                <div className="font-tech text-[11px] text-[#8E8E8E] uppercase">
                  EMPFOHLENE ALTERNATIVEN
                </div>
                {substitutionExercises.map(({ exercise: alt, reason }) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      onSwapExercise(alt.id)
                      setSwapOpen(false)
                    }}
                    className="touch-btn w-full p-3 rounded-2xl bg-[#181818] hover:bg-[#222222] border border-white/[0.12] text-left flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#FFFFFF] truncate">{alt.name}</div>
                      <div className="text-xs text-[#8E8E8E] mt-0.5">{reason}</div>
                    </div>
                    <ArrowLeftRight className="w-4 h-4 text-[#FFFFFF] shrink-0" />
                  </button>
                ))}
              </div>
            )}

            {otherSameMuscle.length > 0 && (
              <div className="space-y-1.5 pt-2 n-divider">
                <div className="font-tech text-[11px] text-[#8E8E8E] uppercase">
                  WEITERE ({exercise.primary_muscle})
                </div>
                {otherSameMuscle.map((alt) => (
                  <button
                    key={alt.id}
                    type="button"
                    onClick={() => {
                      onSwapExercise(alt.id)
                      setSwapOpen(false)
                    }}
                    className="touch-btn w-full p-3 rounded-2xl bg-[#141414] hover:bg-[#1E1E1E] border border-white/[0.08] text-left flex items-center justify-between gap-2"
                  >
                    <span className="text-sm font-semibold text-[#FFFFFF] truncate">{alt.name}</span>
                    <ArrowLeftRight className="w-4 h-4 text-[#8E8E8E] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  )
}
