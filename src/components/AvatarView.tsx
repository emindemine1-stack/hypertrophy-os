import {
  Dumbbell,
  Flame,
  Lock,
  Mic,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import {
  AVATAR_LEVEL_META,
  getAvatarLevelTitle,
  type AvatarPhysiqueLevel,
  type AvatarState,
} from '../types/avatar'
import type { AppLanguage, Exercise, WorkoutLog } from '../types/hypertrophy'
import type {
  BuddyPairConfig,
  BuddySlot,
  FriendsState,
  GymPact,
  LemurminAccessory,
} from '../types/lemurmin'
import type { FoodLogEntry } from '../types/nutrition'
import type { NutritionContextFlags, PersonalNutritionGoal } from '../types/personal'
import {
  computeWeekMetrics,
  getFoodHitCalorieRange,
  getIsoWeekKey,
  getMondayOfWeek,
} from '../utils/avatarEngine'
import {
  buildMockBuddySnapshot,
  getBuddySyncAdapter,
  mockAdapter,
  readBuddyConfig,
  writeBuddyConfig,
} from '../utils/buddySync'
import {
  fetchAllFriendProfiles,
  publishMyFriendProfile,
  readFriendsState,
  writeFriendsState,
} from '../utils/friendsSync'
import {
  getLocalDateKey,
  GYM_PACT_MAX_WEEKLY_BONUS,
  readCompletedGymPactDates,
  recordCompletedGymPactDate,
} from '../utils/gymPactStore'
import {
  computePokeWinnerBonus,
  incrementMyPoke,
  readBuddyPokesReceived,
  readMyPokesSent,
  syncPokeWinnerWeekCache,
} from '../utils/pokeBattleStore'
import {
  getCachedLemurClips,
  playCustomLemurVoice,
  preloadLemurVoices,
  subscribeLemurVoices,
  type LemurMood,
} from '../utils/lemurVoiceStore'
import {
  buildLiveSnapshotFromStores,
  readStoredAccessory,
  translateLemurminStatusTag,
  writeStoredAccessory,
} from '../utils/lemurminLiveEngine'
import {
  playDeleteOrError,
  playSetComplete,
  playTapFriendly,
  playTapIrritated,
  playTapPissed,
  playUiTick,
  playWorkoutFinish,
  useSoundEnabled,
} from '../utils/soundEngine'
import {
  isCrownUnlockedForName,
  LEMURMIN_ACCESSORY_OPTIONS,
} from '../utils/lemurminAccessories'
import { BuddyPairingModal } from './BuddyPairingModal'
import { FriendsSheetModal } from './FriendsSheetModal'
import { LemurminAccessoryIcon } from './LemurminAccessoryOverlay'
import { LemurminScene } from './LemurminScene'
import { LemurVoiceModal } from './LemurVoiceModal'

const TAP_ESCALATION_STAGES: Record<AppLanguage, readonly [string, string][]> = {
  en: [
    ["Yay! Let's grow.", "Let's grow!"],
    ['Yo! Ready to lift?', 'Feeling pumped today?'],
    ['Hehe, that tickles.', 'Hehe, okay, that tickles.'],
    ['Eep! Watch the pixels.', 'Alright, alright, hands off.'],
    ['Haha, okay—go train.', "Tapping me doesn't count as cardio."],
    ["Hey. That's enough.", "Bro, I'm trying to recover here."],
    ['Seriously, leave me alone.', 'Leave me alone, man.'],
    ['Enough, enough, enough!', 'Enough! Enough! Enough!'],
    ['Move your ass to the gym.', 'Close the app and move your ass to the gym.'],
    ['*silent judgment*', "I'm deducting 10 points."],
  ],
  de: [
    ['Yay! Lass uns wachsen.', 'Auf geht’s, wachsen!'],
    ['Yo! Bereit zum Heben?', 'Heute gut im Pump?'],
    ['Hehe, das kitzelt.', 'Hehe, okay, das kitzelt.'],
    ['Uff! Pass auf die Pixel auf.', 'Schon gut, Hände weg.'],
    ['Haha, okay – ab ins Gym.', 'Tippen zählt nicht als Cardio.'],
    ['Hey. Jetzt reicht’s.', 'Bro, ich regeneriere hier gerade.'],
    ['Im Ernst, lass mich in Ruhe.', 'Lass mich in Ruhe, Mann.'],
    ['Genug, genug, genug!', 'Genug! Genug! Genug!'],
    ['Beweg deinen Hintern ins Gym.', 'App schließen und ab ins Gym mit dir.'],
    ['*stiller Blick*', 'Ich ziehe dir 10 Punkte ab.'],
  ],
  ru: [
    ['Ура! Погнали расти.', 'Растём!'],
    ['Йо! Готов тягать?', 'Есть памп сегодня?'],
    ['Хехе, щекотно.', 'Хехе, ладно, щекотно.'],
    ['Ой! Осторожно с пикселями.', 'Всё-всё, руки прочь.'],
    ['Хаха, иди уже качайся.', 'Тапы по мне — не кардио.'],
    ['Эй. Хватит уже.', 'Бро, я вообще-то восстанавливаюсь.'],
    ['Серьёзно, оставь меня в покое.', 'Отстань уже, а.'],
    ['Хватит, хватит, хватит!', 'Хватит! Хватит! Хватит!'],
    ['Тащи себя в зал.', 'Закрой приложение и иди в зал.'],
    ['*молчаливый осуждающий взгляд*', 'Я снимаю 10 очков.'],
  ],
  tr: [
    ['Yaşasın! Büyüyelim.', 'Haydi büyüyelim!'],
    ['Selam! Kaldırmaya hazır mısın?', 'Bugün pump nasıl?'],
    ['Hehe, gıdıklıyor.', 'Hehe, tamam, gıdıklanıyorum.'],
    ['Hop! Piksellere dikkat et.', 'Tamam tamam, ellerini çek.'],
    ['Haha, tamam — antrenmana git.', 'Bana dokunmak kardiyo sayılmaz.'],
    ['Hey. Bu kadar yeter.', 'Kanka, burada toparlanmaya çalışıyorum.'],
    ['Cidden rahat bırak beni.', 'Rahat bırak beni artık.'],
    ['Yeter, yeter, yeter!', 'Yeter! Yeter! Yeter!'],
    ['Kalk doğru salona git.', 'Uygulamayı kapat ve doğru salona git.'],
    ['*sessiz yargılama*', '10 puan düşüyorum.'],
  ],
}

interface LevelSceneFx {
  sun?: { x: string; y: string; size: number }
  rain?: boolean
  goldAura?: boolean
  tailOrigin: string
  tailMask: string
  eyes: { x: string; y: string; w: string }
  vein: { x: string; y: string }
  steam: { leftX: string; rightX: string; y: string }
}

const SCENE_FX: Record<AvatarPhysiqueLevel, LevelSceneFx> = {
  1: {
    rain: true,
    tailOrigin: '55% 76%',
    tailMask: 'radial-gradient(ellipse 10% 18% at 62% 72%, #000 55%, transparent 100%)',
    eyes: { x: '50%', y: '40%', w: '14%' },
    vein: { x: '59%', y: '27%' },
    steam: { leftX: '39%', rightX: '61%', y: '37%' },
  },
  2: {
    sun: { x: '27%', y: '18%', size: 120 },
    tailOrigin: '59% 68%',
    tailMask: 'radial-gradient(ellipse 10% 30% at 64% 46%, #000 55%, transparent 100%)',
    eyes: { x: '49.5%', y: '24.5%', w: '14.5%' },
    vein: { x: '59.5%', y: '13%' },
    steam: { leftX: '38%', rightX: '61%', y: '23%' },
  },
  3: {
    sun: { x: '82%', y: '22%', size: 165 },
    tailOrigin: '59% 68%',
    tailMask: 'radial-gradient(ellipse 10% 30% at 64% 46%, #000 55%, transparent 100%)',
    eyes: { x: '50%', y: '24.5%', w: '14.5%' },
    vein: { x: '59.5%', y: '13%' },
    steam: { leftX: '38%', rightX: '61.5%', y: '23%' },
  },
  4: {
    sun: { x: '64%', y: '8%', size: 165 },
    tailOrigin: '59% 68%',
    tailMask: 'radial-gradient(ellipse 10% 30% at 64% 46%, #000 55%, transparent 100%)',
    eyes: { x: '49.5%', y: '24.5%', w: '15%' },
    vein: { x: '59.5%', y: '13%' },
    steam: { leftX: '38%', rightX: '61.5%', y: '23%' },
  },
  5: {
    sun: { x: '29%', y: '20%', size: 155 },
    tailOrigin: '59% 66%',
    tailMask: 'radial-gradient(ellipse 10% 28% at 64% 46%, #000 55%, transparent 100%)',
    eyes: { x: '49.5%', y: '25%', w: '15%' },
    vein: { x: '59.5%', y: '14%' },
    steam: { leftX: '38%', rightX: '61.5%', y: '24%' },
  },
  6: {
    sun: { x: '31%', y: '24%', size: 155 },
    tailOrigin: '64% 58%',
    tailMask: 'radial-gradient(ellipse 10% 26% at 68% 38%, #000 55%, transparent 100%)',
    eyes: { x: '49.5%', y: '24%', w: '15%' },
    vein: { x: '59.5%', y: '13%' },
    steam: { leftX: '38%', rightX: '61.5%', y: '23%' },
  },
  7: {
    goldAura: true,
    tailOrigin: '62% 62%',
    tailMask: 'radial-gradient(ellipse 11% 28% at 68% 42%, #000 55%, transparent 100%)',
    eyes: { x: '50%', y: '24%', w: '15.5%' },
    vein: { x: '60%', y: '12%' },
    steam: { leftX: '38%', rightX: '62%', y: '22%' },
  },
}

const AMBIENT_MOTES = [
  { left: '16%', top: '62%', delay: '0s', duration: '7.5s', size: 3 },
  { left: '34%', top: '42%', delay: '1.8s', duration: '9.3s', size: 2 },
  { left: '72%', top: '58%', delay: '0.9s', duration: '11.1s', size: 3 },
  { left: '84%', top: '44%', delay: '3.2s', duration: '8.7s', size: 2 },
  { left: '48%', top: '26%', delay: '4.6s', duration: '10.4s', size: 2 },
] as const

const RAIN_DROPS = [
  { left: '43%', delay: '0s', duration: '1.55s' },
  { left: '47%', delay: '0.45s', duration: '1.75s' },
  { left: '50%', delay: '0.9s', duration: '1.5s' },
  { left: '53%', delay: '0.25s', duration: '1.8s' },
  { left: '57%', delay: '1.15s', duration: '1.65s' },
] as const

interface AvatarViewProps {
  avatar: AvatarState
  workoutHistory: WorkoutLog[]
  activeWorkout?: WorkoutLog | null
  exercises: Exercise[]
  foodLogs: FoodLogEntry[]
  dailyProteinTargetG: number
  dailyKcalTarget: number
  nutritionGoal: PersonalNutritionGoal
  contextFlags?: NutritionContextFlags | null
  displayName?: string
  onUpdateGoals: (patch: { weeklyGymGoal?: number; weeklyFoodGoal?: number }) => void
  onNotify: (msg: string) => void
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function AvatarView({
  avatar,
  workoutHistory,
  activeWorkout,
  exercises,
  foodLogs,
  dailyProteinTargetG,
  dailyKcalTarget,
  nutritionGoal,
  contextFlags,
  displayName,
  onUpdateGoals,
  onNotify,
}: AvatarViewProps) {
  const { lang, tr } = useLanguage()
  const [soundEnabled, setSoundEnabledState] = useSoundEnabled()
  const [voiceModalOpen, setVoiceModalOpen] = useState(false)
  const [friendsSheetOpen, setFriendsSheetOpen] = useState(false)
  const [buddyModalOpen, setBuddyModalOpen] = useState(false)
  const [editingGoals, setEditingGoals] = useState(false)
  const [accessory, setAccessory] = useState<LemurminAccessory>(() => readStoredAccessory())
  const [styleTrayOpen, setStyleTrayOpen] = useState(false)
  const [buddyConfig, setBuddyConfig] = useState<BuddyPairConfig>(() => readBuddyConfig())
  const [friendsState, setFriendsState] = useState<FriendsState>(() => readFriendsState())

  const selectStageFriend = (friendCode: string | null) => {
    setFriendsState((prev) => {
      const next: FriendsState = { ...prev, selectedStageFriendCode: friendCode }
      writeFriendsState(next)
      return next
    })
    if (friendCode) {
      setBuddyConfig((prev) => {
        const next = { ...prev, showBuddyInScene: true }
        writeBuddyConfig(next)
        return next
      })
    }
    setInspectedTarget(null)
  }
  const [completedPactDates, setCompletedPactDates] = useState<string[]>(() =>
    readCompletedGymPactDates()
  )
  const [gymPact, setGymPact] = useState<GymPact | null>(null)
  const [pactBusy, setPactBusy] = useState(false)
  const [mockPactTick, setMockPactTick] = useState(0)
  const [pokeTick, setPokeTick] = useState(0)
  const [buddyAnnoyanceLevel, setBuddyAnnoyanceLevel] = useState(0)
  const [buddyPokeAnim, setBuddyPokeAnim] = useState<'lemur-idle' | 'lemur-boop' | 'lemur-shake-mild' | 'lemur-shake-hard'>('lemur-idle')
  const [buddyPokePop, setBuddyPokePop] = useState<{ id: number; text: string } | null>(null)
  const [inspectedTarget, setInspectedTarget] = useState<'user' | 'buddy' | null>(null)
  const [customVoiceCount, setCustomVoiceCount] = useState(() => getCachedLemurClips().length)
  const [sharing, setSharing] = useState(false)
  const [nowMs] = useState(() => Date.now())
  const [isBooping, setIsBooping] = useState(false)
  const [tapCount, setTapCount] = useState(0)
  const [reactionText, setReactionText] = useState<string | null>(null)
  const [heartBursts, setHeartBursts] = useState<
    { id: number; left: string; top: string; symbol: string; color: string; delay: string }[]
  >([])
  const boopTimerRef = useRef<number | null>(null)
  const bubbleTimerRef = useRef<number | null>(null)
  const heartTimerRef = useRef<number | null>(null)
  const inactivityTimerRef = useRef<number | null>(null)
  const mockAcceptTimerRef = useRef<number | null>(null)
  const buddyPokeAnimTimerRef = useRef<number | null>(null)
  const buddyPokePopTimerRef = useRef<number | null>(null)
  const buddyPokeStreakRef = useRef(0)
  const burstSeqRef = useRef(0)
  const prevLevelRef = useRef<AvatarPhysiqueLevel>(avatar.physiqueLevel)

  useEffect(() => {
    void preloadLemurVoices().then((loaded) => setCustomVoiceCount(loaded.length))
    return subscribeLemurVoices(() => {
      setCustomVoiceCount(getCachedLemurClips().length)
    })
  }, [])

  useEffect(() => {
    if (avatar.physiqueLevel > prevLevelRef.current) {
      playWorkoutFinish()
    }
    prevLevelRef.current = avatar.physiqueLevel
  }, [avatar.physiqueLevel])

  useEffect(() => {
    return () => {
      if (boopTimerRef.current) window.clearTimeout(boopTimerRef.current)
      if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current)
      if (heartTimerRef.current) window.clearTimeout(heartTimerRef.current)
      if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current)
      if (mockAcceptTimerRef.current) window.clearTimeout(mockAcceptTimerRef.current)
      if (buddyPokeAnimTimerRef.current) window.clearTimeout(buddyPokeAnimTimerRef.current)
      if (buddyPokePopTimerRef.current) window.clearTimeout(buddyPokePopTimerRef.current)
    }
  }, [])

  const handleBoopLemur = () => {
    const currentStage = tapCount
    const mood: LemurMood =
      currentStage >= 7 ? 'pissed' : currentStage >= 4 ? 'irritated' : 'friendly'
    if (!playCustomLemurVoice(mood)) {
      if (mood === 'pissed') {
        playTapPissed()
      } else if (mood === 'irritated') {
        playTapIrritated()
      } else {
        playTapFriendly()
      }
    }

    // Pick a random quote from the current escalation stage (0..9)
    const langStages = TAP_ESCALATION_STAGES[lang] ?? TAP_ESCALATION_STAGES.en
    const stageOptions = langStages[currentStage] ?? langStages[0]
    const quote = stageOptions[Math.floor(Math.random() * stageOptions.length)]
    setReactionText(quote)

    // Increment tapCount (0..9), looping between the final two annoyed stages (8 <-> 9) once capped
    const nextTapCount = currentStage < 9 ? currentStage + 1 : 8
    setTapCount(nextTapCount)

    // 5-second inactivity timer: resets tapCount back to 0 when user stops tapping
    if (inactivityTimerRef.current) window.clearTimeout(inactivityTimerRef.current)
    inactivityTimerRef.current = window.setTimeout(() => {
      setTapCount(0)
    }, 5000)

    // Re-trigger tap motion (bounce when friendly, micro-shake when irritated, heavy shake when pissed)
    setIsBooping(false)
    window.requestAnimationFrame(() => setIsBooping(true))
    if (boopTimerRef.current) window.clearTimeout(boopTimerRef.current)
    boopTimerRef.current = window.setTimeout(
      () => setIsBooping(false),
      currentStage >= 4 ? 440 : 580
    )

    if (bubbleTimerRef.current) window.clearTimeout(bubbleTimerRef.current)
    bubbleTimerRef.current = window.setTimeout(() => setReactionText(null), 2600)

    // Spawn cute floating hearts/sparkles only during Friendly stages (tapCount 0..3)
    if (currentStage <= 3) {
      const seq = ++burstSeqRef.current
      setHeartBursts([
        { id: seq * 10 + 1, left: '41%', top: '26%', symbol: '♥', color: '#D71921', delay: '0ms' },
        { id: seq * 10 + 2, left: '53%', top: '18%', symbol: '✦', color: '#FFE380', delay: '90ms' },
        { id: seq * 10 + 3, left: '61%', top: '28%', symbol: '♥', color: '#FFFFFF', delay: '160ms' },
      ])
      if (heartTimerRef.current) window.clearTimeout(heartTimerRef.current)
      heartTimerRef.current = window.setTimeout(() => setHeartBursts([]), 1150)
    } else {
      setHeartBursts([])
    }
  }

  const todayDateKey = getLocalDateKey(new Date(nowMs))
  const currentWeekKey = getIsoWeekKey(new Date(nowMs))

  // Determine active 1v1 buddy target key & snapshot first so Poke Battle +5pt bonus feeds into Weekly Score
  const useRemotePact =
    !buddyConfig.mockEnabled &&
    !friendsState.selectedStageFriendCode &&
    Boolean(buddyConfig.pairCode && buddyConfig.slot)
  const activePactPairCode = useRemotePact
    ? buddyConfig.pairCode!
    : friendsState.selectedStageFriendCode || 'MOCK'
  const myPactSlot: BuddySlot = useRemotePact && buddyConfig.slot ? buddyConfig.slot : 'a'

  const rawBuddySnapshot = useMemo(() => {
    void mockPactTick
    if (friendsState.selectedStageFriendCode) {
      const match = friendsState.friends.find(
        (f) => f.friendCode === friendsState.selectedStageFriendCode
      )
      if (match?.snapshot) return match.snapshot
    }
    if (buddyConfig.mockEnabled) {
      return buildMockBuddySnapshot(buddyConfig.mockPreset, nowMs, accessory)
    }
    if (buddyConfig.pairCode && buddyConfig.slot) {
      return buddyConfig.cachedBuddySnapshot
    }
    return null
  }, [
    friendsState.selectedStageFriendCode,
    friendsState.friends,
    buddyConfig,
    nowMs,
    accessory,
    mockPactTick,
  ])

  const myPokesSent = useMemo(() => {
    void pokeTick
    return readMyPokesSent(activePactPairCode, todayDateKey, currentWeekKey)
  }, [activePactPairCode, todayDateKey, currentWeekKey, pokeTick])

  const buddyPokesReceived = useMemo(
    () => readBuddyPokesReceived(rawBuddySnapshot, todayDateKey, currentWeekKey),
    [rawBuddySnapshot, todayDateKey, currentWeekKey]
  )

  // Check whether user met their weeklyGymGoal (required to claim +5 Poke Winner pts)
  const myGymGoalMet = useMemo(() => {
    const monday = getMondayOfWeek(new Date(nowMs))
    const mondayMs = monday.getTime()
    const nextMonday = new Date(monday)
    nextMonday.setDate(monday.getDate() + 7)
    const nextMondayMs = nextMonday.getTime()
    const completed = workoutHistory.filter((w) => {
      const ts = w.finished_at ?? w.started_at
      if (ts < mondayMs || ts >= nextMondayMs) return false
      return Boolean(w.finished_at) || w.exercises.some((ex) => ex.sets.some((s) => s.completed))
    }).length
    return completed >= Math.max(1, Math.min(7, avatar.weeklyGymGoal))
  }, [avatar.weeklyGymGoal, nowMs, workoutHistory])

  const buddyGymGoalMet = Boolean(rawBuddySnapshot?.gymGoalMet)

  const pokeWinnerResult = useMemo(() => {
    if (!rawBuddySnapshot) return null
    return computePokeWinnerBonus({
      myWeekPokes: myPokesSent.weekCount,
      buddyWeekPokes: buddyPokesReceived.weekCount,
      myGymGoalMet,
      buddyGymGoalMet,
    })
  }, [
    rawBuddySnapshot,
    myPokesSent.weekCount,
    buddyPokesReceived.weekCount,
    myGymGoalMet,
    buddyGymGoalMet,
  ])

  const livePokeBonusPts = pokeWinnerResult ? pokeWinnerResult.bonusPts : undefined

  useEffect(() => {
    if (!rawBuddySnapshot) return
    syncPokeWinnerWeekCache(currentWeekKey, (livePokeBonusPts ?? 0) > 0)
  }, [currentWeekKey, livePokeBonusPts, rawBuddySnapshot])

  const metrics = useMemo(() => {
    const now = new Date(nowMs)
    return computeWeekMetrics({
      weekMonday: getMondayOfWeek(now),
      avatar,
      workoutHistory,
      foodLogs,
      dailyProteinTargetG,
      dailyKcalTarget,
      nutritionGoal,
      contextFlags,
      completedGymPactDates: completedPactDates,
      pokeBonusPts: livePokeBonusPts,
      now,
    })
  }, [
    avatar,
    workoutHistory,
    foodLogs,
    dailyProteinTargetG,
    dailyKcalTarget,
    nutritionGoal,
    contextFlags,
    completedPactDates,
    livePokeBonusPts,
    nowMs,
  ])

  const meta = AVATAR_LEVEL_META[avatar.physiqueLevel]
  const levelTitle = getAvatarLevelTitle(avatar.physiqueLevel, lang)
  const filledSegments = Math.min(20, Math.floor(metrics.totalScore / 5))
  const calRange = getFoodHitCalorieRange(nutritionGoal)

  const effectiveDisplayName = buddyConfig.customDisplayName.trim() || displayName?.trim() || tr('Du', 'You')
  const crownUnlocked =
    isCrownUnlockedForName(effectiveDisplayName) || isCrownUnlockedForName(displayName)
  const effectiveAccessory: LemurminAccessory =
    accessory === 'crown' && !crownUnlocked ? 'none' : accessory

  const userSnapshot = useMemo(() => {
    const base = buildLiveSnapshotFromStores({
      displayName: effectiveDisplayName,
      level: avatar.physiqueLevel,
      weeklyScore: metrics.totalScore,
      streak: avatar.streakWeeks,
      accessory: effectiveAccessory,
      fallbackStatusTag: levelTitle,
      workoutHistory,
      activeWorkout,
      exercises,
      foodLogs,
      dailyProteinTargetG,
      dailyKcalTarget,
      nutritionGoal,
      now: new Date(nowMs),
    })
    return {
      ...base,
      pokesSent: myPokesSent,
      gymGoalMet: myGymGoalMet,
    }
  }, [
    effectiveDisplayName,
    avatar.physiqueLevel,
    avatar.streakWeeks,
    effectiveAccessory,
    metrics.totalScore,
    levelTitle,
    workoutHistory,
    activeWorkout,
    exercises,
    foodLogs,
    dailyProteinTargetG,
    dailyKcalTarget,
    nutritionGoal,
    nowMs,
    myPokesSent,
    myGymGoalMet,
  ])

  const handleSelectAccessory = (next: LemurminAccessory) => {
    if (next === 'crown' && !crownUnlocked) {
      playDeleteOrError()
      onNotify(tr('Exklusiv für Jamiro (User #1) 👑', 'Exclusive to Jamiro (User #1) 👑'))
      return
    }
    playUiTick()
    setAccessory(next)
    writeStoredAccessory(next)
  }

  const handlePokeBuddy = () => {
    if (!rawBuddySnapshot) return
    const updated = incrementMyPoke(activePactPairCode, todayDateKey, currentWeekKey)
    setPokeTick((n) => n + 1)
    buddyPokeStreakRef.current = Math.min(9, buddyPokeStreakRef.current + 1)
    const streak = buddyPokeStreakRef.current
    setBuddyAnnoyanceLevel(streak)

    const buddyQuotes =
      lang === 'de'
        ? [
            `+1 (${updated.todayCount}×)`,
            'Hehe, hör auf!',
            'Hey, Finger weg!',
            'Ey, es reicht!',
            'Lass mich in Ruhe!',
            'Alter, hör auf!!',
            'GENUG!! 💢',
            'GEH TRAINIEREN! 💢',
            '*starrt böse* 💢',
          ]
        : lang === 'ru'
          ? [
              `+1 (${updated.todayCount}×)`,
              'Хехе, хватит!',
              'Эй, руки прочь!',
              'Слышь, хватит!',
              'Оставь меня в покое!',
              'Бро, прекрати!!',
              'ХВАТИТ!! 💢',
              'ИДИ КАЧАЙСЯ! 💢',
              '*злобно смотрит* 💢',
            ]
          : lang === 'tr'
            ? [
                `+1 (${updated.todayCount}×)`,
                'Hehe, dur!',
                'Hey, ellerini çek!',
                'Yeter artık!',
                'Beni rahat bırak!',
                'Kanka, kes şunu!!',
                'YETER!! 💢',
                'SALONA GİT! 💢',
                '*ters bakış* 💢',
              ]
            : [
                `+1 (${updated.todayCount}×)`,
                'Hehe, stop!',
                'Hey, hands off!',
                'Yo, enough!',
                'Leave me alone!',
                'Bro, stop!!',
                'ENOUGH!! 💢',
                'GO LIFT!! 💢',
                '*angry glare* 💢',
              ]

    if (streak >= 6) {
      playTapPissed()
      setBuddyPokeAnim('lemur-shake-hard')
    } else if (streak >= 3) {
      playTapIrritated()
      setBuddyPokeAnim('lemur-shake-mild')
    } else {
      playTapFriendly()
      setBuddyPokeAnim('lemur-boop')
    }

    const popLabel = buddyQuotes[Math.min(buddyQuotes.length - 1, streak - 1)]
    setBuddyPokePop({ id: Date.now() + streak, text: popLabel })

    if (buddyPokeAnimTimerRef.current) window.clearTimeout(buddyPokeAnimTimerRef.current)
    buddyPokeAnimTimerRef.current = window.setTimeout(() => {
      setBuddyPokeAnim('lemur-idle')
    }, 380)

    if (buddyPokePopTimerRef.current) window.clearTimeout(buddyPokePopTimerRef.current)
    buddyPokePopTimerRef.current = window.setTimeout(() => {
      setBuddyPokePop(null)
      setBuddyAnnoyanceLevel(0)
      buddyPokeStreakRef.current = 0
    }, 5000)
  }

  const buddySnapshot = buddyConfig.showBuddyInScene ? rawBuddySnapshot : null
  const buddyActive =
    friendsState.friends.length > 0 ||
    rawBuddySnapshot !== null ||
    Boolean(buddyConfig.pairCode && buddyConfig.slot)

  const applyPactUpdate = (nextPact: GymPact | null) => {
    setGymPact(nextPact)
    if (nextPact?.status === 'completed') {
      setCompletedPactDates((prev) => {
        if (prev.includes(nextPact.dateKey)) return prev
        playWorkoutFinish()
        onNotify(
          tr(
            `Duo Gym erledigt! +${nextPact.bonusPoints} Pkt Wochen-Bonus`,
            `Duo Gym Done! +${nextPact.bonusPoints} pts weekly bonus`
          )
        )
        return recordCompletedGymPactDate(nextPact.dateKey)
      })
    }
  }

  const hasBuddyInScene = buddySnapshot !== null

  // Auto-sync Gym Pact state on mount, workout changes, and Mock Buddy test actions
  useEffect(() => {
    if (!hasBuddyInScene) return
    let active = true
    const adapter = useRemotePact ? getBuddySyncAdapter() : mockAdapter
    void adapter
      .syncGymPactState(activePactPairCode, myPactSlot, userSnapshot.trainedToday, todayDateKey)
      .then((pact) => {
        if (!active) return
        applyPactUpdate(pact)
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    hasBuddyInScene,
    useRemotePact,
    activePactPairCode,
    myPactSlot,
    userSnapshot.trainedToday,
    todayDateKey,
    mockPactTick,
  ])

  const handleSendGymRequest = async () => {
    if (pactBusy || !buddySnapshot) return
    playUiTick()
    setPactBusy(true)
    try {
      const adapter = useRemotePact ? getBuddySyncAdapter() : mockAdapter
      const pact = await adapter.sendGymRequest(
        activePactPairCode,
        myPactSlot,
        userSnapshot.displayName,
        userSnapshot.trainedToday,
        todayDateKey
      )
      applyPactUpdate(pact)
      onNotify(
        tr(`„Gym?“ an ${buddySnapshot.displayName} gesendet`, `"Gym?" sent to ${buddySnapshot.displayName}`)
      )

      // In Mock Buddy mode, auto-accept after ~2.5s so the user sees the live transition smoothly
      if (buddyConfig.mockEnabled) {
        if (mockAcceptTimerRef.current) window.clearTimeout(mockAcceptTimerRef.current)
        mockAcceptTimerRef.current = window.setTimeout(() => {
          void mockAdapter
            .respondGymRequest(
              activePactPairCode,
              'b',
              true,
              buddySnapshot.trainedToday,
              todayDateKey
            )
            .then((acceptedPact) => {
              if (!acceptedPact) return
              playSetComplete()
              applyPactUpdate(acceptedPact)
            })
        }, 2500)
      }
    } catch {
      playDeleteOrError()
      onNotify(tr('Konnte „Gym?“ nicht senden.', 'Could not send "Gym?" request.'))
    } finally {
      setPactBusy(false)
    }
  }

  const handleRespondGymRequest = async (accept: boolean) => {
    if (pactBusy) return
    setPactBusy(true)
    try {
      const adapter = useRemotePact ? getBuddySyncAdapter() : mockAdapter
      const next = await adapter.respondGymRequest(
        activePactPairCode,
        myPactSlot,
        accept,
        userSnapshot.trainedToday,
        todayDateKey
      )
      if (accept) {
        playSetComplete()
        onNotify(tr('Duo Gym Pact angenommen!', 'Duo Gym Pact accepted!'))
      } else {
        playUiTick()
        onNotify(tr('Anfrage abgelehnt', 'Request declined'))
      }
      applyPactUpdate(next)
    } catch {
      playDeleteOrError()
    } finally {
      setPactBusy(false)
    }
  }

  const handleCancelGymRequest = async () => {
    if (pactBusy) return
    if (mockAcceptTimerRef.current) {
      window.clearTimeout(mockAcceptTimerRef.current)
      mockAcceptTimerRef.current = null
    }
    playUiTick()
    setPactBusy(true)
    try {
      const adapter = useRemotePact ? getBuddySyncAdapter() : mockAdapter
      await adapter.cancelGymRequest(activePactPairCode)
      setGymPact(null)
    } finally {
      setPactBusy(false)
    }
  }

  const handleSetShowBuddy = (show: boolean) => {
    playUiTick()
    if (!show && inspectedTarget === 'buddy') setInspectedTarget(null)
    setBuddyConfig((prev) => {
      const next = { ...prev, showBuddyInScene: show }
      writeBuddyConfig(next)
      return next
    })
  }

  // Auto-publish own permanent friend profile (debounced 1s) so all friends see live status
  useEffect(() => {
    const myCode = friendsState.myFriendCode
    const timer = window.setTimeout(() => {
      void publishMyFriendProfile(myCode, userSnapshot)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [friendsState.myFriendCode, userSnapshot])

  // Refresh all added friends in one batch request on mount
  useEffect(() => {
    const codes = friendsState.friends.map((f) => f.friendCode)
    if (codes.length === 0) return
    let active = true
    void fetchAllFriendProfiles(codes)
      .then((fetched) => {
        if (!active || Object.keys(fetched).length === 0) return
        setFriendsState((prev) => {
          const next: FriendsState = {
            ...prev,
            friends: prev.friends.map((entry) => ({
              ...entry,
              snapshot: fetched[entry.friendCode] ?? entry.snapshot,
            })),
          }
          writeFriendsState(next)
          return next
        })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [friendsState.friends.length])

  // Fetch buddy snapshot on Lemurmin tab mount / focus
  useEffect(() => {
    if (!buddyConfig.pairCode || !buddyConfig.slot || buddyConfig.mockEnabled) return
    let active = true
    const adapter = getBuddySyncAdapter()
    void adapter
      .fetchBuddySnapshot(buddyConfig.pairCode, buddyConfig.slot)
      .then((snap) => {
        if (!active || !snap) return
        setBuddyConfig((prev) => {
          const next = { ...prev, cachedBuddySnapshot: snap }
          writeBuddyConfig(next)
          return next
        })
      })
      .catch(() => undefined)
    return () => {
      active = false
    }
  }, [buddyConfig.pairCode, buddyConfig.slot, buddyConfig.mockEnabled])

  // Debounced auto-push of user's live snapshot when paired
  useEffect(() => {
    if (!buddyConfig.pairCode || !buddyConfig.slot || buddyConfig.mockEnabled) return
    const pairCode = buddyConfig.pairCode
    const slot = buddyConfig.slot
    const timer = window.setTimeout(() => {
      const adapter = getBuddySyncAdapter()
      void adapter.pushSnapshot(pairCode, slot, userSnapshot).catch(() => undefined)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [buddyConfig.pairCode, buddyConfig.slot, buddyConfig.mockEnabled, userSnapshot])

  const projectionText = useMemo(() => {
    const nextTitle = getAvatarLevelTitle(metrics.projectedLevel, lang)
    if (metrics.projectedOutcome === 'level_up') {
      if (avatar.physiqueLevel === 7) {
        return tr('Max-Level gehalten · Streak +1', 'Max level held · Streak +1')
      }
      return tr(
        `Wochenende: Aufstieg → LVL ${metrics.projectedLevel} (${nextTitle})`,
        `Week-end: Level up → LVL ${metrics.projectedLevel} (${nextTitle})`
      )
    }
    if (metrics.projectedOutcome === 'protected') {
      return tr(
        'Recovery Mode aktiv · Level & Streak geschützt',
        'Recovery mode active · Level & streak protected'
      )
    }
    if (metrics.projectedOutcome === 'hold') {
      return tr(
        `Wochenende: LVL ${avatar.physiqueLevel} halten · noch ${80 - metrics.totalScore} Pkt bis Aufstieg`,
        `Week-end: Hold LVL ${avatar.physiqueLevel} · ${80 - metrics.totalScore} pts to level up`
      )
    }
    return tr(
      `Noch ${50 - metrics.totalScore} Pkt bis Hold (50) · ${80 - metrics.totalScore} Pkt bis Aufstieg`,
      `${50 - metrics.totalScore} pts to hold (50) · ${80 - metrics.totalScore} pts to level up`
    )
  }, [avatar.physiqueLevel, lang, metrics, tr])

  const historySlots = useMemo(() => {
    const historyByWeek = new Map(avatar.history.map((h) => [h.week, h]))
    const currentMonday = getMondayOfWeek(new Date(nowMs))
    // 4 preceding ISO weeks in chronological order (e.g. W47, W48, W49, W50)
    return [4, 3, 2, 1].map((weeksAgo) => {
      const monday = new Date(currentMonday)
      monday.setDate(currentMonday.getDate() - weeksAgo * 7)
      const weekKey = getIsoWeekKey(monday)
      const shortLabel = weekKey.split('-')[1] ?? weekKey
      return {
        weekKey,
        shortLabel,
        entry: historyByWeek.get(weekKey) ?? null,
      }
    })
  }, [avatar.history, nowMs])

  const handleShareCard = async () => {
    if (sharing) return
    setSharing(true)
    try {
      const W = 1080
      const H = 1350
      const canvas = document.createElement('canvas')
      canvas.width = W
      canvas.height = H
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Canvas unavailable')

      // Pure matte black background
      ctx.fillStyle = '#000000'
      ctx.fillRect(0, 0, W, H)

      // Subtle Nothing-OS dot-matrix pattern
      ctx.fillStyle = 'rgba(255, 255, 255, 0.06)'
      for (let x = 28; x < W; x += 28) {
        for (let y = 28; y < H; y += 28) {
          ctx.beginPath()
          ctx.arc(x, y, 1.5, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      // Outer card border
      drawRoundedRect(ctx, 48, 48, W - 96, H - 96, 44)
      ctx.fillStyle = '#0E0E0E'
      ctx.fill()
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)'
      ctx.lineWidth = 2
      ctx.stroke()

      // Header row: Brand + Week
      ctx.fillStyle = '#D71921'
      ctx.beginPath()
      ctx.arc(104, 114, 9, 0, Math.PI * 2)
      ctx.fill()

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 26px "Space Mono", monospace'
      ctx.fillText('LEMURMIN · HYPERTROPHY', 128, 123)

      ctx.fillStyle = '#8E8E8E'
      ctx.font = '400 24px "Space Mono", monospace'
      ctx.textAlign = 'right'
      ctx.fillText(metrics.weekKey, W - 96, 123)
      ctx.textAlign = 'left'

      // Lemur artwork stage
      const imgX = 96
      const imgY = 166
      const imgW = W - 192
      const imgH = 660
      ctx.save()
      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32)
      ctx.clip()
      ctx.fillStyle = '#080808'
      ctx.fillRect(imgX, imgY, imgW, imgH)

      try {
        const img = await loadImage(meta.imagePath)
        const scale = Math.max(imgW / img.width, imgH / img.height)
        const drawW = img.width * scale
        const drawH = img.height * scale
        const dx = imgX + (imgW - drawW) / 2
        const dy = imgY + (imgH - drawH) / 2
        ctx.drawImage(img, dx, dy, drawW, drawH)
      } catch {
        // Fallback if image fails
      }

      // Bottom dark fade over image for crisp typography
      const grad = ctx.createLinearGradient(0, imgY + imgH - 220, 0, imgY + imgH)
      grad.addColorStop(0, 'rgba(0,0,0,0)')
      grad.addColorStop(1, 'rgba(0,0,0,0.92)')
      ctx.fillStyle = grad
      ctx.fillRect(imgX, imgY + imgH - 220, imgW, 220)
      ctx.restore()

      // Border around stage
      drawRoundedRect(ctx, imgX, imgY, imgW, imgH, 32)
      ctx.strokeStyle = 'rgba(255,255,255,0.14)'
      ctx.lineWidth = 2
      ctx.stroke()

      // Level Badge + Title over bottom of stage
      drawRoundedRect(ctx, imgX + 28, imgY + imgH - 134, 140, 44, 22)
      ctx.fillStyle = '#FFFFFF'
      ctx.fill()
      ctx.fillStyle = '#000000'
      ctx.font = '700 22px "Space Mono", monospace'
      ctx.fillText(`LVL ${avatar.physiqueLevel}`, imgX + 58, imgY + imgH - 104)

      // Streak pill on top-right of stage
      const streakLabel = `${avatar.streakWeeks}W ${tr('STREAK', 'STREAK').toUpperCase()}`
      drawRoundedRect(ctx, imgX + imgW - 224, imgY + 24, 196, 46, 23)
      ctx.fillStyle = avatar.streakWeeks > 0 ? '#D71921' : 'rgba(20,20,20,0.88)'
      ctx.fill()
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 20px "Space Mono", monospace'
      ctx.textAlign = 'center'
      ctx.fillText(streakLabel, imgX + imgW - 126, imgY + 54)
      ctx.textAlign = 'left'

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 54px Inter, -apple-system, sans-serif'
      ctx.fillText(levelTitle.toUpperCase(), imgX + 28, imgY + imgH - 34)

      if (displayName) {
        ctx.fillStyle = '#A3A3A3'
        ctx.font = '500 24px Inter, -apple-system, sans-serif'
        ctx.textAlign = 'right'
        ctx.fillText(displayName, imgX + imgW - 28, imgY + imgH - 40)
        ctx.textAlign = 'left'
      }

      // Weekly Score section
      const scoreY = 894
      ctx.fillStyle = '#8E8E8E'
      ctx.font = '600 22px "Space Mono", monospace'
      ctx.fillText(tr('WOCHEN-SYNC-SCORE', 'WEEKLY SYNC SCORE'), 96, scoreY)

      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 72px "Space Mono", monospace'
      ctx.fillText(`${metrics.totalScore}`, 96, scoreY + 76)
      ctx.fillStyle = '#6E6E6E'
      ctx.font = '400 32px "Space Mono", monospace'
      ctx.fillText('/ 100', 238, scoreY + 74)

      // 20-segment bar
      const barY = scoreY + 108
      const segGap = 8
      const segW = (W - 192 - segGap * 19) / 20
      for (let i = 0; i < 20; i++) {
        const sx = 96 + i * (segW + segGap)
        const active = i < filledSegments
        drawRoundedRect(ctx, sx, barY, segW, 24, 5)
        ctx.fillStyle = active
          ? i >= 16
            ? '#D71921'
            : '#FFFFFF'
          : 'rgba(255,255,255,0.12)'
        ctx.fill()
      }

      // Two stat tiles
      const tileY = barY + 56
      const tileW = (W - 192 - 24) / 2
      drawRoundedRect(ctx, 96, tileY, tileW, 134, 24)
      ctx.fillStyle = '#161616'
      ctx.fill()
      ctx.fillStyle = '#8E8E8E'
      ctx.font = '600 20px "Space Mono", monospace'
      ctx.fillText(tr('VOLUMEN-SYNC', 'VOLUME SYNC'), 124, tileY + 42)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 40px "Space Mono", monospace'
      ctx.fillText(`${metrics.workoutsCompleted} / ${avatar.weeklyGymGoal}`, 124, tileY + 98)
      ctx.fillStyle = '#7D7D7D'
      ctx.font = '400 22px "Space Mono", monospace'
      ctx.textAlign = 'right'
      ctx.fillText(`${metrics.gymScore}/60`, 96 + tileW - 28, tileY + 98)
      ctx.textAlign = 'left'

      const tile2X = 96 + tileW + 24
      drawRoundedRect(ctx, tile2X, tileY, tileW, 134, 24)
      ctx.fillStyle = '#161616'
      ctx.fill()
      ctx.fillStyle = '#8E8E8E'
      ctx.font = '600 20px "Space Mono", monospace'
      ctx.fillText(tr('FOOD-SYNC', 'FOOD SYNC'), tile2X + 28, tileY + 42)
      ctx.fillStyle = '#FFFFFF'
      ctx.font = '700 40px "Space Mono", monospace'
      ctx.fillText(`${metrics.foodDaysHit} / ${avatar.weeklyFoodGoal}`, tile2X + 28, tileY + 98)
      ctx.fillStyle = '#7D7D7D'
      ctx.font = '400 22px "Space Mono", monospace'
      ctx.textAlign = 'right'
      ctx.fillText(`${metrics.foodScore}/40`, tile2X + tileW - 28, tileY + 98)
      ctx.textAlign = 'left'

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), 'image/png')
      )
      if (!blob) throw new Error('PNG export failed')

      const filename = `lemurmin-lvl${avatar.physiqueLevel}-${metrics.weekKey}.png`
      const file = new File([blob], filename, { type: 'image/png' })

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `LEMURMIN · LVL ${avatar.physiqueLevel}`,
        })
        onNotify(tr('Share Card bereit', 'Share card ready'))
      } else {
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = filename
        a.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        onNotify(tr('Share Card als PNG gespeichert', 'Share card saved as PNG'))
      }
    } catch {
      onNotify(tr('Share Card abgebrochen', 'Share card cancelled'))
    } finally {
      setSharing(false)
    }
  }

  return (
    <div className="pb-28">
      {/* Sticky Safe-Area Header */}
      <header className="sticky top-0 z-30 bg-[#000000]/92 backdrop-blur-md border-b border-white/[0.08] px-4 pb-3 pt-safe-header">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Lemurmin</h1>
            <p className="font-tech text-[11px] text-[#8E8E8E]">
              {metrics.weekKey} · {tr('Auto-Sync (Mo–So)', 'Auto-sync (Mon–Sun)')}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="avatar-voice-studio-btn"
              type="button"
              aria-label={tr('Lemur Custom Sounds einsprechen', 'Record custom Lemur sounds')}
              title={
                customVoiceCount > 0
                  ? tr('Eigene Lemur-Sounds aktiv', 'Custom Lemur voices active')
                  : tr('Eigene Lemur-Sounds aufnehmen', 'Record custom Lemur sounds')
              }
              onClick={() => {
                playUiTick()
                setVoiceModalOpen(true)
              }}
              className={`relative touch-btn h-7 px-2 rounded-full border flex items-center gap-1 font-tech text-[10px] font-semibold transition-colors ${
                customVoiceCount > 0
                  ? 'bg-[#1D1213] border-[#D71921]/60 text-[#FFFFFF]'
                  : 'bg-[#161616] border-white/[0.12] text-[#B8B8B8] hover:text-[#FFFFFF]'
              }`}
            >
              <Mic
                className={`w-3 h-3 shrink-0 ${
                  customVoiceCount > 0 ? 'text-[#D71921]' : 'text-[#FFFFFF]'
                }`}
              />
              <span>
                {customVoiceCount > 0
                  ? `${tr('Stimme', 'Voice')} · ${customVoiceCount}`
                  : tr('Stimme', 'Voice')}
              </span>
            </button>
            <button
              id="avatar-quick-mute-btn"
              type="button"
              aria-label={
                soundEnabled
                  ? tr('Sound stummschalten', 'Mute sound')
                  : tr('Sound aktivieren', 'Unmute sound')
              }
              aria-pressed={!soundEnabled}
              onClick={() => {
                const next = !soundEnabled
                setSoundEnabledState(next)
                if (next) playUiTick()
              }}
              className="touch-btn w-7 h-7 rounded-full bg-[#161616] border border-white/[0.12] flex items-center justify-center text-[#CCCCCC]"
            >
              {soundEnabled ? (
                <Volume2 className="w-3.5 h-3.5 text-[#FFFFFF]" />
              ) : (
                <VolumeX className="w-3.5 h-3.5 text-[#6E6E6E]" />
              )}
            </button>
            <button
              id="avatar-buddy-btn"
              type="button"
              aria-label={tr('Freunde', 'Friends')}
              title={tr('Freunde', 'Friends')}
              onClick={() => {
                playUiTick()
                setFriendsSheetOpen(true)
              }}
              className={`relative touch-btn h-7 rounded-full border flex items-center justify-center gap-1 transition-colors ${
                friendsState.friends.length > 0 ? 'px-2' : 'w-7'
              } ${
                buddyActive
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                  : 'bg-[#161616] border-white/[0.12] text-[#CCCCCC] hover:text-[#FFFFFF]'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              {friendsState.friends.length > 0 && (
                <span className="font-tech text-[10px] font-bold">
                  {friendsState.friends.length}
                </span>
              )}
              {buddyActive && (
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-emerald-400 ring-2 ring-[#000000]"
                />
              )}
            </button>
            {metrics.recoveryActive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#161616] border border-white/[0.16] font-tech text-[10px] text-[#FFFFFF]">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>{tr('Recovery', 'Recovery')}</span>
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-tech text-[10px] font-bold ${
                  avatar.streakWeeks > 0
                    ? 'bg-[#D71921] text-[#FFFFFF]'
                    : 'bg-[#161616] border border-white/[0.12] text-[#9E9E9E]'
                }`}
              >
                <Flame className="w-3 h-3" />
                <span>
                  {avatar.streakWeeks} {tr('Wo. Streak', 'W Streak')}
                </span>
              </span>
            )}
          </div>
        </div>
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* 0. Friends strip: multiple friends at a glance */}
        {friendsState.friends.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar -mx-0.5 px-0.5 pb-0.5">
            {[...friendsState.friends]
              .sort((a, b) => (b.snapshot?.weeklyScore ?? -1) - (a.snapshot?.weeklyScore ?? -1))
              .map((f) => {
                const sel = friendsState.selectedStageFriendCode === f.friendCode
                const sn = f.snapshot
                return (
                  <button
                    key={f.friendCode}
                    type="button"
                    onClick={() => {
                      playUiTick()
                      selectStageFriend(sel ? null : f.friendCode)
                    }}
                    className={`touch-btn shrink-0 flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border transition-colors ${
                      sel ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]' : 'bg-[#121212] border-white/[0.12] text-[#CCCCCC]'
                    }`}
                  >
                    <span className="relative w-6 h-6 rounded-full overflow-hidden bg-[#080808] border border-white/[0.14]">
                      {sn && (
                        <img
                          src={AVATAR_LEVEL_META[sn.level].imagePath}
                          alt=""
                          className="w-full h-full object-cover pixel-art"
                          draggable={false}
                        />
                      )}
                      <span
                        className={`absolute bottom-0 right-0 w-1.5 h-1.5 rounded-full ring-1 ring-black ${
                          sn?.activeToday ? 'bg-emerald-400' : 'bg-[#525252]'
                        }`}
                      />
                    </span>
                    <span className="font-tech text-[10px] font-bold max-w-[72px] truncate">
                      {sn?.displayName || f.friendCode}
                    </span>
                    {sn && <span className="font-tech text-[10px] opacity-70">{sn.weeklyScore}</span>}
                  </button>
                )
              })}
            <button
              type="button"
              onClick={() => {
                playUiTick()
                setFriendsSheetOpen(true)
              }}
              aria-label={tr('Freunde', 'Friends')}
              className="touch-btn shrink-0 w-8 h-8 rounded-full bg-[#121212] border border-dashed border-white/[0.2] flex items-center justify-center text-[#CCCCCC]"
            >
              <Users className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
        {/* 1. Top Stage Card */}
        <section className="n-card overflow-hidden">
          <div className="relative n-dot-matrix bg-[#080808] pt-4 px-4 pb-3">
            {/* Top floating badges + 1-tap Solo / 1v1 View Toggle when Buddy is active */}
            <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold tracking-wider">
                  LVL {avatar.physiqueLevel} / 7
                </span>
                <button
                  id="lemur-style-toggle-btn"
                  type="button"
                  aria-expanded={styleTrayOpen}
                  aria-label={tr('Kopf-Accessoire wählen', 'Choose head accessory')}
                  onClick={() => {
                    playUiTick()
                    setStyleTrayOpen((prev) => !prev)
                  }}
                  className={`touch-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-tech text-[10px] font-bold tracking-wider transition-colors ${
                    styleTrayOpen
                      ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                      : accessory !== 'none'
                        ? 'bg-[#1A1A1A] border-white/[0.32] text-[#FFFFFF]'
                        : 'bg-[#141414] border-white/[0.14] text-[#A3A3A3] hover:text-[#FFFFFF]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>{tr('Style', 'Style')}</span>
                </button>
              </div>
              <div className="flex items-center gap-1.5">
                {rawBuddySnapshot && (
                  <div
                    role="group"
                    aria-label={tr('Ansicht wechseln', 'Switch view')}
                    className="inline-flex items-center p-0.5 rounded-full bg-[#141414] border border-white/[0.16]"
                  >
                    <button
                      type="button"
                      onClick={() => handleSetShowBuddy(false)}
                      className={`touch-btn px-2 py-0.5 rounded-full font-tech text-[10px] font-bold transition-colors ${
                        !buddyConfig.showBuddyInScene
                          ? 'bg-[#FFFFFF] text-[#000000]'
                          : 'text-[#8E8E8E]'
                      }`}
                    >
                      Solo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetShowBuddy(true)}
                      className={`touch-btn px-2 py-0.5 rounded-full font-tech text-[10px] font-bold transition-colors ${
                        buddyConfig.showBuddyInScene
                          ? 'bg-[#FFFFFF] text-[#000000]'
                          : 'text-[#8E8E8E]'
                      }`}
                    >
                      1v1
                    </button>
                  </div>
                )}
                {metrics.recoveryActive && (
                  <span className="px-2.5 py-1 rounded-full bg-[#161616]/90 border border-white/[0.18] font-tech text-[10px] text-[#FFFFFF] inline-flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{tr('Geschützt', 'Protected')}</span>
                  </span>
                )}
                {avatar.streakWeeks > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-[#D71921] text-[#FFFFFF] font-tech text-[10px] font-bold inline-flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#FFFFFF] n-pulse" />
                    <span>{avatar.streakWeeks}W</span>
                  </span>
                )}
              </div>
            </div>

            {/* 4-Layer 16:9 Widescreen Lemurmin Scene (Solo or 1v1 Shared Buddy Mode) */}
            {(() => {
              const fx = SCENE_FX[avatar.physiqueLevel]
              const isIrritated = tapCount >= 4 && tapCount <= 6
              const isPissed = tapCount >= 7
              const bodyAnimClass = isBooping
                ? isPissed
                  ? 'lemur-shake-hard'
                  : isIrritated
                    ? 'lemur-shake-mild'
                    : 'lemur-boop'
                : 'lemur-idle'
              const tailAnimClass =
                isBooping && tapCount <= 3 ? 'lemur-tail-wag' : 'lemur-tail-sway'
              const stageBorderClass = isPissed
                ? 'border-[#D71921]/70 shadow-[0_0_24px_rgba(215,25,33,0.28)]'
                : isIrritated
                  ? 'border-white/[0.22]'
                  : 'border-white/[0.1] active:border-white/[0.24]'

              const soloOverlays = (
                <>
                  {/* Feathered Masked Tail Overlay (Subtle Sway or Happy Wag on Friendly Tap) */}
                  <img
                    src={meta.imagePath}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`pointer-events-none select-none absolute inset-0 w-full h-full object-cover ${tailAnimClass}`}
                    style={{
                      transformOrigin: fx.tailOrigin,
                      WebkitMaskImage: fx.tailMask,
                      maskImage: fx.tailMask,
                    }}
                  />

                  {/* Layer 3: Level-Matched Pulsing Sun Glow & Volumetric Rays */}
                  {fx.sun && (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute rounded-full mix-blend-screen lemur-sun-glow"
                        style={{
                          left: fx.sun.x,
                          top: fx.sun.y,
                          width: fx.sun.size,
                          height: fx.sun.size,
                          background:
                            'radial-gradient(circle, rgba(255,228,130,0.75) 0%, rgba(255,196,70,0.28) 42%, rgba(255,196,70,0) 72%)',
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute rounded-full mix-blend-screen lemur-sun-rays"
                        style={{
                          left: fx.sun.x,
                          top: fx.sun.y,
                          width: fx.sun.size * 1.45,
                          height: fx.sun.size * 1.45,
                          background:
                            'repeating-conic-gradient(from 0deg, rgba(255,232,145,0.34) 0deg 10deg, transparent 10deg 30deg)',
                          WebkitMaskImage:
                            'radial-gradient(circle, transparent 16%, #000 32%, transparent 72%)',
                          maskImage:
                            'radial-gradient(circle, transparent 16%, #000 32%, transparent 72%)',
                        }}
                      />
                    </>
                  )}

                  {/* Layer 3b: Level 7 Subtle Golden Aura Shimmer */}
                  {fx.goldAura && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute rounded-full mix-blend-screen lemur-sun-glow"
                      style={{
                        left: '50%',
                        top: '44%',
                        width: 240,
                        height: 240,
                        background:
                          'radial-gradient(circle, rgba(255,215,90,0.28) 0%, rgba(255,215,90,0.08) 48%, transparent 74%)',
                      }}
                    />
                  )}

                  {/* Layer 3c: Level 1 Subtle Falling Voxel Rain */}
                  {fx.rain && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                      {RAIN_DROPS.map((drop, i) => (
                        <span
                          key={i}
                          className="absolute w-[2px] h-2.5 bg-[#9CC8FF]/70 rounded-[1px] lemur-rain"
                          style={{
                            left: drop.left,
                            top: '20%',
                            animationDelay: drop.delay,
                            animationDuration: drop.duration,
                          }}
                        />
                      ))}
                    </div>
                  )}

                  {/* Layer 4: Subtle Perpetual Floating Voxel Motes */}
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0">
                    {AMBIENT_MOTES.map((mote, i) => (
                      <span
                        key={i}
                        className="absolute rounded-[1px] lemur-mote"
                        style={{
                          left: mote.left,
                          top: mote.top,
                          width: mote.size,
                          height: mote.size,
                          backgroundColor:
                            fx.rain ? 'rgba(180,215,255,0.45)' : 'rgba(255,236,170,0.55)',
                          animationDelay: mote.delay,
                          animationDuration: mote.duration,
                        }}
                      />
                    ))}
                  </div>

                  {/* Layer 4b: Dynamic Pixel-Art Facial Expression Overlays (Irritated / Pissed) */}
                  {(isIrritated || isPissed) && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-1/2"
                      style={{
                        left: fx.eyes.x,
                        top: fx.eyes.y,
                        width: fx.eyes.w,
                      }}
                    >
                      <svg
                        viewBox="0 0 40 18"
                        className="w-full h-auto overflow-visible"
                        shapeRendering="crispEdges"
                      >
                        {isIrritated && (
                          /* Minimal furrowed brow (\ /) for stages 5-7 */
                          <g>
                            <rect x="3" y="2" width="5" height="2" fill="#0A0A0A" />
                            <rect x="8" y="3" width="5" height="2" fill="#0A0A0A" />
                            <rect x="13" y="4" width="3" height="2" fill="#0A0A0A" />
                            <rect x="32" y="2" width="5" height="2" fill="#0A0A0A" />
                            <rect x="27" y="3" width="5" height="2" fill="#0A0A0A" />
                            <rect x="24" y="4" width="3" height="2" fill="#0A0A0A" />
                          </g>
                        )}
                        {isPissed && (
                          /* Heavier angry brows (\ /) + subtle glowing #D71921 pixel eye-glint for stages 8-10 */
                          <g>
                            <rect x="2" y="1" width="5" height="3" fill="#060606" />
                            <rect x="7" y="2" width="5" height="3" fill="#060606" />
                            <rect x="12" y="4" width="5" height="3" fill="#060606" />
                            <rect x="33" y="1" width="5" height="3" fill="#060606" />
                            <rect x="28" y="2" width="5" height="3" fill="#060606" />
                            <rect x="23" y="4" width="5" height="3" fill="#060606" />
                            {/* Glowing Nothing-Red pixel eye glints */}
                            <g
                              className="lemur-eye-glint"
                              style={{ filter: 'drop-shadow(0 0 4px #D71921)' }}
                            >
                              <rect x="9" y="10" width="3" height="3" fill="#D71921" />
                              <rect x="10" y="10" width="1" height="1" fill="#FFFFFF" />
                              <rect x="28" y="10" width="3" height="3" fill="#D71921" />
                              <rect x="29" y="10" width="1" height="1" fill="#FFFFFF" />
                            </g>
                          </g>
                        )}
                      </svg>
                    </div>
                  )}

                  {/* Layer 4c: Pixel Anger Vein (tapCount >= 5, faster pulse at >= 8) */}
                  {tapCount >= 5 && (
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute z-10 w-[5.5%] min-w-[16px] max-w-[26px] ${
                        tapCount >= 8 ? 'lemur-vein-fast' : 'lemur-vein-pulse'
                      }`}
                      style={{
                        left: fx.vein.x,
                        top: fx.vein.y,
                        filter: 'drop-shadow(0 0 6px rgba(215,25,33,0.65))',
                      }}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="w-full h-auto"
                        shapeRendering="crispEdges"
                      >
                        {/* Top-left elbow */}
                        <rect x="2" y="5" width="4" height="2" fill="#D71921" />
                        <rect x="4" y="2" width="2" height="5" fill="#D71921" />
                        {/* Top-right elbow */}
                        <rect x="10" y="5" width="4" height="2" fill="#D71921" />
                        <rect x="10" y="2" width="2" height="5" fill="#D71921" />
                        {/* Bottom-left elbow */}
                        <rect x="2" y="9" width="4" height="2" fill="#D71921" />
                        <rect x="4" y="9" width="2" height="5" fill="#D71921" />
                        {/* Bottom-right elbow */}
                        <rect x="10" y="9" width="4" height="2" fill="#D71921" />
                        <rect x="10" y="9" width="2" height="5" fill="#D71921" />
                      </svg>
                    </div>
                  )}

                  {/* Layer 4d: Pixel Steam Puffs rising from sides of head (tapCount >= 8) */}
                  {tapCount >= 8 && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
                      <span
                        className="absolute w-2 h-2 rounded-[1px] bg-[#FFFFFF]/80 lemur-steam-puff"
                        style={{ left: fx.steam.leftX, top: fx.steam.y, animationDelay: '0ms' }}
                      />
                      <span
                        className="absolute w-1.5 h-1.5 rounded-[1px] bg-[#D71921]/85 lemur-steam-puff"
                        style={{ left: fx.steam.rightX, top: fx.steam.y, animationDelay: '450ms' }}
                      />
                      <span
                        className="absolute w-1.5 h-1.5 rounded-[1px] bg-[#CCCCCC]/75 lemur-steam-puff"
                        style={{
                          left: fx.steam.leftX,
                          top: fx.steam.y,
                          marginLeft: '-6px',
                          animationDelay: '850ms',
                        }}
                      />
                    </div>
                  )}

                  {/* Layer 4e: Subtle Red Radial Vignette Glow when Pissed (tapCount >= 7) */}
                  {isPissed && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-300"
                      style={{
                        background:
                          'radial-gradient(circle at 50% 45%, transparent 52%, rgba(215, 25, 33, 0.28) 100%)',
                      }}
                    />
                  )}

                  {/* Layer 5: Cute Tap Heart & Sparkle Bursts (Friendly stages only) */}
                  {heartBursts.length > 0 && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10">
                      {heartBursts.map((h) => (
                        <span
                          key={h.id}
                          className="absolute font-tech text-sm font-bold lemur-heart-pop drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
                          style={{
                            left: h.left,
                            top: h.top,
                            color: h.color,
                            animationDelay: h.delay,
                          }}
                        >
                          {h.symbol}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Layer 6: Cute Minimal Speech Bubble on Tap */}
                  {reactionText && (
                    <div
                      aria-live="polite"
                      className={`pointer-events-none absolute top-2.5 left-2.5 z-20 max-w-[calc(100%-20px)] px-2.5 py-1 rounded-2xl bg-[#0D0D0D]/90 backdrop-blur-md border font-tech text-[11px] font-bold text-[#FFFFFF] shadow-lg animate-pop leading-snug ${
                        isPissed ? 'border-[#D71921]/60' : 'border-white/[0.18]'
                      }`}
                    >
                      {reactionText}
                    </div>
                  )}

                  {/* Layer 7: Compact Nothing-OS Dot-Matrix Annoyance Meter (tapCount >= 4) */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute bottom-2 right-2 z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-[#0A0A0A]/85 backdrop-blur-md border border-white/[0.14] transition-opacity duration-300 ${
                      tapCount >= 4 ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    {Array.from({ length: 9 }, (_, i) => {
                      const filled = i < tapCount
                      return (
                        <span
                          key={i}
                          className={`w-1.5 h-1.5 rounded-full transition-colors duration-200 ${
                            filled ? 'bg-[#D71921]' : 'bg-white/[0.16]'
                          }`}
                        />
                      )
                    })}
                  </div>
                </>
              )

              return (
                <LemurminScene
                  userSnapshot={userSnapshot}
                  buddySnapshot={buddySnapshot}
                  userBodyAnimClass={bodyAnimClass}
                  userStageBorderClass={stageBorderClass}
                  userExtraOverlays={soloOverlays}
                  inspectedTarget={inspectedTarget}
                  onTapUser={() => {
                    handleBoopLemur()
                    setInspectedTarget((prev) => (prev === 'user' ? null : 'user'))
                  }}
                  onTapBuddy={handlePokeBuddy}
                  onSelectInspect={setInspectedTarget}
                  gymPact={gymPact}
                  mySlot={myPactSlot}
                  pactBusy={pactBusy}
                  onSendGymRequest={() => void handleSendGymRequest()}
                  onRespondGymRequest={(accept) => void handleRespondGymRequest(accept)}
                  onCancelGymRequest={() => void handleCancelGymRequest()}
                  buddyBodyAnimClass={buddyPokeAnim}
                  buddyAnnoyanceLevel={buddyAnnoyanceLevel}
                  buddyPokePop={buddyPokePop}
                  pokeStats={
                    buddySnapshot
                      ? {
                          myToday: myPokesSent.todayCount,
                          myWeek: myPokesSent.weekCount,
                          buddyToday: buddyPokesReceived.todayCount,
                          buddyWeek: buddyPokesReceived.weekCount,
                          winnerBonus: livePokeBonusPts ?? 0,
                          needsGymGoal: pokeWinnerResult?.status === 'needs_gym_goal',
                        }
                      : null
                  }
                  nowMs={nowMs}
                />
              )
            })()}

            {/* Collapsible 3x2 Head Accessory Picker Tray */}
            {styleTrayOpen && (
              <div
                id="lemur-style-tray"
                className="mt-2.5 rounded-2xl bg-[#101010] border border-white/[0.12] p-2.5 animate-pop"
              >
                <div className="flex items-center justify-between mb-2 px-0.5">
                  <span className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E]">
                    {tr('Kopf-Accessoire · 1v1 Sync', 'Head accessory · 1v1 sync')}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      playUiTick()
                      setStyleTrayOpen(false)
                    }}
                    className="font-tech text-[10px] text-[#8E8E8E] hover:text-[#FFFFFF]"
                  >
                    {tr('Fertig', 'Done')}
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {LEMURMIN_ACCESSORY_OPTIONS.map((opt) => {
                    const locked = opt === 'crown' && !crownUnlocked
                    const active = !locked && effectiveAccessory === opt
                    const labelMap: Record<LemurminAccessory, string> = {
                      none: tr('Keins', 'None'),
                      shades: tr('Brille', 'Shades'),
                      headband: tr('Stirnband', 'Headband'),
                      beanie: tr('Beanie', 'Beanie'),
                      headphones: tr('Kopfhörer', 'Headphones'),
                      crown: locked ? 'Jamiro #1' : tr('Krone', 'Crown'),
                      cap: tr('Cap', 'Cap'),
                      cowboy: tr('Cowboy', 'Cowboy'),
                      wizard: tr('Zauberer', 'Wizard'),
                      halo: tr('Heiligenschein', 'Halo'),
                      ninja: tr('Ninja', 'Ninja'),
                      party: tr('Partyhut', 'Party hat'),
                    }
                    return (
                      <button
                        key={opt}
                        type="button"
                        aria-pressed={active}
                        aria-disabled={locked}
                        onClick={() => handleSelectAccessory(opt)}
                        className={`relative touch-btn flex flex-col items-center justify-center gap-1.5 py-2 px-1.5 rounded-xl border transition-colors ${
                          active
                            ? 'bg-[#1A1A1A] border-[#FFFFFF] text-[#FFFFFF]'
                            : locked
                              ? 'bg-[#080808] border-white/[0.06] text-[#555555] opacity-65'
                              : 'bg-[#0A0A0A] border-white/[0.08] text-[#9E9E9E] hover:border-white/[0.22] hover:text-[#FFFFFF]'
                        }`}
                      >
                        {locked && (
                          <Lock className="w-2.5 h-2.5 text-[#7D7D7D] absolute top-1.5 right-1.5" />
                        )}
                        <div className="h-6 flex items-center justify-center">
                          <LemurminAccessoryIcon
                            accessory={opt}
                            className={`h-5 w-auto max-w-[34px] ${locked ? 'opacity-45 grayscale' : ''}`}
                          />
                        </div>
                        <span className="font-tech text-[10px] font-semibold tracking-wide truncate max-w-full">
                          {labelMap[opt]}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Physique Status Footer below uncropped 16:9 artwork (Solo mode) */}
            {!buddySnapshot && (
              <div className="pt-3 px-0.5 flex items-end justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#8E8E8E]">
                    {tr('Physique-Status', 'Physique status')}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xl font-extrabold tracking-tight text-[#FFFFFF] leading-tight truncate">
                      {levelTitle}
                    </span>
                    {userSnapshot.statusTag !== levelTitle && (
                      <button
                        type="button"
                        onClick={() => {
                          playUiTick()
                          setInspectedTarget((prev) => (prev === 'user' ? null : 'user'))
                        }}
                        className="touch-btn px-2 py-0.5 rounded-full bg-[#161616] border border-white/[0.14] font-tech text-[10px] text-[#CCCCCC] truncate max-w-[165px]"
                      >
                        {translateLemurminStatusTag(userSnapshot.statusTag, avatar.physiqueLevel, lang)}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-1 pb-1.5 shrink-0">
                  {([1, 2, 3, 4, 5, 6, 7] as const).map((lvl) => (
                    <span
                      key={lvl}
                      className={`h-1.5 rounded-full transition-all ${
                        lvl === avatar.physiqueLevel
                          ? 'w-4 bg-[#D71921]'
                          : lvl < avatar.physiqueLevel
                            ? 'w-1.5 bg-[#FFFFFF]'
                            : 'w-1.5 bg-white/[0.18]'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 2. Auto-Sync Weekly Score Card */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="font-tech text-[10px] uppercase tracking-[0.12em] text-[#8E8E8E]">
                {tr('Wochen-Score (Auto-Sync)', 'Weekly score (Auto-sync)')}
              </div>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="font-tech text-3xl font-bold text-[#FFFFFF]">
                  {metrics.totalScore}
                </span>
                <span className="font-tech text-xs text-[#7D7D7D]">/ 100</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                id="avatar-edit-goals-btn"
                type="button"
                onClick={() => {
                  playUiTick()
                  setEditingGoals((v) => !v)
                }}
                className={`touch-btn h-7 px-2.5 rounded-full border font-tech text-[10px] font-semibold inline-flex items-center gap-1 transition-colors ${
                  editingGoals
                    ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                    : 'bg-[#161616] border-white/[0.14] text-[#CCCCCC] hover:text-[#FFFFFF]'
                }`}
              >
                <SlidersHorizontal className="w-3 h-3" />
                <span>{editingGoals ? tr('Fertig', 'Done') : tr('Ziele', 'Edit goals')}</span>
              </button>
              <span
                className={`px-2.5 py-1 rounded-full font-tech text-[10px] font-bold ${
                  metrics.projectedOutcome === 'level_up'
                    ? 'bg-[#D71921] text-[#FFFFFF]'
                    : metrics.projectedOutcome === 'hold' || metrics.projectedOutcome === 'protected'
                      ? 'bg-white/[0.14] text-[#FFFFFF]'
                      : 'bg-[#181818] border border-white/[0.12] text-[#9E9E9E]'
                }`}
              >
                {metrics.projectedOutcome === 'level_up'
                  ? tr('LEVEL UP', 'LEVEL UP')
                  : metrics.projectedOutcome === 'protected'
                    ? tr('GESCHÜTZT', 'PROTECTED')
                    : metrics.projectedOutcome === 'hold'
                      ? tr('HALTEN', 'HOLD')
                      : tr('AUFBAU', 'BUILDING')}
              </span>
            </div>
          </div>

          {/* Anti-Misclick Goal Editor Drawer */}
          {editingGoals && (
            <div className="rounded-2xl bg-[#0B0B0B] border border-white/[0.14] p-3 space-y-2.5 animate-pop">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-[#FFFFFF]">
                    {tr('Workouts pro Woche', 'Weekly gym goal')}
                  </div>
                  <div className="font-tech text-[10px] text-[#7D7D7D]">
                    {tr('60 Pkt max', '60 pts max')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Workouts verringern', 'Decrease weekly gym goal')}
                    onClick={() => {
                      playUiTick()
                      onUpdateGoals({ weeklyGymGoal: Math.max(1, avatar.weeklyGymGoal - 1) })
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-tech text-sm font-bold text-[#FFFFFF] w-5 text-center">
                    {avatar.weeklyGymGoal}
                  </span>
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Workouts erhöhen', 'Increase weekly gym goal')}
                    onClick={() => {
                      playUiTick()
                      onUpdateGoals({ weeklyGymGoal: Math.min(7, avatar.weeklyGymGoal + 1) })
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                <div>
                  <div className="text-xs font-semibold text-[#FFFFFF]">
                    {tr('Food-Hit-Tage pro Woche', 'Weekly food goal')}
                  </div>
                  <div className="font-tech text-[10px] text-[#7D7D7D]">
                    {tr('40 Pkt max', '40 pts max')}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Food-Tage verringern', 'Decrease weekly food goal')}
                    onClick={() => {
                      playUiTick()
                      onUpdateGoals({ weeklyFoodGoal: Math.max(1, avatar.weeklyFoodGoal - 1) })
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-tech text-sm font-bold text-[#FFFFFF] w-5 text-center">
                    {avatar.weeklyFoodGoal}
                  </span>
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Food-Tage erhöhen', 'Increase weekly food goal')}
                    onClick={() => {
                      playUiTick()
                      onUpdateGoals({ weeklyFoodGoal: Math.min(7, avatar.weeklyFoodGoal + 1) })
                    }}
                    className="touch-btn w-7 h-7 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 20-Segment Progress Bar with 50 (Hold) & 80 (Level Up) markers */}
          <div className="space-y-1.5">
            <div
              role="progressbar"
              aria-valuenow={metrics.totalScore}
              aria-valuemin={0}
              aria-valuemax={100}
              className="grid grid-cols-20 gap-[3px]"
            >
              {Array.from({ length: 20 }, (_, i) => {
                const active = i < filledSegments
                const isLevelUpZone = i >= 16
                return (
                  <span
                    key={i}
                    className={`h-3 rounded-[3px] transition-colors ${
                      active
                        ? isLevelUpZone
                          ? 'bg-[#D71921]'
                          : 'bg-[#FFFFFF]'
                        : 'bg-white/[0.1]'
                    }`}
                  />
                )
              })}
            </div>
            <div className="relative h-4 font-tech text-[10px] text-[#7D7D7D]">
              <span className="absolute left-0">0</span>
              <span className="absolute left-1/2 -translate-x-1/2 text-[#A3A3A3]">
                50 ({tr('Halten', 'Hold')})
              </span>
              <span className="absolute left-[80%] -translate-x-1/2 text-[#FFFFFF]">
                80 ({tr('Up', 'Up')})
              </span>
            </div>
          </div>

          <p className="text-xs text-[#9E9E9E] leading-relaxed">{projectionText}</p>

          {metrics.duoBonusPts > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#141414] border border-white/[0.14] font-tech text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#FFFFFF] font-semibold">
                <Zap className="w-3.5 h-3.5 text-[#FACC15] fill-current shrink-0" />
                <span>{tr('Duo Gym Bonus', 'Duo Gym Bonus')}</span>
              </span>
              <span className="text-[#CCCCCC] font-bold">
                +{metrics.duoBonusPts} / +{GYM_PACT_MAX_WEEKLY_BONUS} {tr('Pkt', 'pts')}
              </span>
            </div>
          )}

          {metrics.pokeBonusPts > 0 && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#141414] border border-white/[0.14] font-tech text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-[#FFFFFF] font-semibold">
                <span aria-hidden="true">👆</span>
                <span>{tr('Poke-Sieger Bonus', 'Poke Winner Bonus')}</span>
              </span>
              <span className="text-[#CCCCCC] font-bold">
                +{metrics.pokeBonusPts} {tr('Pkt', 'pts')}
              </span>
            </div>
          )}

          {/* Two Side-by-Side Read-Only Sync Tiles (No inline steppers) */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {/* Tile 1: VOLUME SYNC */}
            <div className="n-card-soft p-3 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-tech text-[10px] text-[#8E8E8E]">
                  <Dumbbell className="w-3 h-3 text-[#FFFFFF]" />
                  <span>{tr('VOLUMEN-SYNC', 'VOLUME SYNC')}</span>
                </span>
                <span className="font-tech text-[10px] text-[#CCCCCC]">
                  {metrics.gymScore}/60
                </span>
              </div>

              <div>
                <div className="font-tech text-lg font-bold text-[#FFFFFF]">
                  {metrics.workoutsCompleted}{' '}
                  <span className="text-xs font-normal text-[#7D7D7D]">
                    / {avatar.weeklyGymGoal}
                  </span>
                </div>
                <div className="font-tech text-[10px] text-[#7D7D7D]">
                  {tr('60 Pkt max', '60 pts max')}
                </div>
              </div>
            </div>

            {/* Tile 2: FOOD SYNC */}
            <div className="n-card-soft p-3 space-y-2">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-tech text-[10px] text-[#8E8E8E]">
                  <Utensils className="w-3 h-3 text-[#FFFFFF]" />
                  <span>{tr('FOOD-SYNC', 'FOOD SYNC')}</span>
                </span>
                <span className="font-tech text-[10px] text-[#CCCCCC]">
                  {metrics.foodScore}/40
                </span>
              </div>

              <div>
                <div className="font-tech text-lg font-bold text-[#FFFFFF]">
                  {metrics.foodDaysHit}{' '}
                  <span className="text-xs font-normal text-[#7D7D7D]">
                    / {avatar.weeklyFoodGoal}
                  </span>
                </div>
                <div className="font-tech text-[10px] text-[#7D7D7D]">
                  {tr('40 Pkt max', '40 pts max')}
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6E6E6E] leading-relaxed">
            {tr(
              `Food-Hit = ≥ 1 Mahlzeit, ≥ 90 % Protein & ${calRange.minPct}–${calRange.maxPct} % Kalorienbudget (${nutritionGoal === 'deficit' ? 'Cut' : nutritionGoal === 'surplus' ? 'Bulk' : 'Erhalt'}). Wochenwechsel jeden Montag.`,
              `Food Hit = ≥ 1 meal, ≥ 90% protein & ${calRange.minPct}–${calRange.maxPct}% calorie budget (${nutritionGoal === 'deficit' ? 'Cut' : nutritionGoal === 'surplus' ? 'Bulk' : 'Maintain'}). Week rollover runs every Monday.`
            )}
          </p>
        </section>

        {/* 3. Compact 4-Week History Strip (Always shows actual relative ISO weeks) */}
        <section className="n-card p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-tech text-[10px] uppercase tracking-[0.12em] text-[#8E8E8E]">
              {tr('4-Wochen-Verlauf', '4-Week history')}
            </span>
            <span className="font-tech text-[10px] text-[#6E6E6E]">
              {avatar.history.length} {tr('gewertet', 'evaluated')}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {historySlots.map((slot) => (
              <div
                key={slot.weekKey}
                className="n-card-soft p-2.5 text-center space-y-1"
              >
                <div className="font-tech text-[10px] text-[#7D7D7D]">{slot.shortLabel}</div>
                {slot.entry ? (
                  <>
                    <div
                      className={`font-tech text-sm font-bold ${
                        slot.entry.score >= 80 ? 'text-[#D71921]' : 'text-[#FFFFFF]'
                      }`}
                    >
                      {slot.entry.score}
                    </div>
                    <div className="font-tech text-[10px] text-[#A3A3A3]">
                      LVL {slot.entry.levelAfter}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-tech text-sm font-bold text-[#444444]">—</div>
                    <div className="font-tech text-[10px] text-[#444444]">—</div>
                  </>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* 4. Share Card (PNG) Button */}
        <button
          id="avatar-share-card-btn"
          type="button"
          disabled={sharing}
          onClick={() => void handleShareCard()}
          className="touch-btn w-full h-12 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Share2 className="w-4 h-4" />
          <span>
            {sharing
              ? tr('Erstelle Share Card…', 'Generating Share Card…')
              : tr('Share Card (PNG)', 'Share Card (PNG)')}
          </span>
        </button>
      </div>

      {voiceModalOpen && (
        <LemurVoiceModal
          onClose={() => setVoiceModalOpen(false)}
          onNotify={onNotify}
        />
      )}

      {friendsSheetOpen && (
        <FriendsSheetModal
          friendsState={friendsState}
          displayName={buddyConfig.customDisplayName || displayName || ''}
          mySnapshot={userSnapshot}
          onUpdateFriends={(next) => {
            setFriendsState(next)
            setInspectedTarget(null)
          }}
          onUpdateDisplayName={(cleanName) => {
            setBuddyConfig((prev) => {
              const next = { ...prev, customDisplayName: cleanName }
              writeBuddyConfig(next)
              return next
            })
          }}
          onSelectStageFriend={selectStageFriend}
          onOpenLegacyPair={() => {
            setFriendsSheetOpen(false)
            setBuddyModalOpen(true)
          }}
          onNotify={onNotify}
          onClose={() => setFriendsSheetOpen(false)}
        />
      )}

      {buddyModalOpen && (
        <BuddyPairingModal
          config={buddyConfig}
          fallbackDisplayName={displayName ?? ''}
          mySnapshot={userSnapshot}
          onUpdateConfig={(next) => {
            setBuddyConfig(next)
            setInspectedTarget(null)
          }}
          onMockPactChange={() => setMockPactTick((n) => n + 1)}
          onNotify={onNotify}
          onClose={() => setBuddyModalOpen(false)}
        />
      )}
    </div>
  )
}
