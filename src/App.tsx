import {
  AlertTriangle,
  BarChart3,
  Download,
  Dumbbell,
  Flame,
  RotateCcw,
  User,
  Utensils,
} from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { ExerciseCard } from './components/ExerciseCard'
import { FloatingRestTimer, type ActiveRestState } from './components/FloatingRestTimer'
import { FoodLogView } from './components/FoodLogView'
import { MacroCalculatorView } from './components/MacroCalculatorView'
import { PersonalTabView } from './components/PersonalTabView'
import { PreSessionBar } from './components/PreSessionBar'
import { RpePickerModal } from './components/RpePickerModal'
import { VolumeOverviewView } from './components/VolumeOverviewView'
import { createInitialNutritionState, getTodayIso } from './data/nutritionSeed'
import { createInitialUserProfile } from './data/personalSeed'
import {
  buildActiveWorkoutFromTemplate,
  createInitialStoreState,
} from './data/seedData'
import { exportStateJson, loadPersistedState, savePersistedState } from './db/indexedDb'
import type {
  HypertrophyStoreState,
  MainViewTab,
  MuscleGroup,
  PeriodizationType,
  ReadinessCheck,
  SetLog,
} from './types/hypertrophy'
import type {
  ExpenditureGoal,
  FoodItem,
  FoodLogEntry,
  OfflineContributionJob,
  ReviewFoodDraft,
} from './types/nutrition'
import type {
  CoachingMode,
  DailyNeatLevel,
  ExercisePreference,
  IntraWorkoutPreset,
  MacroPreference,
  MainLiftKey,
  NutritionContextFlags,
  PersonalNutritionGoal,
  RecoveryLogEntry,
} from './types/personal'
import { playDigitalBlip, unlockAudio, vibrateDevice } from './utils/audioFeedback'
import {
  calcDropsetWeight,
  countSessionWorkingSets,
  formatClock,
  formatInputWeight,
  formatWeight,
  getPreviousWorkingSet,
  parseDecimal,
} from './utils/hypertrophyEngine'
import {
  computeAdaptiveExpenditure,
  createWeeklyCheckIn,
  recomputeWeightTrends,
  sumDailyNutrients,
} from './utils/nutritionEngine'
import {
  computeProfileMacros,
  createIntraLogEntry,
  estimate1RM,
  expenditureGoalToPersonalGoal,
  generateHabitsBackfill,
  neatLevelToFactor,
  personalGoalToExpenditureGoal,
  shouldPauseCheckIn,
  trainingFreqToFactor,
} from './utils/personalEngine'

