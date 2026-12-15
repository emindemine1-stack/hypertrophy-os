import { Award, BarChart3, Dumbbell, User, Utensils, X, Zap } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AiTrainingCoachModal } from './components/AiTrainingCoachModal'
import { AppWalkthroughModal } from './components/AppWalkthroughModal'
import { AvatarView } from './components/AvatarView'
import { FloatingRestTimer, type ActiveRestState } from './components/FloatingRestTimer'
import { FoodLogView } from './components/FoodLogView'
import { HealthCheckModal } from './components/HealthCheckModal'
import { OnboardingSetupView } from './components/OnboardingSetupView'
import { PersonalTabView } from './components/PersonalTabView'
import { VolumeOverviewView } from './components/VolumeOverviewView'
import { WorkoutView } from './components/WorkoutView'
import { createInitialNutritionState, getTodayIso } from './data/nutritionSeed'
import { createInitialUserProfile } from './data/personalSeed'
import {
  buildCleanWorkoutLog,
  buildUserStateFromOnboarding,
  createTabulaRasaState,
  type OnboardingPayload,
} from './data/tabulaRasa'
import {
  clearPersistedState,
  exportStateJson,
  loadPersistedState,
  parseImportedBackupJson,
  savePersistedState,
} from './db/indexedDb'
import { LanguageContext } from './i18n/LanguageContext'
import {
  getLocaleForLanguage,
  pickText,
  readStoredLanguage,
  writeStoredLanguage,
} from './i18n/translations'
import type {
  AppLanguage,
  Exercise,
  HypertrophyStoreState,
  MacroProfile,
  MainViewTab,
  SetLog,
  TemplateExercise,
  WorkoutTemplate,
} from './types/hypertrophy'
import type { BuddySlot, GymPact } from './types/lemurmin'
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
  MacroPreference,
  NutritionContextFlags,
  PersonalNutritionGoal,
} from './types/personal'
import { buildAiCoachSummary } from './utils/aiSummaryExport'
import type { GeneratedWorkoutPlan } from './utils/aiTrainingCoach'
import { playDigitalBlip, unlockAudio, vibrateDevice } from './utils/audioFeedback'
import { createInitialAvatarState, evaluateAvatarWeekRollover } from './utils/avatarEngine'
import { getBuddySyncAdapter, mockAdapter, readBuddyConfig } from './utils/buddySync'
import { getLocalDateKey, recordCompletedGymPactDate } from './utils/gymPactStore'
import {
  clearHealthProfile,
  getLocalizedHealthText,
  readHealthProfile,
  writeHealthProfile,
  type HealthCustomizationProfile,
} from './utils/healthProfileStore'
import { translateHealthProfile } from './utils/aiHealthProfiler'
import { getGeminiApiKey } from './utils/foodWaterfall'
import { readWaterState, writeWaterState } from './utils/waterStore'
import {
  playDeleteOrError,
  playNavTick,
  playSetComplete,
  playUiTick,
  playWorkoutFinish,
} from './utils/soundEngine'
import { formatInputWeight, parseDecimal } from './utils/hypertrophyEngine'
import {
  computeAdaptiveExpenditure,
  createWeeklyCheckIn,
  recomputeWeightTrends,
  sumDailyNutrients,
} from './utils/nutritionEngine'
import {
  computeProfileMacros,
  expenditureGoalToPersonalGoal,
  generateHabitsBackfill,
  neatLevelToFactor,
  personalGoalToExpenditureGoal,
  shouldPauseCheckIn,
  trainingFreqToFactor,
} from './utils/personalEngine'
import { useKeyboardAutoScroll, useVisualViewport } from './utils/useVisualViewport'