export function App() {
  const [store, setStore] = useState<HypertrophyStoreState>(() => createInitialStoreState())
  const [hydrated, setHydrated] = useState(false)
  const [activeTab, setActiveTab] = useState<MainViewTab>('workout')
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [restTimer, setRestTimer] = useState<ActiveRestState | null>(null)
  const [rpeModal, setRpeModal] = useState<{
    exLogId: string
    setId: string
    isLastSet: boolean
  } | null>(null)
  const [toast, setToast] = useState<{ msg: string; tone: 'red' | 'neutral' } | null>(null)

  const showToast = useCallback((msg: string, tone: 'red' | 'neutral' = 'red') => {
    setToast({ msg, tone })
    window.setTimeout(() => setToast(null), 2800)
  }, [])

  // Load persisted IndexedDB state on mount (migrating older saved states cleanly)
  useEffect(() => {
    let mounted = true
    loadPersistedState().then((loaded) => {
      if (mounted && loaded && loaded.program && loaded.active_workout) {
        const fallback = createInitialStoreState()
        const groups = Array.isArray(loaded.program.workout_groups)
          ? loaded.program.workout_groups
          : fallback.program.workout_groups
        const workouts = loaded.program.workouts.map((w) => ({
          ...w,
          group_id: w.group_id !== undefined ? w.group_id : groups[0]?.id ?? null,
        }))
        const nutrition = loaded.nutrition ?? createInitialNutritionState()
        const userProfile = loaded.user_profile ?? createInitialUserProfile(nutrition.weight_logs)
        setStore({
          ...loaded,
          program: { ...loaded.program, workout_groups: groups, workouts },
          nutrition,
          user_profile: userProfile,
        })
      }
      if (mounted) setHydrated(true)
    })
    return () => {
      mounted = false
    }
  }, [])

  // Persist every update to IndexedDB
  useEffect(() => {
    if (!hydrated) return
    void savePersistedState(store)
  }, [store, hydrated])

  // Total Training Time clock
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  // Wall-clock Rest Timer
  const isRestTicking = Boolean(restTimer && !restTimer.paused && !restTimer.isSupersetTransition)
  useEffect(() => {
    if (!isRestTicking) return
    const id = window.setInterval(() => {
      setRestTimer((prev) => {
        if (!prev || prev.paused || prev.isSupersetTransition) return prev
        const remaining = Math.ceil((prev.endAt - Date.now()) / 1000)
        if (remaining <= 0) {
          playDigitalBlip(true)
          vibrateDevice([220, 100, 220])
          showToast(`PAUSE VORBEI // ${prev.exerciseName}`)
          return null
        }
        if (remaining === prev.remainingSeconds) return prev
        return { ...prev, remainingSeconds: remaining }
      })
    }, 250)
    return () => window.clearInterval(id)
  }, [isRestTicking, showToast])

  const exerciseMap = useMemo(
    () => new Map(store.exercises.map((e) => [e.id, e])),
    [store.exercises]
  )

  const currentWeek =
    store.program.weeks.find((w) => w.week_number === store.program.current_week_number) ??
    store.program.weeks[0]

  const isDeload = store.active_workout.is_deload
  const workingCounts = countSessionWorkingSets(store.active_workout)
  const elapsedSec = Math.max(0, Math.floor((nowTick - store.active_workout.started_at) / 1000))

  // Toggle Deload live: recalculates working sets (-20%) on current active workout immediately!
  const handleToggleDeload = useCallback(() => {
    setStore((prev) => {
      const nextDeload = !prev.active_workout.is_deload
      const tpl =
        prev.program.workouts.find((w) => w.id === prev.active_workout.workout_template_id) ??
        prev.program.workouts[0]
      const rebuilt = buildActiveWorkoutFromTemplate(
        prev.program,
        tpl,
        prev.exercises,
        prev.program.current_week_number,
        nextDeload
      )
      return {
        ...prev,
        active_workout: {
          ...rebuilt,
          started_at: prev.active_workout.started_at,
          readiness: prev.active_workout.readiness,
        },
        program: {
          ...prev.program,
          weeks: prev.program.weeks.map((w) =>
            w.week_number === prev.program.current_week_number
              ? { ...w, is_deload: nextDeload }
              : w
          ),
        },
      }
    })
  }, [])

  const handleSelectWeek = useCallback((weekNumber: number) => {
    setStore((prev) => {
      const week = prev.program.weeks.find((w) => w.week_number === weekNumber)
      if (!week) return prev
      const tpl =
        prev.program.workouts.find((w) => w.id === prev.active_workout.workout_template_id) ??
        prev.program.workouts[0]
      const rebuilt = buildActiveWorkoutFromTemplate(
        prev.program,
        tpl,
        prev.exercises,
        week.week_number,
        week.is_deload
      )
      return {
        ...prev,
        program: { ...prev.program, current_week_number: weekNumber },
        active_workout: {
          ...rebuilt,
          readiness: prev.active_workout.readiness,
        },
      }
    })
  }, [])

  const handleSelectWorkoutTemplate = useCallback((templateId: string) => {
    setStore((prev) => {
      const tpl = prev.program.workouts.find((w) => w.id === templateId)
      if (!tpl) return prev
      const rebuilt = buildActiveWorkoutFromTemplate(
        prev.program,
        tpl,
        prev.exercises,
        prev.program.current_week_number,
        prev.active_workout.is_deload
      )
      return {
        ...prev,
        active_workout: {
          ...rebuilt,
          readiness: prev.active_workout.readiness,
        },
      }
    })
    setRestTimer(null)
    setActiveTab('workout')
  }, [])

  const handleUpdateReadiness = useCallback((next: ReadinessCheck) => {
    setStore((prev) => ({
      ...prev,
      active_workout: { ...prev.active_workout, readiness: next },
    }))
  }, [])

  const handleUpdateSet = useCallback(
    (exLogId: string, setId: string, updater: (s: SetLog) => SetLog) => {
      setStore((prev) => ({
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) =>
            ex.id === exLogId
              ? { ...ex, sets: ex.sets.map((s) => (s.id === setId ? updater(s) : s)) }
              : ex
          ),
        },
      }))
    },
    []
  )

  const handleToggleSetComplete = useCallback(
    (exLogId: string, set: SetLog, prevSet: SetLog | null) => {
      unlockAudio()
      const nextCompleted = !set.completed
      const exLog = store.active_workout.exercises.find((e) => e.id === exLogId)
      if (!exLog) return
      const exercise = exerciseMap.get(exLog.exercise_id)

      // Auto-fill from previous week if empty when checking off
      let nextWeight = set.weight
      let nextReps = set.reps
      if (nextCompleted) {
        if (!nextWeight.trim() && prevSet) nextWeight = prevSet.weight
        if (!nextReps.trim() && prevSet) nextReps = prevSet.reps
      }

      const parsedW = parseDecimal(nextWeight) ?? 0
      const dropSuggested = set.technique_type === 'dropset' ? calcDropsetWeight(parsedW) : 0

      handleUpdateSet(exLogId, set.id, (prev) => ({
        ...prev,
        weight: nextWeight,
        reps: nextReps,
        completed: nextCompleted,
        completed_at: nextCompleted ? Date.now() : undefined,
        dropset:
          prev.technique_type === 'dropset'
            ? {
                suggested_weight: dropSuggested,
                weight: prev.dropset?.weight || (dropSuggested > 0 ? formatInputWeight(dropSuggested) : ''),
                reps: prev.dropset?.reps ?? '',
                completed: prev.dropset?.completed ?? false,
              }
            : prev.dropset,
      }))

      if (!nextCompleted) return
      vibrateDevice(16)

      // ONLY working sets trigger Rest Timer + LSRPE Prompt
      if (set.set_type === 'working') {
        const isSupersetA1 = exLog.superset_badge === 'A1' || exLog.superset_badge === 'B1' || exLog.rest_sec === 0

        // Determine Next Target Weight hint for the Floating Rest Timer
        let nextTargetHint: string | null = null
        if (isSupersetA1) {
          const exIdx = store.active_workout.exercises.findIndex((e) => e.id === exLogId)
          const partner = store.active_workout.exercises[exIdx + 1]
          if (partner) {
            const partnerEx = exerciseMap.get(partner.exercise_id)
            const partnerPrev = getPreviousWorkingSet(store.workout_history, partner.exercise_id, set.set_index)
            if (partnerEx && partnerPrev) {
              nextTargetHint = `${partnerEx.name}: ${formatWeight(parseDecimal(partnerPrev.weight) ?? 0)} kg × ${partnerPrev.reps}`
            } else if (partnerEx) {
              nextTargetHint = `${partnerEx.name} (${partner.target_reps_min}–${partner.target_reps_max})`
            }
          }
        } else {
          const nextW = parseDecimal(nextWeight) ?? (prevSet ? parseDecimal(prevSet.weight) ?? 0 : 0)
          nextTargetHint =
            nextW > 0
              ? `${formatWeight(nextW)} kg × ${exLog.target_reps_min}–${exLog.target_reps_max} @ RPE ${exLog.target_rpe}`
              : `${exLog.target_reps_min}–${exLog.target_reps_max} @ RPE ${exLog.target_rpe}`
        }

        setRestTimer({
          exerciseName: exercise?.name ?? 'Übung',
          totalSeconds: isSupersetA1 ? 0 : exLog.rest_sec,
          remainingSeconds: isSupersetA1 ? 0 : exLog.rest_sec,
          endAt: Date.now() + (isSupersetA1 ? 0 : exLog.rest_sec) * 1000,
          paused: false,
          isSupersetTransition: isSupersetA1,
          nextTargetHint,
        })

        // Automatic LSRPE prompt when checking the final working set
        if (set.is_last_set) {
          setRpeModal({ exLogId, setId: set.id, isLastSet: true })
        }
      }
    },
    [store.active_workout.exercises, store.workout_history, exerciseMap, handleUpdateSet]
  )

  const handleSelectRpe = useCallback(
    (rpeValue: number) => {
      if (!rpeModal) return
      const { exLogId, setId, isLastSet } = rpeModal
      setStore((prev) => ({
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) => {
            if (ex.id !== exLogId) return ex
            return {
              ...ex,
              lsrpe: isLastSet ? rpeValue : ex.lsrpe,
              sets: ex.sets.map((s) =>
                s.id === setId
                  ? {
                      ...s,
                      rpe_actual: rpeValue,
                      lsrpe: isLastSet ? rpeValue : s.lsrpe,
                    }
                  : s
              ),
            }
          }),
        },
      }))
      if (isDeload && rpeValue >= 9.5) {
        showToast('DELOAD-WARNUNG // RPE ≥ 9,5 VERMEIDEN')
      }
      setRpeModal(null)
    },
    [rpeModal, isDeload, showToast]
  )

  const handleAddWorkingSet = useCallback((exLogId: string) => {
    setStore((prev) => ({
      ...prev,
      active_workout: {
        ...prev.active_workout,
        exercises: prev.active_workout.exercises.map((ex) => {
          if (ex.id !== exLogId) return ex
          const working = ex.sets.filter((s) => s.set_type === 'working')
          const last = working[working.length - 1]
          const nextIdx = working.length + 1
          const updatedOld = ex.sets.map((s) =>
            s.set_type === 'working' ? { ...s, is_last_set: false } : s
          )
          const newSet: SetLog = {
            id: `${ex.id}_wk_extra_${Date.now().toString(36)}`,
            set_type: 'working',
            set_index: nextIdx,
            rep_format: last?.rep_format ?? 'range',
            technique_type: 'standard',
            weight: last?.weight ?? '',
            reps: last?.reps ?? '',
            completed: false,
            rpe_actual: null,
            is_last_set: true,
            lsrpe: null,
          }
          return { ...ex, sets: [...updatedOld, newSet] }
        }),
      },
    }))
  }, [])

  const handleSwapExercise = useCallback(
    (exLogId: string, newExerciseId: string) => {
      const targetEx = exerciseMap.get(newExerciseId)
      if (!targetEx) return
      setStore((prev) => ({
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) => {
            if (ex.id !== exLogId) return ex
            return {
              ...ex,
              original_exercise_id: ex.original_exercise_id ?? ex.exercise_id,
              exercise_id: newExerciseId,
              is_swapped: true,
              rest_sec:
                ex.superset_badge === 'A1' || ex.superset_badge === 'B1'
                  ? 0
                  : targetEx.default_rest_sec,
            }
          }),
        },
      }))
      showToast(`GETAUSCHT // ${targetEx.name}`)
    },
    [exerciseMap, showToast]
  )

  const handleFinishSession = useCallback(() => {
    if (workingCounts.completed === 0) {
      showToast('MINDESTENS 1 WORKING SET ABHAKEN')
      return
    }
    setStore((prev) => {
      const completedSession = { ...prev.active_workout, finished_at: Date.now() }
      const tpl =
        prev.program.workouts.find((w) => w.id === prev.active_workout.workout_template_id) ??
        prev.program.workouts[0]
      const freshSession = buildActiveWorkoutFromTemplate(
        prev.program,
        tpl,
        prev.exercises,
        prev.program.current_week_number,
        prev.active_workout.is_deload
      )
      return {
        ...prev,
        workout_history: [completedSession, ...prev.workout_history],
        active_workout: freshSession,
      }
    })
    setRestTimer(null)
    showToast('SESSION IN INDEXEDDB GESPEICHERT')
  }, [workingCounts.completed, showToast])

  const handleCreateGroup = useCallback(
    (name: string) => {
      const id = `grp_${Date.now().toString(36)}`
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workout_groups: [...(prev.program.workout_groups ?? []), { id, name }],
        },
      }))
      showToast(`GRUPPE ERSTELLT // ${name}`)
    },
    [showToast]
  )

  const handleDeleteGroup = useCallback(
    (groupId: string) => {
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workout_groups: (prev.program.workout_groups ?? []).filter((g) => g.id !== groupId),
          workouts: prev.program.workouts.map((w) =>
            w.group_id === groupId ? { ...w, group_id: null } : w
          ),
        },
      }))
      showToast('GRUPPE AUFGELÖST // TAGE SIND JETZT ISOLIERT')
    },
    [showToast]
  )

  const handleAssignWorkoutGroup = useCallback(
    (workoutId: string, groupId: string | null) => {
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workouts: prev.program.workouts.map((w) =>
            w.id === workoutId ? { ...w, group_id: groupId } : w
          ),
        },
      }))
      const grpName = groupId
        ? store.program.workout_groups?.find((g) => g.id === groupId)?.name ?? 'Gruppe'
        : 'Isoliert'
      showToast(`ZUGEORDNET // ${grpName}`)
    },
    [store.program.workout_groups, showToast]
  )

  const handleResetDemo = useCallback(() => {
    setStore(createInitialStoreState())
    setRestTimer(null)
    showToast('DEMO-DATEN ZURÜCKGESETZT')
  }, [showToast])

  // --- Nutrition / Food & Micronutrient Handlers (Adherence-Neutral) ---
  const handleAddFoodEntries = useCallback(
    (
      entries: FoodLogEntry[],
      newItemsToCache: FoodItem[],
      nlpCacheEntry?: { etag: string; items: ReviewFoodDraft[] }
    ) => {
      const today = getTodayIso()
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const nextLogs = [...entries, ...nut.food_logs]

        // Merge new items into local food cache (deduped by id or barcode)
        const cacheMap = new Map(nut.food_cache.map((item) => [item.id, item]))
        for (const item of newItemsToCache) {
          cacheMap.set(item.id, item)
        }

        // Sync today's total kcal into today's weight_log (so Adaptive TDEE uses real intake)
        const todayTotalKcal = sumDailyNutrients(nextLogs.filter((l) => l.date === today)).kcal
        const existingIdx = nut.weight_logs.findIndex((w) => w.date === today)
        const nextWeightLogsRaw =
          existingIdx >= 0
            ? nut.weight_logs.map((w, idx) =>
                idx === existingIdx ? { ...w, logged_kcal: todayTotalKcal } : w
              )
            : nut.weight_logs

        const recomputedLogs = recomputeWeightTrends(nextWeightLogsRaw)
        const nextExpenditure = computeAdaptiveExpenditure({
          weightLogs: recomputedLogs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })

        return {
          ...prev,
          nutrition: {
            ...nut,
            food_logs: nextLogs,
            food_cache: Array.from(cacheMap.values()),
            nlp_cache: nlpCacheEntry
              ? {
                  ...nut.nlp_cache,
                  [nlpCacheEntry.etag]: {
                    etag: nlpCacheEntry.etag,
                    items: nlpCacheEntry.items,
                    cached_at: Date.now(),
                  },
                }
              : nut.nlp_cache,
            weight_logs: recomputedLogs,
            expenditure: nextExpenditure,
          },
        }
      })
    },
    []
  )

  const handleDeleteFoodEntry = useCallback(
    (entryId: string) => {
      const today = getTodayIso()
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const nextLogs = nut.food_logs.filter((l) => l.id !== entryId)
        const todayTotalKcal = sumDailyNutrients(nextLogs.filter((l) => l.date === today)).kcal
        const nextWeightLogsRaw = nut.weight_logs.map((w) =>
          w.date === today
            ? { ...w, logged_kcal: todayTotalKcal > 0 ? todayTotalKcal : undefined }
            : w
        )
        const recomputedLogs = recomputeWeightTrends(nextWeightLogsRaw)
        const nextExpenditure = computeAdaptiveExpenditure({
          weightLogs: recomputedLogs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        return {
          ...prev,
          nutrition: {
            ...nut,
            food_logs: nextLogs,
            weight_logs: recomputedLogs,
            expenditure: nextExpenditure,
          },
        }
      })
      showToast('EINTRAG ENTFERNT', 'neutral')
    },
    [showToast]
  )

  const handleLogDailyWeight = useCallback(
    (scaleWeightKg: number) => {
      const today = getTodayIso()
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const todayTotalKcal = sumDailyNutrients(
          nut.food_logs.filter((l) => l.date === today)
        ).kcal
        const existingIdx = nut.weight_logs.findIndex((w) => w.date === today)
        const nextWeightLogsRaw =
          existingIdx >= 0
            ? nut.weight_logs.map((w, idx) =>
                idx === existingIdx
                  ? {
                      ...w,
                      scale_weight_kg: scaleWeightKg,
                      timestamp: Date.now(),
                      logged_kcal: todayTotalKcal > 0 ? todayTotalKcal : w.logged_kcal,
                    }
                  : w
              )
            : [
                ...nut.weight_logs,
                {
                  id: `wl_${Date.now().toString(36)}`,
                  date: today,
                  scale_weight_kg: scaleWeightKg,
                  trend_weight_kg: scaleWeightKg,
                  timestamp: Date.now(),
                  logged_kcal: todayTotalKcal > 0 ? todayTotalKcal : undefined,
                },
              ]

        const recomputedLogs = recomputeWeightTrends(nextWeightLogsRaw)
        const nextExpenditure = computeAdaptiveExpenditure({
          weightLogs: recomputedLogs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        return {
          ...prev,
          nutrition: {
            ...nut,
            weight_logs: recomputedLogs,
            expenditure: nextExpenditure,
          },
        }
      })
      showToast(`GEWICHT & TREND AKTUALISIERT (${scaleWeightKg.toFixed(1)} KG)`, 'neutral')
    },
    [showToast]
  )

  const handleRunWeeklyCheckIn = useCallback(() => {
    const today = getTodayIso()
    setStore((prev) => {
      const nut = prev.nutrition ?? createInitialNutritionState()
      const nextExpenditure = createWeeklyCheckIn(nut.expenditure, nut.weight_logs, today)
      return {
        ...prev,
        nutrition: {
          ...nut,
          expenditure: nextExpenditure,
        },
      }
    })
    showToast('WOCHEN-CHECK-IN ABGESCHLOSSEN (ADHERENCE-NEUTRAL)', 'neutral')
  }, [showToast])

  const handleChangeNutritionGoal = useCallback(
    (goal: ExpenditureGoal, ratePct: number) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const nextExpenditure = computeAdaptiveExpenditure({
          weightLogs: nut.weight_logs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: goal,
          targetRatePctPerWeek: ratePct,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        return {
          ...prev,
          nutrition: {
            ...nut,
            expenditure: nextExpenditure,
          },
          user_profile: {
            ...prof,
            nutrition_profile: {
              ...prof.nutrition_profile,
              goal: expenditureGoalToPersonalGoal(goal),
              weekly_rate_pct: ratePct,
            },
          },
        }
      })
      showToast(`ZIEL AKTUALISIERT // ${goal.toUpperCase()}`, 'neutral')
    },
    [showToast]
  )

  const handleQueueOffContribution = useCallback(
    (job: OfflineContributionJob) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        return {
          ...prev,
          nutrition: {
            ...nut,
            off_write_queue: [job, ...nut.off_write_queue],
          },
        }
      })
      showToast('OFF-BEITRAG IN OFFLINE-QUEUE GESPEICHERT', 'neutral')
    },
    [showToast]
  )

  // --- Personal Tab ("Single Source of Truth") Handlers ---
  const handleUpdatePersonalGoal = useCallback(
    (goal: PersonalNutritionGoal, weeklyRatePct: number) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const expGoal = personalGoalToExpenditureGoal(goal)
        const nextProfile = {
          ...prof.nutrition_profile,
          goal,
          weekly_rate_pct: weeklyRatePct,
        }
        const nextExpBase = computeAdaptiveExpenditure({
          weightLogs: nut.weight_logs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: expGoal,
          targetRatePctPerWeek: weeklyRatePct,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(
          nextProfile,
          nextExpBase.target_kcal,
          nextExpBase.trend_weight_kg
        )
        return {
          ...prev,
          nutrition: {
            ...nut,
            expenditure: {
              ...nextExpBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: { ...prof, nutrition_profile: nextProfile },
        }
      })
      showToast(`ZIEL SYNCHRONISIERT // ${goal.toUpperCase()}`, 'neutral')
    },
    [showToast]
  )

  const handleUpdateCoachingMode = useCallback(
    (
      mode: CoachingMode,
      macroPref: MacroPreference,
      collab?: { protein_g: number; fat_g: number; carbs_g: number }
    ) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const nextProfile = {
          ...prof.nutrition_profile,
          coaching_mode: mode,
          macro_preference: macroPref,
          collaborative_macros: collab ?? prof.nutrition_profile.collaborative_macros,
        }
        const macros = computeProfileMacros(
          nextProfile,
          nut.expenditure.target_kcal,
          nut.expenditure.trend_weight_kg
        )
        return {
          ...prev,
          nutrition: {
            ...nut,
            expenditure: {
              ...nut.expenditure,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: { ...prof, nutrition_profile: nextProfile },
        }
      })
    },
    []
  )

  const handleUpdateBaselineActivity = useCallback(
    (neat: DailyNeatLevel, freqPerWeek: number) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const neatFactor = neatLevelToFactor(neat)
        const trainingFactor = trainingFreqToFactor(freqPerWeek)
        const nextProfile = {
          ...prof.nutrition_profile,
          baseline_activity: { daily_neat_level: neat, training_frequency_per_week: freqPerWeek },
        }
        const nextExpBase = computeAdaptiveExpenditure({
          weightLogs: nut.weight_logs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor,
          trainingFactor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(
          nextProfile,
          nextExpBase.target_kcal,
          nextExpBase.trend_weight_kg
        )
        return {
          ...prev,
          nutrition: {
            ...nut,
            expenditure: {
              ...nextExpBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: { ...prof, nutrition_profile: nextProfile },
        }
      })
      showToast('BASELINE-AKTIVITÄT & TDEE AKTUALISIERT', 'neutral')
    },
    [showToast]
  )

  const handleUpdateContextFlags = useCallback(
    (patch: Partial<NutritionContextFlags>) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const nextFlags = { ...prof.nutrition_profile.context_flags, ...patch }
        const nextGoal = nextFlags.is_diet_break ? 'maintenance' : prof.nutrition_profile.goal
        const nextRate = nextFlags.is_diet_break ? 0 : prof.nutrition_profile.weekly_rate_pct
        const nextExp = computeAdaptiveExpenditure({
          weightLogs: nut.weight_logs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: personalGoalToExpenditureGoal(nextGoal),
          targetRatePctPerWeek: nextRate,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        return {
          ...prev,
          nutrition: { ...nut, expenditure: nextExp },
          user_profile: {
            ...prof,
            nutrition_profile: {
              ...prof.nutrition_profile,
              goal: nextGoal,
              weekly_rate_pct: nextRate,
              context_flags: nextFlags,
            },
          },
        }
      })
      showToast('KONTEXT-FLAG AKTUALISIERT', 'neutral')
    },
    [showToast]
  )

  const handleApplyHabitsBackfill = useCallback(
    (days: number, startKg: number, endKg: number, avgKcal: number) => {
      const today = getTodayIso()
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const backfilled = generateHabitsBackfill(days, startKg, endKg, avgKcal, today)
        const nextExpBase = computeAdaptiveExpenditure({
          weightLogs: backfilled,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor: nut.expenditure.training_factor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(
          prof.nutrition_profile,
          nextExpBase.target_kcal,
          nextExpBase.trend_weight_kg
        )
        return {
          ...prev,
          nutrition: {
            ...nut,
            weight_logs: backfilled,
            expenditure: {
              ...nextExpBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: {
            ...prof,
            nutrition_profile: {
              ...prof.nutrition_profile,
              weight_history: backfilled.map((w) => ({
                date: w.date,
                weight_kg: w.scale_weight_kg,
                trend_weight: w.trend_weight_kg,
              })),
            },
          },
        }
      })
      showToast(`HABITS BACKFILL // ${days} TAGE ÜBERNOMMEN`, 'neutral')
    },
    [showToast]
  )

  const handleUpdateOneRepMax = useCallback(
    (liftKey: MainLiftKey, weightKg: number, reps: number) => {
      const today = getTodayIso()
      const est = estimate1RM(weightKg, reps)
      setStore((prev) => {
        const prof = prev.user_profile ?? createInitialUserProfile(prev.nutrition?.weight_logs)
        const cur = prof.training_profile.one_rep_maxes[liftKey]
        if (!cur) return prev
        return {
          ...prev,
          user_profile: {
            ...prof,
            training_profile: {
              ...prof.training_profile,
              one_rep_maxes: {
                ...prof.training_profile.one_rep_maxes,
                [liftKey]: {
                  ...cur,
                  e1rm_kg: est.e1rm_kg,
                  source_weight_kg: weightKg,
                  source_reps: reps,
                  updated_at: today,
                },
              },
            },
          },
        }
      })
      showToast(`1RM SYNCHRONISIERT // ${est.e1rm_kg} KG`, 'neutral')
    },
    [showToast]
  )

  const handleToggleWeakPoint = useCallback((muscle: MuscleGroup) => {
    setStore((prev) => {
      const prof = prev.user_profile ?? createInitialUserProfile(prev.nutrition?.weight_logs)
      const cur = prof.training_profile.weak_points
      const exists = cur.includes(muscle)
      const next = exists ? cur.filter((m) => m !== muscle) : [...cur.slice(-2), muscle]
      return {
        ...prev,
        user_profile: {
          ...prof,
          training_profile: {
            ...prof.training_profile,
            weak_points: next,
          },
        },
      }
    })
  }, [])

  const handleUpdateSplitConfig = useCallback(
    (daysPerWeek: number, weekdays: string[], splitLabel: string) => {
      setStore((prev) => {
        const nut = prev.nutrition ?? createInitialNutritionState()
        const prof = prev.user_profile ?? createInitialUserProfile(nut.weight_logs)
        const trainingFactor = trainingFreqToFactor(daysPerWeek)
        const nextExp = computeAdaptiveExpenditure({
          weightLogs: nut.weight_logs,
          heightCm: nut.expenditure.height_cm,
          age: nut.expenditure.age,
          sex: nut.expenditure.sex,
          neatFactor: nut.expenditure.neat_factor,
          trainingFactor,
          targetGoal: nut.expenditure.target_goal,
          targetRatePctPerWeek: nut.expenditure.target_rate_pct_per_week,
          existingCheckins: nut.expenditure.weekly_checkins,
          lastCheckinDate: nut.expenditure.last_checkin_date,
        })
        return {
          ...prev,
          nutrition: { ...nut, expenditure: nextExp },
          user_profile: {
            ...prof,
            nutrition_profile: {
              ...prof.nutrition_profile,
              baseline_activity: {
                ...prof.nutrition_profile.baseline_activity,
                training_frequency_per_week: daysPerWeek,
              },
            },
            training_profile: {
              ...prof.training_profile,
              split_config: {
                days_per_week: daysPerWeek,
                active_weekdays: weekdays,
                split_label: splitLabel,
              },
            },
          },
        }
      })
    },
    []
  )

  const handleSaveExercisePreference = useCallback(
    (pref: ExercisePreference) => {
      setStore((prev) => {
        const prof = prev.user_profile ?? createInitialUserProfile(prev.nutrition?.weight_logs)
        const filtered = prof.training_profile.exercise_preferences.filter(
          (p) => p.exercise_id !== pref.exercise_id
        )
        return {
          ...prev,
          user_profile: {
            ...prof,
            training_profile: {
              ...prof.training_profile,
              exercise_preferences: [pref, ...filtered],
            },
          },
        }
      })
      showToast('FEEL & ALTERNATIVE IM WORKOUT PRIORISIERT', 'neutral')
    },
    [showToast]
  )

  const handleLogRecovery = useCallback(
    (entry: Omit<RecoveryLogEntry, 'id'>) => {
      setStore((prev) => {
        const prof = prev.user_profile ?? createInitialUserProfile(prev.nutrition?.weight_logs)
        const filtered = prof.recovery_state.history.filter((h) => h.date !== entry.date)
        return {
          ...prev,
          user_profile: {
            ...prof,
            recovery_state: {
              ...prof.recovery_state,
              history: [{ ...entry, id: `rec_${Date.now().toString(36)}` }, ...filtered].slice(
                0,
                30
              ),
            },
          },
        }
      })
      showToast('RECOVERY-STATUS GESPEICHERT', 'neutral')
    },
    [showToast]
  )

  const handleUpdateIntraPreset = useCallback((preset: IntraWorkoutPreset) => {
    setStore((prev) => {
      const prof = prev.user_profile ?? createInitialUserProfile(prev.nutrition?.weight_logs)
      return {
        ...prev,
        user_profile: {
          ...prof,
          intra_workout_preset: preset,
        },
      }
    })
  }, [])

  const handleTransferIntraToFoodLog = useCallback(() => {
    const today = getTodayIso()
    const preset = store.user_profile?.intra_workout_preset ?? {
      name: 'Intra-Workout Formel',
      eaas_g: 6,
      carbs_g: 25,
      sodium_mg: 400,
      potassium_mg: 200,
      magnesium_mg: 60,
    }
    const { entry, foodItem } = createIntraLogEntry(preset, today)
    handleAddFoodEntries([entry], [foodItem])
    showToast(
      `INTRA-WORKOUT GELOGGT // ${preset.eaas_g}G EAA + ${preset.carbs_g}G CARBS`,
      'neutral'
    )
  }, [store.user_profile?.intra_workout_preset, handleAddFoodEntries, showToast])

  const checkInPause = store.user_profile
    ? shouldPauseCheckIn(store.user_profile.nutrition_profile.context_flags, getTodayIso())
    : { paused: false, reason: null, days_remaining: null, resume_date: null }

  const e1rmByExerciseId = useMemo(() => {
    const map = new Map<string, number>()
    if (!store.user_profile) return map
    for (const entry of Object.values(store.user_profile.training_profile.one_rep_maxes)) {
      if (entry.exercise_id) map.set(entry.exercise_id, entry.e1rm_kg)
    }
    return map
  }, [store.user_profile])

  const preferenceByExerciseId = useMemo(() => {
    const map = new Map<string, ExercisePreference>()
    if (!store.user_profile) return map
    for (const pref of store.user_profile.training_profile.exercise_preferences) {
      map.set(pref.exercise_id, pref)
    }
    return map
  }, [store.user_profile])

  const activeTemplate = store.program.workouts.find(
    (w) => w.id === store.active_workout.workout_template_id
  )
  const activeGroup = activeTemplate?.group_id
    ? (store.program.workout_groups ?? []).find((g) => g.id === activeTemplate.group_id) ?? null
    : null

  const rpeModalContext = rpeModal
    ? (() => {
        const exLog = store.active_workout.exercises.find((e) => e.id === rpeModal.exLogId)
        const ex = exLog ? exerciseMap.get(exLog.exercise_id) : null
        const set = exLog?.sets.find((s) => s.id === rpeModal.setId)
        if (!exLog || !ex || !set) return null
        return {
          exerciseName: ex.name,
          isLastSet: rpeModal.isLastSet,
          currentRpe: set.lsrpe ?? set.rpe_actual,
        }
      })()
    : null

  const progressPct =
    workingCounts.total > 0 ? Math.round((workingCounts.completed / workingCounts.total) * 100) : 0

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF] flex justify-center">
      <div className="w-full max-w-md min-h-screen bg-[#000000] relative sm:border-x sm:border-white/[0.1]">
        {/* Toast */}
        {toast && (
          <div className="fixed top-4 inset-x-0 z-50 flex justify-center px-4 pointer-events-none">
            <div
              className={`w-full max-w-md rounded-full px-5 py-3 font-tech font-bold text-xs tracking-wider uppercase text-center shadow-2xl animate-pop ${
                toast.tone === 'neutral'
                  ? 'bg-[#FFFFFF] text-[#000000] border border-white/[0.2]'
                  : 'bg-[#D71921] text-[#FFFFFF]'
              }`}
            >
              {toast.msg}
            </div>
          </div>
        )}

        {activeTab === 'workout' && (
          <div className={restTimer ? 'pb-48' : 'pb-28'}>
            {/* Sticky Header: Block/Week/Wave + Group Badge + Deload Badge + Total Time + Working Sets Progress */}
            <header className="sticky top-0 z-20 bg-[#000000]/95 backdrop-blur-xl border-b border-white/[0.14] pt-safe">
              <div className="px-3.5 py-2.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap font-tech text-[11px] text-[#8E8E8E]">
                      <span className="w-2 h-2 rounded-full bg-[#D71921] n-pulse" />
                      <span>
                        {store.program.periodization_type.toUpperCase()} · W
                        {store.program.current_week_number}
                      </span>
                      <span>//</span>
                      <button
                        type="button"
                        onClick={() => setActiveTab('volume')}
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase truncate max-w-[175px] ${
                          activeGroup
                            ? 'bg-white/[0.1] text-[#FFFFFF]'
                            : 'bg-[#D71921]/20 text-[#D71921]'
                        }`}
                      >
                        {activeGroup ? activeGroup.name : 'ISOLIERT'}
                      </button>
                    </div>
                    <h1 className="text-base font-bold tracking-tight text-[#FFFFFF] truncate mt-0.5">
                      {store.active_workout.workout_name}
                    </h1>
                    {currentWeek && (
                      <div className="font-tech text-[10px] text-[#7D7D7D] truncate">
                        {currentWeek.block_name} · {currentWeek.wave_label}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      id="header-deload-toggle"
                      type="button"
                      onClick={handleToggleDeload}
                      className={`touch-btn px-2.5 py-1 rounded-full font-tech text-[10px] font-bold border ${
                        isDeload
                          ? 'bg-[#D71921] border-[#D71921] text-[#FFFFFF]'
                          : 'bg-[#161616] border-white/[0.14] text-[#9E9E9E]'
                      }`}
                    >
                      {isDeload ? 'DELOAD -20%' : 'DELOAD'}
                    </button>
                    <button
                      type="button"
                      aria-label="Backup exportieren"
                      onClick={() => exportStateJson(store)}
                      className="touch-btn w-8 h-8 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC]"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Live Telemetry Bar: Total Time + Working Sets Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between font-tech text-xs">
                    <span className="text-[#9E9E9E]">
                      TIME <strong className="text-[#FFFFFF]">{formatClock(elapsedSec)}</strong>
                    </span>
                    <span id="working-sets-counter" className="font-bold text-[#FFFFFF]">
                      {workingCounts.completed} / {workingCounts.total} WORKING SETS
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-white/[0.12] overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isDeload ? 'bg-[#D71921]' : 'bg-[#FFFFFF]'
                      }`}
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </header>

            <main className="px-3.5 pt-3.5 space-y-3.5">
              {/* Deload Failure Warning */}
              {isDeload && (
                <div className="rounded-2xl bg-[#1A0809] border border-[#D71921] p-3 flex items-start gap-2.5 text-xs animate-pop">
                  <AlertTriangle className="w-4 h-4 text-[#D71921] mt-0.5 shrink-0" />
                  <div>
                    <div className="font-tech font-bold text-[#FFFFFF] uppercase">
                      DELOAD-MODUS AKTIV (-20 % WORKING SETS)
                    </div>
                    <p className="text-[#CCCCCC] mt-0.5">
                      Geplantes Arbeitssatz-Volumen automatisch reduziert. Keine Sätze bis zum
                      Muskelversagen (Ziel RPE ≤ 7,5).
                    </p>
                  </div>
                </div>
              )}

              {/* Pre-Session Bar (Readiness + Optional Warm-up Timer + Calm Deficit Cue) */}
              <PreSessionBar
                readiness={store.active_workout.readiness}
                sustainedDeficitKcal={store.nutrition?.expenditure.sustained_deficit_kcal ?? 0}
                onChangeReadiness={handleUpdateReadiness}
              />

              {/* Exercise Cards */}
              {store.active_workout.exercises.map((exLog, idx) => {
                const exercise = exerciseMap.get(exLog.exercise_id)
                if (!exercise) return null
                return (
                  <ExerciseCard
                    key={exLog.id}
                    index={idx}
                    exLog={exLog}
                    exercise={exercise}
                    allExercises={store.exercises}
                    history={store.workout_history}
                    isDeload={isDeload}
                    linkedE1rmKg={e1rmByExerciseId.get(exLog.exercise_id)}
                    exercisePreference={preferenceByExerciseId.get(exLog.exercise_id)}
                    onUpdateSet={(setId, updater) => handleUpdateSet(exLog.id, setId, updater)}
                    onToggleSetComplete={(set, prevSet) =>
                      handleToggleSetComplete(exLog.id, set, prevSet)
                    }
                    onOpenRpePicker={(setId, isLastSet) =>
                      setRpeModal({ exLogId: exLog.id, setId, isLastSet })
                    }
                    onAddWorkingSet={() => handleAddWorkingSet(exLog.id)}
                    onSwapExercise={(newId) => handleSwapExercise(exLog.id, newId)}
                  />
                )
              })}

              {/* Finish & Reset Row */}
              <div className="space-y-2 pt-1">
                <button
                  id="finish-session-btn"
                  type="button"
                  onClick={handleFinishSession}
                  className="touch-btn w-full h-14 rounded-full bg-[#D71921] hover:bg-[#E51D26] text-[#FFFFFF] font-tech text-sm font-bold tracking-[0.14em] uppercase"
                >
                  SESSION ABSCHLIESSEN & LOGGEN
                </button>
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="touch-btn w-full h-10 rounded-full bg-[#111111] border border-white/[0.12] font-tech text-xs text-[#8E8E8E] flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>DEMO-SESSION ZURÜCKSETZEN</span>
                </button>
              </div>
            </main>
          </div>
        )}

        {activeTab === 'food' && store.nutrition && (
          <FoodLogView
            nutrition={store.nutrition}
            workoutContextLabel={store.active_workout.workout_name}
            isDeloadWeek={isDeload}
            intraPreset={store.user_profile?.intra_workout_preset}
            checkInPauseNote={checkInPause.paused ? checkInPause.reason : null}
            onQuickLogIntra={handleTransferIntraToFoodLog}
            onAddFoodEntries={handleAddFoodEntries}
            onDeleteFoodEntry={handleDeleteFoodEntry}
            onLogDailyWeight={handleLogDailyWeight}
            onRunWeeklyCheckIn={handleRunWeeklyCheckIn}
            onChangeGoal={handleChangeNutritionGoal}
            onQueueOffContribution={handleQueueOffContribution}
            onNotify={(msg) => showToast(msg, 'neutral')}
          />
        )}

        {activeTab === 'volume' && (
          <VolumeOverviewView
            program={store.program}
            exercises={store.exercises}
            activeWorkout={store.active_workout}
            isDeload={isDeload}
            weakPoints={store.user_profile?.training_profile.weak_points ?? []}
            onChangePeriodization={(type: PeriodizationType) =>
              setStore((prev) => ({
                ...prev,
                program: { ...prev.program, periodization_type: type },
              }))
            }
            onSelectWeek={handleSelectWeek}
            onToggleDeload={handleToggleDeload}
            onSelectWorkoutTemplate={handleSelectWorkoutTemplate}
            onCreateGroup={handleCreateGroup}
            onDeleteGroup={handleDeleteGroup}
            onAssignWorkoutGroup={handleAssignWorkoutGroup}
          />
        )}

        {activeTab === 'macros' && (
          <MacroCalculatorView
            profile={store.macro_profile}
            onChangeProfile={(patch) =>
              setStore((prev) => ({
                ...prev,
                macro_profile: { ...prev.macro_profile, ...patch },
              }))
            }
          />
        )}

        {activeTab === 'personal' && store.user_profile && store.nutrition && (
          <PersonalTabView
            profile={store.user_profile}
            nutrition={store.nutrition}
            exercises={store.exercises}
            activeWorkoutName={store.active_workout.workout_name}
            activeReadiness={store.active_workout.readiness}
            isDeload={isDeload}
            onLogDailyWeight={handleLogDailyWeight}
            onUpdateNutritionGoal={handleUpdatePersonalGoal}
            onUpdateCoachingMode={handleUpdateCoachingMode}
            onUpdateBaselineActivity={handleUpdateBaselineActivity}
            onUpdateContextFlags={handleUpdateContextFlags}
            onApplyHabitsBackfill={handleApplyHabitsBackfill}
            onUpdateOneRepMax={handleUpdateOneRepMax}
            onToggleWeakPoint={handleToggleWeakPoint}
            onUpdateSplitConfig={handleUpdateSplitConfig}
            onSaveExercisePreference={handleSaveExercisePreference}
            onLogRecovery={handleLogRecovery}
            onToggleDeload={handleToggleDeload}
            onUpdateIntraPreset={handleUpdateIntraPreset}
            onTransferIntraToFoodLog={handleTransferIntraToFoodLog}
          />
        )}

        {/* Floating Rest Timer */}
        {restTimer && (
          <FloatingRestTimer
            timer={restTimer}
            onAdjust={(delta) =>
              setRestTimer((prev) => {
                if (!prev) return null
                const base = prev.paused
                  ? prev.remainingSeconds
                  : Math.max(0, Math.ceil((prev.endAt - Date.now()) / 1000))
                const next = Math.max(0, base + delta)
                if (next <= 0) return null
                return {
                  ...prev,
                  totalSeconds: Math.max(prev.totalSeconds, next),
                  remainingSeconds: next,
                  endAt: Date.now() + next * 1000,
                }
              })
            }
            onTogglePause={() =>
              setRestTimer((prev) => {
                if (!prev) return null
                if (prev.paused) {
                  return {
                    ...prev,
                    paused: false,
                    endAt: Date.now() + prev.remainingSeconds * 1000,
                  }
                }
                return {
                  ...prev,
                  paused: true,
                  remainingSeconds: Math.max(1, Math.ceil((prev.endAt - Date.now()) / 1000)),
                }
              })
            }
            onSkip={() => setRestTimer(null)}
          />
        )}

        {/* LSRPE / RPE 6.0-13.0 Picker Modal */}
        {rpeModalContext && (
          <RpePickerModal
            exerciseName={rpeModalContext.exerciseName}
            isLastSet={rpeModalContext.isLastSet}
            isDeload={isDeload}
            currentRpe={rpeModalContext.currentRpe}
            onSelect={handleSelectRpe}
            onClose={() => setRpeModal(null)}
          />
        )}

        {/* Floating Bottom Navigation Dock (5 Tabs) */}
        <nav
          aria-label="Hauptnavigation"
          className="fixed bottom-0 inset-x-0 z-30 flex justify-center pointer-events-none px-2.5 pb-safe"
        >
          <div className="w-full max-w-md pointer-events-auto rounded-full bg-[#111111]/95 backdrop-blur-xl border border-white/[0.15] p-1.5 shadow-[0_12px_32px_rgba(0,0,0,0.85)]">
            <div className="grid grid-cols-5 gap-1">
              {(
                [
                  { id: 'workout', label: 'WORKOUT', icon: Dumbbell },
                  { id: 'food', label: 'FOOD', icon: Utensils },
                  { id: 'volume', label: 'VOL', icon: BarChart3 },
                  { id: 'macros', label: 'MAKRO', icon: Flame },
                  { id: 'personal', label: 'PROFIL', icon: User },
                ] as const
              ).map(({ id, label, icon: Icon }) => {
                const active = activeTab === id
                return (
                  <button
                    key={id}
                    id={`nav-${id}`}
                    type="button"
                    onClick={() => setActiveTab(id)}
                    className={`touch-btn relative flex flex-col items-center justify-center gap-1 py-2 rounded-full min-h-[50px] ${
                      active
                        ? 'bg-[#FFFFFF] text-[#000000]'
                        : 'text-[#8E8E8E] hover:text-[#FFFFFF]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={active ? 2.2 : 1.75} />
                    <span className="font-tech text-[9px] font-bold tracking-wider leading-none">
                      {label}
                    </span>
                    {active && (
                      <span
                        className={`w-1.5 h-1.5 rounded-full absolute top-1.5 right-2 ${
                          id === 'food' || id === 'personal' ? 'bg-[#000000]' : 'bg-[#D71921]'
                        }`}
                      />
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        </nav>
      </div>
    </div>
  )
}

export default App