export function App() {
  useKeyboardAutoScroll()
  const vp = useVisualViewport()
  const [store, setStore] = useState<HypertrophyStoreState>(() => ({
    ...createTabulaRasaState(),
    language: readStoredLanguage(),
  }))
  const [hydrated, setHydrated] = useState(false)
  const [activeTab, setActiveTab] = useState<MainViewTab>('workout')
  const [nowTick, setNowTick] = useState(() => Date.now())
  const [restTimer, setRestTimer] = useState<ActiveRestState | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [appTourOpen, setAppTourOpen] = useState(false)
  const [coachOpen, setCoachOpen] = useState(false)
  const [healthCheckOpen, setHealthCheckOpen] = useState(false)

  const lang: AppLanguage = store.language ?? 'en'
  const tr = useCallback((de: string, en: string) => pickText(lang, de, en), [lang])

  const setLang = useCallback((nextLang: AppLanguage) => {
    writeStoredLanguage(nextLang)
    setStore((prev) => ({ ...prev, language: nextLang }))
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  // Keep persisted Healthmaxxing profile translated into the active language
  useEffect(() => {
    const existing = readHealthProfile()
    if (!existing) return
    const loc = getLocalizedHealthText(existing, lang)
    if (!loc.needsTranslation) return
    let cancelled = false
    void translateHealthProfile(existing, lang, getGeminiApiKey()).then((updated) => {
      if (!cancelled) {
        writeHealthProfile(updated)
      }
    })
    return () => {
      cancelled = true
    }
  }, [lang])

  const langContextValue = useMemo(
    () => ({
      lang,
      locale: getLocaleForLanguage(lang),
      setLang,
      tr,
    }),
    [lang, setLang, tr]
  )

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2600)
  }, [])

  // Load persisted IndexedDB state on mount (+ automatic Avatar week rollover)
  useEffect(() => {
    let mounted = true
    loadPersistedState().then((loaded) => {
      if (mounted && loaded && loaded.program) {
        const nutrition = loaded.nutrition ?? createInitialNutritionState()
        const userProfile = loaded.user_profile ?? createInitialUserProfile(nutrition.weight_logs)
        const resolvedLang = loaded.language ?? readStoredLanguage()
        const baseAvatar = loaded.avatar ?? createInitialAvatarState()
        const { nextAvatar } = evaluateAvatarWeekRollover({
          avatar: baseAvatar,
          workoutHistory: loaded.workout_history ?? [],
          foodLogs: nutrition.food_logs,
          dailyProteinTargetG: nutrition.expenditure.target_protein_g,
          dailyKcalTarget: nutrition.expenditure.target_kcal,
          nutritionGoal: userProfile.nutrition_profile.goal,
          contextFlags: userProfile.nutrition_profile.context_flags,
        })
        writeStoredLanguage(resolvedLang)
        setStore({
          ...loaded,
          language: resolvedLang,
          onboarding_completed: loaded.onboarding_completed ?? true,
          active_workout: loaded.active_workout ?? null,
          nutrition,
          user_profile: userProfile,
          avatar: nextAvatar,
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

  // Active workout clock tick
  useEffect(() => {
    const id = window.setInterval(() => setNowTick(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  // Wall-clock Rest Timer
  const isRestTicking = Boolean(restTimer && !restTimer.paused)
  useEffect(() => {
    if (!isRestTicking) return
    const id = window.setInterval(() => {
      setRestTimer((prev) => {
        if (!prev || prev.paused) return prev
        const remaining = Math.ceil((prev.endAt - Date.now()) / 1000)
        if (remaining <= 0) {
          playDigitalBlip(true)
          vibrateDevice([220, 100, 220])
          showToast(`${tr('Pause vorbei', 'Rest complete')} · ${prev.exerciseName}`)
          return null
        }
        if (remaining === prev.remainingSeconds) return prev
        return { ...prev, remainingSeconds: remaining }
      })
    }, 250)
    return () => window.clearInterval(id)
  }, [isRestTicking, showToast, tr])

  const exerciseMap = useMemo(
    () => new Map(store.exercises.map((e) => [e.id, e])),
    [store.exercises]
  )

  const elapsedSec = store.active_workout
    ? Math.max(0, Math.floor((nowTick - store.active_workout.started_at) / 1000))
    : 0

  // --- Onboarding & Backup Handlers ---

  const handleCompleteOnboarding = useCallback(
    (payload: OnboardingPayload) => {
      const next = buildUserStateFromOnboarding(payload)
      setStore({ ...next, language: lang })
      setRestTimer(null)
      setActiveTab('workout')
      showToast(tr('Profil eingerichtet', 'Profile ready'))
    },
    [showToast, lang, tr]
  )

  const handleImportBackup = useCallback(
    (rawJson: string) => {
      const parsed = parseImportedBackupJson(rawJson)
      if (!parsed) {
        showToast(tr('Ungültige Backup-Datei', 'Invalid backup file'))
        return
      }
      const nutrition = parsed.nutrition ?? createInitialNutritionState()
      const userProfile = parsed.user_profile ?? createInitialUserProfile(nutrition.weight_logs)
      const restoredLang = parsed.language ?? lang
      writeStoredLanguage(restoredLang)
      setStore({
        ...parsed,
        language: restoredLang,
        onboarding_completed: true,
        active_workout: parsed.active_workout ?? null,
        nutrition,
        user_profile: userProfile,
      })
      setRestTimer(null)
      showToast(pickText(restoredLang, 'Backup wiederhergestellt', 'Backup restored'))
    },
    [lang, showToast, tr]
  )

  const handleResetTabulaRasa = useCallback(() => {
    void clearPersistedState()
    writeStoredLanguage('en')
    setStore({ ...createTabulaRasaState(), language: 'en' })
    setRestTimer(null)
    setActiveTab('workout')
    showToast(tr('Daten zurückgesetzt', 'Data reset'))
  }, [showToast, tr])

  // --- Manual Split & Training Day Management ---

  const handleCreateDay = useCallback(
    (name: string) => {
      const trimmed = name.trim()
      if (!trimmed) return
      setStore((prev) => {
        const nextIdx = prev.program.workouts.length + 1
        const newDay: WorkoutTemplate = {
          id: `wk_${Date.now().toString(36)}`,
          group_id: null,
          day_index: nextIdx,
          day_label: `Tag ${nextIdx}`,
          name: trimmed,
          exercises: [],
        }
        return {
          ...prev,
          program: {
            ...prev.program,
            workouts: [...prev.program.workouts, newDay],
          },
        }
      })
      showToast(tr(`Trainingstag „${trimmed}“ angelegt`, `Training day "${trimmed}" created`))
    },
    [showToast, tr]
  )

  const handleImportCoachPlan = useCallback(
    (plan: GeneratedWorkoutPlan, mode: 'append' | 'replace') => {
      setStore((prev) => {
        const nextExercises = [...prev.exercises]
        const findOrCreateExerciseId = (
          name: string,
          primaryMuscle: Exercise['primary_muscle'],
          category: Exercise['category'],
          restSec: number
        ): string => {
          const norm = name.trim().toLowerCase()
          const existing = nextExercises.find((e) => e.name.trim().toLowerCase() === norm)
          if (existing) return existing.id
          const newId = `ex_ai_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`
          const newEx: Exercise = {
            id: newId,
            name: name.trim(),
            category,
            primary_muscle: primaryMuscle,
            secondary_muscles: [],
            default_rest_sec: restSec,
            tempo: '2:0:1:0',
            grip_note: '',
            cues: [],
            video_url: '',
            video_timestamp_sec: 0,
            substitutions: [],
          }
          nextExercises.push(newEx)
          return newId
        }

        const baseDays = mode === 'replace' ? [] : [...prev.program.workouts]
        const stamp = Date.now().toString(36)
        const importedDays: WorkoutTemplate[] = plan.days.map((day, dIdx) => {
          const dayNumber = baseDays.length + dIdx + 1
          const templateExercises: TemplateExercise[] = day.exercises.map((ex, eIdx) => {
            const exerciseId = findOrCreateExerciseId(
              ex.name,
              ex.primary_muscle,
              ex.category,
              ex.rest_sec
            )
            return {
              id: `te_ai_${stamp}_${dIdx}_${eIdx}`,
              exercise_id: exerciseId,
              superset_badge: null,
              warmup_sets: 0,
              feeder_sets: 0,
              working_sets: ex.working_sets,
              rep_format: 'range',
              target_reps_min: ex.reps_min,
              target_reps_max: ex.reps_max,
              target_rpe: 8.5,
              technique_type: 'standard',
              rest_sec_override: ex.rest_sec,
              note: ex.note,
            }
          })
          return {
            id: `wk_ai_${stamp}_${dIdx}`,
            group_id: null,
            day_index: dayNumber,
            day_label: `Tag ${dayNumber}`,
            name: day.name,
            exercises: templateExercises,
          }
        })

        return {
          ...prev,
          exercises: nextExercises,
          program: {
            ...prev.program,
            workouts: [...baseDays, ...importedDays],
          },
        }
      })

      setCoachOpen(false)
      showToast(
        tr(
          `Plan „${plan.planName}“ übernommen (${plan.days.length} Tage)`,
          `Plan "${plan.planName}" imported (${plan.days.length} days)`
        )
      )
    },
    [showToast, tr]
  )

  const handleRenameDay = useCallback((dayId: string, name: string) => {
    setStore((prev) => ({
      ...prev,
      program: {
        ...prev.program,
        workouts: prev.program.workouts.map((w) => (w.id === dayId ? { ...w, name } : w)),
      },
      active_workout:
        prev.active_workout && prev.active_workout.workout_template_id === dayId
          ? { ...prev.active_workout, workout_name: name }
          : prev.active_workout,
    }))
  }, [])

  const handleMoveDay = useCallback((dayId: string, direction: 'up' | 'down') => {
    setStore((prev) => {
      const list = [...prev.program.workouts]
      const idx = list.findIndex((w) => w.id === dayId)
      if (idx === -1) return prev
      const target = direction === 'up' ? idx - 1 : idx + 1
      if (target < 0 || target >= list.length) return prev
      ;[list[idx], list[target]] = [list[target], list[idx]]
      const reindexed = list.map((w, i) => ({
        ...w,
        day_index: i + 1,
        day_label: `Tag ${i + 1}`,
      }))
      return {
        ...prev,
        program: { ...prev.program, workouts: reindexed },
      }
    })
  }, [])

  const handleDeleteDay = useCallback(
    (dayId: string) => {
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workouts: prev.program.workouts
            .filter((w) => w.id !== dayId)
            .map((w, i) => ({ ...w, day_index: i + 1, day_label: `Tag ${i + 1}` })),
        },
        active_workout:
          prev.active_workout && prev.active_workout.workout_template_id === dayId
            ? null
            : prev.active_workout,
      }))
      showToast(tr('Trainingstag gelöscht', 'Training day deleted'))
    },
    [showToast, tr]
  )

  const handleAddExerciseToDay = useCallback(
    (
      dayId: string,
      exerciseId: string,
      sets: number,
      repsMin: number,
      repsMax: number,
      restSec: number
    ) => {
      const newTe: TemplateExercise = {
        id: `te_${Date.now().toString(36)}`,
        exercise_id: exerciseId,
        superset_badge: null,
        warmup_sets: 0,
        feeder_sets: 0,
        working_sets: Math.max(1, sets),
        rep_format: 'range',
        target_reps_min: repsMin,
        target_reps_max: repsMax,
        target_rpe: 8,
        technique_type: 'standard',
        rest_sec_override: restSec,
      }
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workouts: prev.program.workouts.map((w) =>
            w.id === dayId ? { ...w, exercises: [...w.exercises, newTe] } : w
          ),
        },
      }))
      showToast(tr('Übung hinzugefügt', 'Exercise added'))
    },
    [showToast, tr]
  )

  const handleCreateExerciseAndAddToDay = useCallback(
    (
      dayId: string,
      exercise: Exercise,
      sets: number,
      repsMin: number,
      repsMax: number,
      restSec: number
    ) => {
      const newTe: TemplateExercise = {
        id: `te_${Date.now().toString(36)}`,
        exercise_id: exercise.id,
        superset_badge: null,
        warmup_sets: 0,
        feeder_sets: 0,
        working_sets: Math.max(1, sets),
        rep_format: 'range',
        target_reps_min: repsMin,
        target_reps_max: repsMax,
        target_rpe: 8,
        technique_type: 'standard',
        rest_sec_override: restSec,
      }
      setStore((prev) => ({
        ...prev,
        exercises: [...prev.exercises, exercise],
        program: {
          ...prev.program,
          workouts: prev.program.workouts.map((w) =>
            w.id === dayId ? { ...w, exercises: [...w.exercises, newTe] } : w
          ),
        },
      }))
      showToast(tr(`${exercise.name} hinzugefügt`, `${exercise.name} added`))
    },
    [showToast, tr]
  )

  const handleUpdateDayExercise = useCallback(
    (dayId: string, templateExerciseId: string, patch: Partial<TemplateExercise>) => {
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workouts: prev.program.workouts.map((w) =>
            w.id === dayId
              ? {
                  ...w,
                  exercises: w.exercises.map((te) =>
                    te.id === templateExerciseId ? { ...te, ...patch } : te
                  ),
                }
              : w
          ),
        },
      }))
    },
    []
  )

  const handleMoveDayExercise = useCallback(
    (dayId: string, templateExerciseId: string, direction: 'up' | 'down') => {
      setStore((prev) => ({
        ...prev,
        program: {
          ...prev.program,
          workouts: prev.program.workouts.map((w) => {
            if (w.id !== dayId) return w
            const list = [...w.exercises]
            const idx = list.findIndex((te) => te.id === templateExerciseId)
            if (idx === -1) return w
            const target = direction === 'up' ? idx - 1 : idx + 1
            if (target < 0 || target >= list.length) return w
            ;[list[idx], list[target]] = [list[target], list[idx]]
            return { ...w, exercises: list }
          }),
        },
      }))
    },
    []
  )

  const handleDeleteDayExercise = useCallback((dayId: string, templateExerciseId: string) => {
    setStore((prev) => ({
      ...prev,
      program: {
        ...prev.program,
        workouts: prev.program.workouts.map((w) =>
          w.id === dayId
            ? { ...w, exercises: w.exercises.filter((te) => te.id !== templateExerciseId) }
            : w
        ),
      },
    }))
  }, [])

  // --- Active Workout Execution Handlers ---

  const handleStartWorkout = useCallback((dayId: string) => {
    unlockAudio()
    setRestTimer(null)
    setStore((prev) => {
      const tpl = prev.program.workouts.find((w) => w.id === dayId)
      if (!tpl) return prev
      const log = buildCleanWorkoutLog(prev.program.id, tpl, prev.exercises, prev.workout_history)
      return { ...prev, active_workout: log }
    })
  }, [])

  const handleFinishWorkout = useCallback(() => {
    playWorkoutFinish()
    setRestTimer(null)
    setStore((prev) => {
      if (!prev.active_workout) return prev
      const finished = { ...prev.active_workout, finished_at: Date.now() }
      return {
        ...prev,
        workout_history: [finished, ...prev.workout_history],
        active_workout: null,
      }
    })
    showToast(tr('Workout gespeichert', 'Workout saved'))
  }, [showToast, tr])

  const handleDiscardWorkout = useCallback(() => {
    playDeleteOrError()
    setRestTimer(null)
    setStore((prev) => ({ ...prev, active_workout: null }))
    showToast(tr('Workout verworfen', 'Workout discarded'))
  }, [showToast, tr])

  const handleUpdateSetField = useCallback(
    (exLogId: string, setId: string, field: 'weight' | 'reps', value: string) => {
      setStore((prev) => {
        if (!prev.active_workout) return prev
        return {
          ...prev,
          active_workout: {
            ...prev.active_workout,
            exercises: prev.active_workout.exercises.map((ex) =>
              ex.id !== exLogId
                ? ex
                : {
                    ...ex,
                    sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: value } : s)),
                  }
            ),
          },
        }
      })
    },
    []
  )

  const handleStepSetField = useCallback(
    (exLogId: string, setId: string, field: 'weight' | 'reps', delta: number) => {
      setStore((prev) => {
        if (!prev.active_workout) return prev
        return {
          ...prev,
          active_workout: {
            ...prev.active_workout,
            exercises: prev.active_workout.exercises.map((ex) =>
              ex.id !== exLogId
                ? ex
                : {
                    ...ex,
                    sets: ex.sets.map((s) => {
                      if (s.id !== setId) return s
                      const cur = parseDecimal(s[field]) ?? 0
                      const next = Math.max(0, Math.round((cur + delta) * 100) / 100)
                      return {
                        ...s,
                        [field]: field === 'weight' ? formatInputWeight(next) : String(Math.round(next)),
                      }
                    }),
                  }
            ),
          },
        }
      })
    },
    []
  )

  const handleToggleSetComplete = useCallback(
    (exLogId: string, setId: string) => {
      unlockAudio()
      if (!store.active_workout) return
      const targetEx = store.active_workout.exercises.find((e) => e.id === exLogId)
      const targetSet = targetEx?.sets.find((s) => s.id === setId)
      if (!targetEx || !targetSet) return

      const becomingCompleted = !targetSet.completed
      const exMeta = exerciseMap.get(targetEx.exercise_id)

      setStore((prev) => {
        if (!prev.active_workout) return prev
        return {
          ...prev,
          active_workout: {
            ...prev.active_workout,
            exercises: prev.active_workout.exercises.map((ex) =>
              ex.id !== exLogId
                ? ex
                : {
                    ...ex,
                    sets: ex.sets.map((s) =>
                      s.id === setId
                        ? {
                            ...s,
                            completed: becomingCompleted,
                            completed_at: becomingCompleted ? Date.now() : undefined,
                          }
                        : s
                    ),
                  }
            ),
          },
        }
      })

      if (becomingCompleted) {
        playSetComplete()
        const sec = targetEx.rest_sec || exMeta?.default_rest_sec || 120
        setRestTimer({
          exerciseName: exMeta?.name ?? 'Übung',
          totalSeconds: sec,
          remainingSeconds: sec,
          endAt: Date.now() + sec * 1000,
          paused: false,
        })
      } else {
        playUiTick()
      }
    },
    [store.active_workout, exerciseMap]
  )

  const handleAddSetToExercise = useCallback((exLogId: string) => {
    setStore((prev) => {
      if (!prev.active_workout) return prev
      return {
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) => {
            if (ex.id !== exLogId) return ex
            const working = ex.sets.filter((s) => s.set_type === 'working')
            const last = working[working.length - 1]
            const newSet: SetLog = {
              id: `set_${Date.now().toString(36)}_${working.length + 1}`,
              set_type: 'working',
              set_index: working.length + 1,
              rep_format: 'range',
              technique_type: 'standard',
              weight: last?.weight ?? '',
              reps: last?.reps ?? String(ex.target_reps_max || 10),
              completed: false,
              rpe_actual: null,
              is_last_set: true,
              lsrpe: null,
            }
            return {
              ...ex,
              sets: [...ex.sets.map((s) => ({ ...s, is_last_set: false })), newSet],
            }
          }),
        },
      }
    })
  }, [])

  const handleRemoveSetFromExercise = useCallback((exLogId: string, setId: string) => {
    setStore((prev) => {
      if (!prev.active_workout) return prev
      return {
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) => {
            if (ex.id !== exLogId) return ex
            const remaining = ex.sets.filter((s) => s.id !== setId)
            if (remaining.length === 0) return ex
            return {
              ...ex,
              sets: remaining.map((s, idx) => ({
                ...s,
                set_index: idx + 1,
                is_last_set: idx === remaining.length - 1,
              })),
            }
          }),
        },
      }
    })
  }, [])

  const handleUpdateExerciseNote = useCallback((exLogId: string, note: string) => {
    setStore((prev) => {
      if (!prev.active_workout) return prev
      const targetLog = prev.active_workout.exercises.find((e) => e.id === exLogId)
      const tplId = prev.active_workout.workout_template_id
      return {
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.map((ex) =>
            ex.id === exLogId ? { ...ex, note } : ex
          ),
        },
        program: targetLog
          ? {
              ...prev.program,
              workouts: prev.program.workouts.map((w) =>
                w.id !== tplId
                  ? w
                  : {
                      ...w,
                      exercises: w.exercises.map((te) =>
                        te.id === targetLog.template_exercise_id ? { ...te, note } : te
                      ),
                    }
              ),
            }
          : prev.program,
      }
    })
  }, [])

  const handleSwapActiveExercise = useCallback(
    (exLogId: string, newExerciseId: string) => {
      setStore((prev) => {
        if (!prev.active_workout) return prev
        const newEx = prev.exercises.find((e) => e.id === newExerciseId)
        return {
          ...prev,
          active_workout: {
            ...prev.active_workout,
            exercises: prev.active_workout.exercises.map((ex) =>
              ex.id !== exLogId
                ? ex
                : {
                    ...ex,
                    original_exercise_id: ex.original_exercise_id ?? ex.exercise_id,
                    exercise_id: newExerciseId,
                    is_swapped: true,
                    rest_sec: newEx?.default_rest_sec ?? ex.rest_sec,
                  }
            ),
          },
        }
      })
      showToast(tr('Übung getauscht', 'Exercise swapped'))
    },
    [showToast, tr]
  )

  const handleCreateAndSwapActiveExercise = useCallback(
    (exLogId: string, newExercise: Exercise) => {
      setStore((prev) => {
        if (!prev.active_workout) return prev
        return {
          ...prev,
          exercises: [...prev.exercises, newExercise],
          active_workout: {
            ...prev.active_workout,
            exercises: prev.active_workout.exercises.map((ex) =>
              ex.id !== exLogId
                ? ex
                : {
                    ...ex,
                    original_exercise_id: ex.original_exercise_id ?? ex.exercise_id,
                    exercise_id: newExercise.id,
                    is_swapped: true,
                    rest_sec: newExercise.default_rest_sec,
                  }
            ),
          },
        }
      })
      showToast(tr(`Getauscht zu ${newExercise.name}`, `Swapped to ${newExercise.name}`))
    },
    [showToast, tr]
  )

  const handleAddExerciseToActive = useCallback(
    (
      exerciseId: string,
      sets: number,
      repsMin: number,
      repsMax: number,
      restSec: number,
      newExercise?: Exercise
    ) => {
      const now = Date.now()
      const teId = `te_${now.toString(36)}`
      const newTe: TemplateExercise = {
        id: teId,
        exercise_id: exerciseId,
        superset_badge: null,
        warmup_sets: 0,
        feeder_sets: 0,
        working_sets: Math.max(1, sets),
        rep_format: 'range',
        target_reps_min: repsMin,
        target_reps_max: repsMax,
        target_rpe: 8,
        technique_type: 'standard',
        rest_sec_override: restSec,
      }
      const newSetLogs: SetLog[] = Array.from({ length: Math.max(1, sets) }, (_, idx) => ({
        id: `set_${teId}_${idx + 1}`,
        set_type: 'working',
        set_index: idx + 1,
        rep_format: 'range',
        technique_type: 'standard',
        weight: '',
        reps: String(repsMax || repsMin || 10),
        completed: false,
        rpe_actual: null,
        is_last_set: idx === sets - 1,
        lsrpe: null,
      }))

      setStore((prev) => {
        if (!prev.active_workout) return prev
        const nextExercises = newExercise ? [...prev.exercises, newExercise] : prev.exercises
        return {
          ...prev,
          exercises: nextExercises,
          program: {
            ...prev.program,
            workouts: prev.program.workouts.map((w) =>
              w.id === prev.active_workout?.workout_template_id
                ? { ...w, exercises: [...w.exercises, newTe] }
                : w
            ),
          },
          active_workout: {
            ...prev.active_workout,
            exercises: [
              ...prev.active_workout.exercises,
              {
                id: `exlog_${teId}`,
                template_exercise_id: teId,
                exercise_id: exerciseId,
                target_reps_min: repsMin,
                target_reps_max: repsMax,
                target_rpe: 8,
                rest_sec: restSec,
                note: '',
                sets: newSetLogs,
                lsrpe: null,
              },
            ],
          },
        }
      })
      showToast(tr('Übung hinzugefügt', 'Exercise added'))
    },
    [showToast, tr]
  )

  const handleRemoveExerciseFromActive = useCallback((exLogId: string) => {
    setStore((prev) => {
      if (!prev.active_workout) return prev
      return {
        ...prev,
        active_workout: {
          ...prev.active_workout,
          exercises: prev.active_workout.exercises.filter((e) => e.id !== exLogId),
        },
      }
    })
  }, [])

  // --- Food, Macro Calculator & Profile Energy Handlers ---

  const nutritionState = useMemo(
    () => store.nutrition ?? createInitialNutritionState(),
    [store.nutrition]
  )
  const userProfile = useMemo(
    () => store.user_profile ?? createInitialUserProfile(nutritionState.weight_logs),
    [store.user_profile, nutritionState.weight_logs]
  )
  const avatarState = useMemo(() => store.avatar ?? createInitialAvatarState(), [store.avatar])

  const handleUpdateAvatarGoals = useCallback(
    (patch: { weeklyGymGoal?: number; weeklyFoodGoal?: number }) => {
      setStore((prev) => {
        const cur = prev.avatar ?? createInitialAvatarState()
        return {
          ...prev,
          avatar: {
            ...cur,
            ...(patch.weeklyGymGoal !== undefined
              ? { weeklyGymGoal: Math.max(1, Math.min(7, patch.weeklyGymGoal)) }
              : {}),
            ...(patch.weeklyFoodGoal !== undefined
              ? { weeklyFoodGoal: Math.max(1, Math.min(7, patch.weeklyFoodGoal)) }
              : {}),
          },
        }
      })
    },
    []
  )

  const checkInPause = useMemo(
    () => shouldPauseCheckIn(userProfile.nutrition_profile.context_flags, getTodayIso(), lang),
    [userProfile.nutrition_profile.context_flags, lang]
  )

  const handleUpdateBodySettings = useCallback(
    (patch: Partial<MacroProfile>) => {
      setStore((prev) => {
        const curNut = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(curNut.weight_logs)
        const nextMacro: MacroProfile = { ...prev.macro_profile, ...patch }
        const np = curProf.nutrition_profile
        const baseExp = computeAdaptiveExpenditure({
          weightLogs: curNut.weight_logs,
          heightCm: nextMacro.height_cm,
          age: nextMacro.age,
          sex: nextMacro.sex,
          neatFactor: curNut.expenditure.neat_factor,
          trainingFactor: curNut.expenditure.training_factor,
          targetGoal: curNut.expenditure.target_goal,
          targetRatePctPerWeek: curNut.expenditure.target_rate_pct_per_week,
          existingCheckins: curNut.expenditure.weekly_checkins,
          lastCheckinDate: curNut.expenditure.last_checkin_date,
        })

        // Apply optional 10% Plateau Adjustment (5% calorie shift + 5% activity cue)
        let targetKcal = baseExp.target_kcal
        if (nextMacro.plateau_active) {
          const factor = np.goal === 'surplus' ? 1.05 : 0.95
          targetKcal = Math.max(1350, Math.round((baseExp.target_kcal * factor) / 5) * 5)
        }

        const ratiosTouched =
          patch.protein_per_kg !== undefined || patch.fat_per_kg !== undefined
        let proteinG: number
        let fatG: number
        let carbsG: number
        let fatFloorProtected = baseExp.fat_floor_protected
        let nextCoachingMode = np.coaching_mode
        let nextCollab = np.collaborative_macros

        if (ratiosTouched) {
          const w = baseExp.trend_weight_kg
          const minFat = Math.round(w * 0.65)
          proteinG = Math.round(w * nextMacro.protein_per_kg)
          fatG = Math.max(minFat, Math.round(w * nextMacro.fat_per_kg))
          fatFloorProtected = fatG === minFat
          carbsG = Math.max(20, Math.round((targetKcal - proteinG * 4 - fatG * 9) / 4))
          nextCoachingMode = 'collaborative'
          nextCollab = { protein_g: proteinG, fat_g: fatG, carbs_g: carbsG }
        } else {
          const macros = computeProfileMacros(np, targetKcal, baseExp.trend_weight_kg)
          proteinG = macros.protein_g
          fatG = macros.fat_g
          carbsG = macros.carbs_g
          fatFloorProtected = macros.fat_floor_protected
        }

        return {
          ...prev,
          macro_profile: nextMacro,
          nutrition: {
            ...curNut,
            expenditure: {
              ...baseExp,
              target_kcal: targetKcal,
              target_protein_g: proteinG,
              target_fat_g: fatG,
              target_carbs_g: carbsG,
              fat_floor_protected: fatFloorProtected,
            },
          },
          user_profile: {
            ...curProf,
            nutrition_profile: {
              ...np,
              coaching_mode: nextCoachingMode,
              collaborative_macros: nextCollab,
            },
          },
        }
      })
    },
    []
  )

  const handleAddFoodEntries = useCallback(
    (
      entries: FoodLogEntry[],
      newItemsToCache: FoodItem[],
      nlpCacheEntry?: { etag: string; items: ReviewFoodDraft[] }
    ) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const cacheMap = new Map(cur.food_cache.map((f) => [f.id, f]))
        for (const item of newItemsToCache) cacheMap.set(item.id, item)
        const nextLogs = [...entries, ...cur.food_logs]
        const today = getTodayIso()
        const todayKcal = sumDailyNutrients(nextLogs.filter((l) => l.date === today)).kcal
        const updatedWeights = cur.weight_logs.map((w) =>
          w.date === today ? { ...w, logged_kcal: todayKcal } : w
        )
        const nextNlpCache = nlpCacheEntry
          ? {
              ...cur.nlp_cache,
              [nlpCacheEntry.etag]: {
                etag: nlpCacheEntry.etag,
                items: nlpCacheEntry.items,
                cached_at: Date.now(),
              },
            }
          : cur.nlp_cache
        return {
          ...prev,
          nutrition: {
            ...cur,
            food_cache: Array.from(cacheMap.values()),
            food_logs: nextLogs,
            weight_logs: updatedWeights,
            nlp_cache: nextNlpCache,
          },
        }
      })
      playSetComplete()
      const kcalSum = entries.reduce((s, e) => s + e.computed_nutrients.kcal, 0)
      showToast(tr(`Gespeichert · +${kcalSum} kcal`, `Saved · +${kcalSum} kcal`))
    },
    [showToast, tr]
  )

  const handleDeleteFoodEntry = useCallback((entryId: string) => {
    playDeleteOrError()
    setStore((prev) => {
      const cur = prev.nutrition ?? createInitialNutritionState()
      return {
        ...prev,
        nutrition: {
          ...cur,
          food_logs: cur.food_logs.filter((l) => l.id !== entryId),
        },
      }
    })
  }, [])

  const handleLogDailyWeight = useCallback(
    (scaleWeightKg: number) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
        const today = getTodayIso()
        const todayKcal = sumDailyNutrients(cur.food_logs.filter((l) => l.date === today)).kcal
        const existingIdx = cur.weight_logs.findIndex((w) => w.date === today)
        const rawLogs = [...cur.weight_logs]
        if (existingIdx >= 0) {
          rawLogs[existingIdx] = {
            ...rawLogs[existingIdx],
            scale_weight_kg: scaleWeightKg,
            logged_kcal: todayKcal > 0 ? todayKcal : rawLogs[existingIdx].logged_kcal,
            timestamp: Date.now(),
          }
        } else {
          rawLogs.push({
            id: `wl_${today}`,
            date: today,
            scale_weight_kg: scaleWeightKg,
            trend_weight_kg: scaleWeightKg,
            logged_kcal: todayKcal > 0 ? todayKcal : undefined,
            timestamp: Date.now(),
          })
        }
        const smoothed = recomputeWeightTrends(rawLogs)
        const expBase = computeAdaptiveExpenditure({
          weightLogs: smoothed,
          heightCm: prev.macro_profile.height_cm,
          age: prev.macro_profile.age,
          sex: prev.macro_profile.sex,
          neatFactor: cur.expenditure.neat_factor,
          trainingFactor: cur.expenditure.training_factor,
          targetGoal: cur.expenditure.target_goal,
          targetRatePctPerWeek: cur.expenditure.target_rate_pct_per_week,
          existingCheckins: cur.expenditure.weekly_checkins,
          lastCheckinDate: cur.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(
          curProf.nutrition_profile,
          expBase.target_kcal,
          expBase.trend_weight_kg
        )
        return {
          ...prev,
          macro_profile: { ...prev.macro_profile, bodyweight_kg: scaleWeightKg },
          nutrition: {
            ...cur,
            weight_logs: smoothed,
            expenditure: {
              ...expBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: {
            ...curProf,
            nutrition_profile: {
              ...curProf.nutrition_profile,
              weight_history: smoothed.map((w) => ({
                date: w.date,
                weight_kg: w.scale_weight_kg,
                trend_weight: w.trend_weight_kg,
              })),
            },
          },
        }
      })
      showToast(tr(`Waage gespeichert · ${scaleWeightKg} kg`, `Weight logged · ${scaleWeightKg} kg`))
    },
    [showToast, tr]
  )

  const handleRunWeeklyCheckIn = useCallback(() => {
    setStore((prev) => {
      const cur = prev.nutrition ?? createInitialNutritionState()
      const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
      const pause = shouldPauseCheckIn(curProf.nutrition_profile.context_flags, getTodayIso(), lang)
      if (pause.paused) return prev
      const nextState = createWeeklyCheckIn(cur.expenditure, cur.weight_logs, getTodayIso())
      const macros = computeProfileMacros(
        curProf.nutrition_profile,
        nextState.target_kcal,
        nextState.trend_weight_kg
      )
      return {
        ...prev,
        nutrition: {
          ...cur,
          expenditure: {
            ...nextState,
            target_protein_g: macros.protein_g,
            target_fat_g: macros.fat_g,
            target_carbs_g: macros.carbs_g,
            fat_floor_protected: macros.fat_floor_protected,
            protein_protected: macros.protein_protected,
          },
        },
      }
    })
    showToast(tr('Wochen-Check-in aktualisiert', 'Weekly check-in updated'))
  }, [showToast, tr, lang])

  const handleChangeExpenditureGoal = useCallback(
    (goal: ExpenditureGoal, ratePct: number) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
        const nextNp = {
          ...curProf.nutrition_profile,
          goal: expenditureGoalToPersonalGoal(goal),
          weekly_rate_pct: ratePct,
        }
        const expBase = computeAdaptiveExpenditure({
          weightLogs: cur.weight_logs,
          heightCm: prev.macro_profile.height_cm,
          age: prev.macro_profile.age,
          sex: prev.macro_profile.sex,
          neatFactor: cur.expenditure.neat_factor,
          trainingFactor: cur.expenditure.training_factor,
          targetGoal: goal,
          targetRatePctPerWeek: ratePct,
          existingCheckins: cur.expenditure.weekly_checkins,
          lastCheckinDate: cur.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(nextNp, expBase.target_kcal, expBase.trend_weight_kg)
        return {
          ...prev,
          macro_profile: { ...prev.macro_profile, goal },
          nutrition: {
            ...cur,
            expenditure: {
              ...expBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: { ...curProf, nutrition_profile: nextNp },
        }
      })
      showToast(tr('Zielbudget aktualisiert', 'Target budget updated'))
    },
    [showToast, tr]
  )

  const handleUpdatePersonalGoal = useCallback(
    (goal: PersonalNutritionGoal, weeklyRatePct: number) => {
      handleChangeExpenditureGoal(personalGoalToExpenditureGoal(goal), weeklyRatePct)
    },
    [handleChangeExpenditureGoal]
  )

  const handleApplyHealthProfile = useCallback(
    (profile: HealthCustomizationProfile | null) => {
      if (!profile) {
        clearHealthProfile()
        showToast(tr('Healthmaxxing-Profil zurückgesetzt', 'Healthmaxxing profile reset'))
        return
      }

      if (profile.waterTargetMl && profile.waterTargetMl >= 1500) {
        const curWater = readWaterState()
        writeWaterState({ ...curWater, customTargetMl: Math.round(profile.waterTargetMl) })
      }

      writeHealthProfile(profile)

      if (profile.recommendedGoal || profile.kcalDelta !== 0 || profile.proteinPerKg) {
        setStore((prev) => {
          const cur = prev.nutrition ?? createInitialNutritionState()
          const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
          const nextGoal: PersonalNutritionGoal =
            profile.recommendedGoal ?? curProf.nutrition_profile.goal
          const nextRate =
            nextGoal === 'maintenance'
              ? 0
              : nextGoal === 'surplus' && curProf.nutrition_profile.weekly_rate_pct <= 0
                ? 0.25
                : curProf.nutrition_profile.weekly_rate_pct
          const nextExpGoal = personalGoalToExpenditureGoal(nextGoal)
          const dailyRateDelta = Math.round(
            (cur.expenditure.trend_weight_kg * (nextRate / 100) * 7700) / 7
          )
          const nextTargetKcal = Math.max(
            1350,
            Math.round((cur.expenditure.current_tdee_kcal + dailyRateDelta + profile.kcalDelta) / 5) *
              5
          )
          const nextNp = {
            ...curProf.nutrition_profile,
            goal: nextGoal,
            weekly_rate_pct: nextRate,
          }
          const macros = computeProfileMacros(
            nextNp,
            nextTargetKcal,
            cur.expenditure.trend_weight_kg
          )
          return {
            ...prev,
            user_profile: { ...curProf, nutrition_profile: nextNp },
            macro_profile: {
              ...prev.macro_profile,
              goal: nextExpGoal,
              protein_per_kg: profile.proteinPerKg ?? prev.macro_profile.protein_per_kg,
            },
            nutrition: {
              ...cur,
              expenditure: {
                ...cur.expenditure,
                target_goal: nextExpGoal,
                target_rate_pct_per_week: nextRate,
                target_kcal: nextTargetKcal,
                target_protein_g: macros.protein_g,
                target_fat_g: macros.fat_g,
                target_carbs_g: macros.carbs_g,
                fat_floor_protected: macros.fat_floor_protected,
                protein_protected: macros.protein_protected,
              },
            },
          }
        })
      }

      showToast(tr('Gesundheits-Profil angewendet', 'Health profile applied'))
    },
    [showToast, tr]
  )

  const handleUpdateCoachingMode = useCallback(
    (
      mode: CoachingMode,
      macroPref: MacroPreference,
      collab?: { protein_g: number; fat_g: number; carbs_g: number }
    ) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
        const nextNp = {
          ...curProf.nutrition_profile,
          coaching_mode: mode,
          macro_preference: macroPref,
          collaborative_macros: collab ?? curProf.nutrition_profile.collaborative_macros,
        }
        const macros = computeProfileMacros(
          nextNp,
          cur.expenditure.target_kcal,
          cur.expenditure.trend_weight_kg
        )
        return {
          ...prev,
          user_profile: { ...curProf, nutrition_profile: nextNp },
          nutrition: {
            ...cur,
            expenditure: {
              ...cur.expenditure,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
        }
      })
    },
    []
  )

  const handleUpdateBaselineActivity = useCallback(
    (neat: DailyNeatLevel, freqPerWeek: number) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
        const neatF = neatLevelToFactor(neat)
        const trainF = trainingFreqToFactor(freqPerWeek)
        const expBase = computeAdaptiveExpenditure({
          weightLogs: cur.weight_logs,
          heightCm: prev.macro_profile.height_cm,
          age: prev.macro_profile.age,
          sex: prev.macro_profile.sex,
          neatFactor: neatF,
          trainingFactor: trainF,
          targetGoal: cur.expenditure.target_goal,
          targetRatePctPerWeek: cur.expenditure.target_rate_pct_per_week,
          existingCheckins: cur.expenditure.weekly_checkins,
          lastCheckinDate: cur.expenditure.last_checkin_date,
        })
        const nextNp = {
          ...curProf.nutrition_profile,
          baseline_activity: {
            daily_neat_level: neat,
            training_frequency_per_week: freqPerWeek,
          },
        }
        const macros = computeProfileMacros(nextNp, expBase.target_kcal, expBase.trend_weight_kg)
        return {
          ...prev,
          user_profile: { ...curProf, nutrition_profile: nextNp },
          nutrition: {
            ...cur,
            expenditure: {
              ...expBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
        }
      })
      showToast(tr('Alltagsaktivität aktualisiert', 'Daily activity updated'))
    },
    [showToast, tr]
  )

  const handleUpdateContextFlags = useCallback((patch: Partial<NutritionContextFlags>) => {
    setStore((prev) => {
      const cur = prev.nutrition ?? createInitialNutritionState()
      const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
      return {
        ...prev,
        user_profile: {
          ...curProf,
          nutrition_profile: {
            ...curProf.nutrition_profile,
            context_flags: { ...curProf.nutrition_profile.context_flags, ...patch },
          },
        },
      }
    })
  }, [])

  const handleApplyHabitsBackfill = useCallback(
    (days: number, startKg: number, endKg: number, avgKcal: number) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        const curProf = prev.user_profile ?? createInitialUserProfile(cur.weight_logs)
        const backfilled = generateHabitsBackfill(days, startKg, endKg, avgKcal, getTodayIso())
        const expBase = computeAdaptiveExpenditure({
          weightLogs: backfilled,
          heightCm: prev.macro_profile.height_cm,
          age: prev.macro_profile.age,
          sex: prev.macro_profile.sex,
          neatFactor: cur.expenditure.neat_factor,
          trainingFactor: cur.expenditure.training_factor,
          targetGoal: cur.expenditure.target_goal,
          targetRatePctPerWeek: cur.expenditure.target_rate_pct_per_week,
          existingCheckins: cur.expenditure.weekly_checkins,
          lastCheckinDate: cur.expenditure.last_checkin_date,
        })
        const macros = computeProfileMacros(
          curProf.nutrition_profile,
          expBase.target_kcal,
          expBase.trend_weight_kg
        )
        return {
          ...prev,
          nutrition: {
            ...cur,
            weight_logs: backfilled,
            expenditure: {
              ...expBase,
              target_protein_g: macros.protein_g,
              target_fat_g: macros.fat_g,
              target_carbs_g: macros.carbs_g,
              fat_floor_protected: macros.fat_floor_protected,
              protein_protected: macros.protein_protected,
            },
          },
          user_profile: {
            ...curProf,
            nutrition_profile: {
              ...curProf.nutrition_profile,
              weight_history: backfilled.map((w) => ({
                date: w.date,
                weight_kg: w.scale_weight_kg,
                trend_weight: w.trend_weight_kg,
              })),
            },
          },
        }
      })
      showToast(tr(`Backfill (${days} Tage) angewendet`, `Backfill (${days} days) applied`))
    },
    [showToast, tr]
  )

  const handleQueueOffContribution = useCallback(
    (job: OfflineContributionJob) => {
      setStore((prev) => {
        const cur = prev.nutrition ?? createInitialNutritionState()
        return {
          ...prev,
          nutrition: {
            ...cur,
            off_write_queue: [job, ...cur.off_write_queue],
          },
        }
      })
      showToast(tr('In Offline-Queue gespeichert', 'Saved to offline queue'))
    },
    [showToast, tr]
  )

  // --- Rest Timer Controls ---

  const handleAdjustRest = useCallback((deltaSec: number) => {
    playUiTick()
    setRestTimer((prev) => {
      if (!prev) return null
      const nextRem = Math.max(5, prev.remainingSeconds + deltaSec)
      const nextTotal = Math.max(prev.totalSeconds, nextRem)
      return {
        ...prev,
        totalSeconds: nextTotal,
        remainingSeconds: nextRem,
        endAt: Date.now() + nextRem * 1000,
      }
    })
  }, [])

  const handleToggleRestPause = useCallback(() => {
    playUiTick()
    setRestTimer((prev) => {
      if (!prev) return null
      if (prev.paused) {
        return { ...prev, paused: false, endAt: Date.now() + prev.remainingSeconds * 1000 }
      }
      const rem = Math.max(0, Math.ceil((prev.endAt - Date.now()) / 1000))
      return { ...prev, paused: true, remainingSeconds: rem }
    })
  }, [])

  // --- Global In-App "Gym?" Challenge Notification Polling ---
  const [incomingChallenge, setIncomingChallenge] = useState<{
    pact: GymPact
    pairCode: string
    slot: BuddySlot
    isMock: boolean
  } | null>(null)
  const [dismissedChallengeId, setDismissedChallengeId] = useState<string | null>(null)
  const notifiedChallengeIdsRef = useRef<Set<string>>(new Set())

  const trainedTodayGlobal = useMemo(() => {
    const todayKey = getLocalDateKey()
    const checkLog = (w: { started_at: number; finished_at?: number | null; exercises: Array<{ sets: Array<{ set_type: string; completed: boolean }> }> }) => {
      const ts = w.finished_at ?? w.started_at
      if (getLocalDateKey(new Date(ts)) !== todayKey) return false
      return Boolean(w.finished_at) || w.exercises.some((ex) => ex.sets.some((s) => s.set_type === 'working' && s.completed))
    }
    if (store.active_workout && checkLog(store.active_workout)) return true
    return store.workout_history.some(checkLog)
  }, [store.active_workout, store.workout_history])

  useEffect(() => {
    if (!hydrated || !store.onboarding_completed) return
    let active = true

    const pollIncomingChallenge = async () => {
      const cfg = readBuddyConfig()
      const isMock = cfg.mockEnabled
      const hasRemote = !isMock && Boolean(cfg.pairCode && cfg.slot)
      if (!isMock && !hasRemote) {
        if (active) setIncomingChallenge(null)
        return
      }
      const pairCode = isMock ? 'MOCK' : cfg.pairCode!
      const slot: BuddySlot = isMock ? 'a' : cfg.slot!
      const adapter = isMock ? mockAdapter : getBuddySyncAdapter()
      const todayKey = getLocalDateKey()
      try {
        const pact = await adapter.syncGymPactState(pairCode, slot, trainedTodayGlobal, todayKey)
        if (!active) return
        if (pact && pact.status === 'pending' && pact.initiatorSlot !== slot) {
          setIncomingChallenge({ pact, pairCode, slot, isMock })
          if (!notifiedChallengeIdsRef.current.has(pact.id)) {
            notifiedChallengeIdsRef.current.add(pact.id)
            playSetComplete()
          }
        } else {
          setIncomingChallenge(null)
        }
      } catch {
        // ignore transient network errors
      }
    }

    void pollIncomingChallenge()
    const interval = window.setInterval(() => void pollIncomingChallenge(), 25000)
    const onVis = () => {
      if (document.visibilityState === 'visible') void pollIncomingChallenge()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [hydrated, store.onboarding_completed, trainedTodayGlobal])

  const handleAcceptBannerChallenge = async () => {
    if (!incomingChallenge) return
    const { pairCode, slot, isMock } = incomingChallenge
    const adapter = isMock ? mockAdapter : getBuddySyncAdapter()
    const todayKey = getLocalDateKey()
    try {
      const next = await adapter.respondGymRequest(pairCode, slot, true, trainedTodayGlobal, todayKey)
      playSetComplete()
      if (next?.status === 'completed') {
        recordCompletedGymPactDate(next.dateKey)
      }
      setIncomingChallenge(null)
      setActiveTab('avatar')
      showToast(tr('Duo Gym Pact angenommen! ⚡', 'Duo Gym Pact accepted! ⚡'))
    } catch {
      playDeleteOrError()
    }
  }

  // --- Hydration & Onboarding Gate ---

  if (!hydrated) {
    return <div className="min-h-screen bg-[#000000]" />
  }

  if (!store.onboarding_completed) {
    return (
      <LanguageContext.Provider value={langContextValue}>
        <OnboardingSetupView
          onComplete={handleCompleteOnboarding}
          onImportBackup={handleImportBackup}
        />
      </LanguageContext.Provider>
    )
  }

  const showChallengeBanner =
    Boolean(incomingChallenge) &&
    incomingChallenge?.pact.id !== dismissedChallengeId &&
    activeTab !== 'avatar'

  return (
    <LanguageContext.Provider value={langContextValue}>
      {/* Solid top shield covering the iPhone notch / status bar area */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 z-40 bg-[#000000] pointer-events-none notch-shield"
      />
      <div
        className="min-h-screen bg-[#000000] text-[#FFFFFF] flex justify-center"
        style={vp.isKeyboardOpen ? { paddingBottom: vp.keyboardHeight } : undefined}
      >
        <div className="w-full max-w-md min-h-screen bg-[#000000] relative sm:border-x sm:border-white/[0.1]">
          {/* Global Floating In-App "Gym?" Challenge Banner */}
          {showChallengeBanner && incomingChallenge && (
            <div
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.65rem)' }}
              className="fixed inset-x-0 z-50 flex justify-center px-3 pointer-events-none"
            >
              <div className="pointer-events-auto w-full max-w-[410px] rounded-2xl bg-[#111111]/95 backdrop-blur-xl border border-[#FFFFFF] px-3 py-2.5 shadow-2xl flex items-center justify-between gap-2 animate-pop">
                <button
                  type="button"
                  onClick={() => {
                    playNavTick()
                    setActiveTab('avatar')
                  }}
                  className="flex items-center gap-2 min-w-0 text-left flex-1"
                >
                  <span className="w-7 h-7 rounded-full bg-[#FACC15]/15 border border-[#FACC15]/50 flex items-center justify-center shrink-0">
                    <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-current" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-tech text-[11px] font-bold text-[#FFFFFF] truncate">
                      {incomingChallenge.pact.initiatorName}: &quot;Gym?&quot; (+
                      {incomingChallenge.pact.bonusPoints} {tr('Pkt', 'pts')})
                    </div>
                    <div className="font-tech text-[9px] text-[#9E9E9E] truncate">
                      {tr('Tippen für 1v1 Lemurmin', 'Tap to open 1v1 Lemurmin')}
                    </div>
                  </div>
                </button>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleAcceptBannerChallenge()}
                    className="touch-btn h-7 px-2.5 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[10px] font-bold"
                  >
                    {tr('Annehmen', 'Accept')}
                  </button>
                  <button
                    type="button"
                    aria-label={tr('Schließen', 'Close')}
                    onClick={() => {
                      playUiTick()
                      setDismissedChallengeId(incomingChallenge.pact.id)
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#1C1C1C] border border-white/[0.16] text-[#9E9E9E] hover:text-[#FFFFFF] flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Toast Feedback (always safely below the notch) */}
          {toast && (
            <div
              style={{ top: 'calc(env(safe-area-inset-top, 0px) + 0.75rem)' }}
              className="fixed inset-x-0 z-50 flex justify-center px-4 pointer-events-none"
            >
              <div className="px-4 py-2 rounded-full bg-[#1C1C1C]/95 backdrop-blur-md border border-white/[0.18] text-xs font-semibold text-[#FFFFFF] shadow-2xl animate-pop">
                {toast}
              </div>
            </div>
          )}

          {/* TAB 1: WORKOUT */}
          {activeTab === 'workout' && (
            <WorkoutView
              workouts={store.program.workouts}
              exercises={store.exercises}
              activeWorkout={store.active_workout}
              workoutHistory={store.workout_history}
              elapsedSec={elapsedSec}
              onCreateDay={handleCreateDay}
              onRenameDay={handleRenameDay}
              onMoveDay={handleMoveDay}
              onDeleteDay={handleDeleteDay}
              onAddExerciseToDay={handleAddExerciseToDay}
              onCreateExerciseAndAddToDay={handleCreateExerciseAndAddToDay}
              onUpdateDayExercise={handleUpdateDayExercise}
              onMoveDayExercise={handleMoveDayExercise}
              onDeleteDayExercise={handleDeleteDayExercise}
              onStartWorkout={handleStartWorkout}
              onFinishWorkout={handleFinishWorkout}
              onDiscardWorkout={handleDiscardWorkout}
              onUpdateSetField={handleUpdateSetField}
              onStepSetField={handleStepSetField}
              onToggleSetComplete={handleToggleSetComplete}
              onAddSetToExercise={handleAddSetToExercise}
              onRemoveSetFromExercise={handleRemoveSetFromExercise}
              onUpdateExerciseNote={handleUpdateExerciseNote}
              onSwapActiveExercise={handleSwapActiveExercise}
              onCreateAndSwapActiveExercise={handleCreateAndSwapActiveExercise}
              onAddExerciseToActive={(exId, sets, rMin, rMax, rest) =>
                handleAddExerciseToActive(exId, sets, rMin, rMax, rest)
              }
              onCreateAndAddExerciseToActive={(ex, sets, rMin, rMax, rest) =>
                handleAddExerciseToActive(ex.id, sets, rMin, rMax, rest, ex)
              }
              onRemoveExerciseFromActive={handleRemoveExerciseFromActive}
              onOpenAiCoach={() => {
                playUiTick()
                setCoachOpen(true)
              }}
            />
          )}

          {/* TAB 2: FOOD */}
          {activeTab === 'food' && (
            <FoodLogView
              nutrition={nutritionState}
              checkInPauseNote={checkInPause.paused ? checkInPause.reason : null}
              onAddFoodEntries={handleAddFoodEntries}
              onDeleteFoodEntry={handleDeleteFoodEntry}
              onLogDailyWeight={handleLogDailyWeight}
              onRunWeeklyCheckIn={handleRunWeeklyCheckIn}
              onChangeGoal={handleChangeExpenditureGoal}
              onQueueOffContribution={handleQueueOffContribution}
              onOpenHealthCheck={() => setHealthCheckOpen(true)}
              onNotify={showToast}
            />
          )}

          {/* TAB 3: VOLUME */}
          {activeTab === 'volume' && (
            <VolumeOverviewView
              program={store.program}
              exercises={store.exercises}
              activeWorkout={store.active_workout}
              workoutHistory={store.workout_history}
              nowMs={nowTick}
            />
          )}

          {/* TAB 4: AVATAR (100% Read-Only Observer) */}
          {activeTab === 'avatar' && (
            <AvatarView
              avatar={avatarState}
              workoutHistory={store.workout_history}
              activeWorkout={store.active_workout}
              exercises={store.exercises}
              foodLogs={nutritionState.food_logs}
              dailyProteinTargetG={nutritionState.expenditure.target_protein_g}
              dailyKcalTarget={nutritionState.expenditure.target_kcal}
              nutritionGoal={userProfile.nutrition_profile.goal}
              contextFlags={userProfile.nutrition_profile.context_flags}
              displayName={userProfile.display_name}
              onUpdateGoals={handleUpdateAvatarGoals}
              onNotify={showToast}
            />
          )}

          {/* TAB 5: PROFILE */}
          {activeTab === 'personal' && (
            <PersonalTabView
              profile={userProfile}
              nutrition={nutritionState}
              macroProfile={store.macro_profile}
              loggedDaysCount={
                new Set([
                  ...nutritionState.food_logs.map((f) => f.date),
                  ...nutritionState.weight_logs.map((w) => w.date),
                  ...store.workout_history.map((w) =>
                    new Date(w.finished_at ?? w.started_at).toISOString().slice(0, 10)
                  ),
                ]).size
              }
              onLogDailyWeight={handleLogDailyWeight}
              onUpdateNutritionGoal={handleUpdatePersonalGoal}
              onUpdateCoachingMode={handleUpdateCoachingMode}
              onUpdateBaselineActivity={handleUpdateBaselineActivity}
              onUpdateBodySettings={handleUpdateBodySettings}
              onUpdateContextFlags={handleUpdateContextFlags}
              onApplyHabitsBackfill={handleApplyHabitsBackfill}
              onCopyAiSummary={() => {
                const summary = buildAiCoachSummary(store)
                if (navigator.clipboard?.writeText) {
                  navigator.clipboard
                    .writeText(summary)
                    .then(() =>
                      showToast(
                        tr('Für Gemini kopiert — einfach einfügen', 'Copied for Gemini — ready to paste')
                      )
                    )
                    .catch(() => {
                      showToast(tr('Kopieren fehlgeschlagen', 'Copy failed'))
                    })
                } else {
                  const ta = document.createElement('textarea')
                  ta.value = summary
                  ta.style.position = 'fixed'
                  ta.style.opacity = '0'
                  document.body.appendChild(ta)
                  ta.select()
                  document.execCommand('copy')
                  document.body.removeChild(ta)
                  showToast(
                    tr('Für Gemini kopiert — einfach einfügen', 'Copied for Gemini — ready to paste')
                  )
                }
              }}
              onStartAppTour={() => setAppTourOpen(true)}
              onOpenHealthCheck={() => setHealthCheckOpen(true)}
              onExportBackup={() => {
                exportStateJson(store)
                showToast(tr('Backup exportiert', 'Backup exported'))
              }}
              onImportBackup={handleImportBackup}
              onResetTabulaRasa={handleResetTabulaRasa}
            />
          )}

          {/* Interactive App Walkthrough / Explain Tour */}
          {appTourOpen && (
            <AppWalkthroughModal
              onSelectTab={(tab) => setActiveTab(tab)}
              onClose={(finalTab) => {
                setAppTourOpen(false)
                if (finalTab) setActiveTab(finalTab)
              }}
            />
          )}

          {/* AI Training Coach Modal (Built-in Knowledge + Local PDF Upload + 1-Tap Plan Import) */}
          {coachOpen && (
            <AiTrainingCoachModal
              existingDaysCount={store.program.workouts.length}
              userContext={{
                currentDayNames: store.program.workouts.map((w) => w.name),
                nutritionGoal: userProfile.nutrition_profile.goal,
                recentWorkoutsCount: store.workout_history.length,
              }}
              onImportPlan={handleImportCoachPlan}
              onClose={() => setCoachOpen(false)}
            />
          )}

          {/* AI Health Check / Healthmaxxing Modal (for existing users via Food -> Micros or Profile -> Settings) */}
          {healthCheckOpen && (
            <HealthCheckModal
              age={store.macro_profile.age}
              sex={store.macro_profile.sex}
              weightKg={nutritionState.expenditure.trend_weight_kg || store.macro_profile.bodyweight_kg}
              heightCm={store.macro_profile.height_cm}
              goal={userProfile.nutrition_profile.goal}
              onApply={handleApplyHealthProfile}
              onClose={() => setHealthCheckOpen(false)}
            />
          )}

          {/* Floating Rest Timer (hidden while soft keyboard is open) */}
          {!vp.isKeyboardOpen && restTimer && activeTab === 'workout' && store.active_workout && (
            <FloatingRestTimer
              timer={restTimer}
              onAdjust={handleAdjustRest}
              onTogglePause={handleToggleRestPause}
              onSkip={() => setRestTimer(null)}
            />
          )}

          {/* Bottom Navigation: 5 Tabs (hidden while soft keyboard is open) */}
          {!vp.isKeyboardOpen && (
            <nav
              aria-label={tr('Hauptnavigation', 'Main navigation')}
              className="fixed inset-x-0 bottom-0 z-30 flex justify-center bg-[#000000]/94 backdrop-blur-xl border-t border-white/[0.1] pb-safe"
            >
              <div className="w-full max-w-md grid grid-cols-5 px-1.5 pt-1.5">
                {(
                  [
                    { id: 'workout', label: 'Workout', icon: Dumbbell },
                    { id: 'food', label: 'Food', icon: Utensils },
                    { id: 'volume', label: tr('Volumen', 'Volume'), icon: BarChart3 },
                    { id: 'avatar', label: 'Lemurmin', icon: Award },
                    { id: 'personal', label: tr('Profil', 'Profile'), icon: User },
                  ] as const
                ).map(({ id, label, icon: Icon }) => {
                  const active = activeTab === id
                  return (
                    <button
                      key={id}
                      id={`nav-tab-${id}`}
                      type="button"
                      onClick={() => {
                        if (activeTab !== id) playNavTick()
                        setActiveTab(id)
                      }}
                      className={`touch-btn py-1.5 rounded-2xl flex flex-col items-center justify-center gap-0.5 ${
                        active ? 'text-[#FFFFFF]' : 'text-[#707070]'
                      }`}
                    >
                      <span
                        className={`relative w-10 h-7 rounded-full flex items-center justify-center transition-colors ${
                          active ? 'bg-white/[0.14]' : 'bg-transparent'
                        }`}
                      >
                        <Icon className="w-[18px] h-[18px]" />
                        {id === 'avatar' && incomingChallenge && (
                          <span
                            aria-hidden="true"
                            className="absolute top-0.5 right-1.5 w-2 h-2 rounded-full bg-[#D71921] ring-2 ring-[#000000] n-pulse"
                          />
                        )}
                      </span>
                      <span className="text-[10px] font-medium truncate max-w-full">{label}</span>
                    </button>
                  )
                })}
              </div>
            </nav>
          )}
        </div>
      </div>
    </LanguageContext.Provider>
  )
}

export default App
