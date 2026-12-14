import { Dumbbell, Flame, Minus, Plus, Share2, ShieldCheck, Utensils } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { AVATAR_LEVEL_META, type AvatarState } from '../types/avatar'
import type { WorkoutLog } from '../types/hypertrophy'
import type { FoodLogEntry } from '../types/nutrition'
import type { NutritionContextFlags } from '../types/personal'
import { computeWeekMetrics, getMondayOfWeek } from '../utils/avatarEngine'

interface AvatarViewProps {
  avatar: AvatarState
  workoutHistory: WorkoutLog[]
  foodLogs: FoodLogEntry[]
  dailyProteinTargetG: number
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
  foodLogs,
  dailyProteinTargetG,
  contextFlags,
  displayName,
  onUpdateGoals,
  onNotify,
}: AvatarViewProps) {
  const { lang, tr } = useLanguage()
  const [sharing, setSharing] = useState(false)
  const [nowMs] = useState(() => Date.now())

  const metrics = useMemo(() => {
    const now = new Date(nowMs)
    return computeWeekMetrics({
      weekMonday: getMondayOfWeek(now),
      avatar,
      workoutHistory,
      foodLogs,
      dailyProteinTargetG,
      contextFlags,
      now,
    })
  }, [avatar, workoutHistory, foodLogs, dailyProteinTargetG, contextFlags, nowMs])

  const meta = AVATAR_LEVEL_META[avatar.physiqueLevel]
  const levelTitle = lang === 'en' ? meta.titleEn : meta.titleDe
  const filledSegments = Math.min(20, Math.floor(metrics.totalScore / 5))

  const projectionText = useMemo(() => {
    const nextMeta = AVATAR_LEVEL_META[metrics.projectedLevel]
    const nextTitle = lang === 'en' ? nextMeta.titleEn : nextMeta.titleDe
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
    const recent = avatar.history.slice(0, 4)
    return Array.from({ length: 4 }, (_, idx) => recent[idx] ?? null)
  }, [avatar.history])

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
      ctx.fillText('HYPERTROPHY OS', 128, 123)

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
      const streakLabel = `${avatar.streakWeeks}W STREAK`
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
      ctx.fillText('WEEKLY SYNC SCORE', 96, scoreY)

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
      ctx.fillText('VOLUME SYNC', 124, tileY + 42)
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
      ctx.fillText('FOOD SYNC', tile2X + 28, tileY + 42)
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

      const filename = `hypertrophy-lvl${avatar.physiqueLevel}-${metrics.weekKey}.png`
      const file = new File([blob], filename, { type: 'image/png' })

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `HYPERTROPHY OS · LVL ${avatar.physiqueLevel}`,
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
            <h1 className="text-xl font-extrabold tracking-tight text-[#FFFFFF]">Avatar</h1>
            <p className="font-tech text-[11px] text-[#8E8E8E]">
              {metrics.weekKey} · {tr('Auto-Sync (Mo–So)', 'Auto-sync (Mon–Sun)')}
            </p>
          </div>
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
      </header>

      <div className="px-3.5 pt-4 space-y-4">
        {/* 1. Top Stage Card */}
        <section className="n-card overflow-hidden">
          <div className="relative n-dot-matrix bg-[#080808] pt-4 px-4 pb-3">
            {/* Top floating badges */}
            <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
              <span className="px-2.5 py-1 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[11px] font-bold tracking-wider">
                LVL {avatar.physiqueLevel} / 7
              </span>
              <div className="flex items-center gap-1.5">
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

            {/* Lemur Stage Artwork with Subtle 3.6s Idle Animation */}
            <div className="relative mx-auto w-full max-w-[300px] aspect-square rounded-3xl overflow-hidden bg-[#000000] border border-white/[0.1]">
              <img
                src={meta.imagePath}
                alt={`Lemur Avatar Level ${avatar.physiqueLevel} — ${levelTitle}`}
                className="w-full h-full object-cover lemur-idle select-none"
                draggable={false}
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#000000] via-[#000000]/55 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-3 px-4 flex items-end justify-between gap-2">
                <div>
                  <div className="font-tech text-[10px] uppercase tracking-[0.14em] text-[#9E9E9E]">
                    {tr('Physique-Status', 'Physique status')}
                  </div>
                  <div className="text-xl font-extrabold tracking-tight text-[#FFFFFF] leading-tight">
                    {levelTitle}
                  </div>
                </div>
                <div className="flex items-center gap-1 pb-1">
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
            </div>
          </div>
        </section>

        {/* 2. Auto-Sync Weekly Score Card */}
        <section className="n-card p-4 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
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
                ? 'LEVEL UP'
                : metrics.projectedOutcome === 'protected'
                  ? tr('GESCHÜTZT', 'PROTECTED')
                  : metrics.projectedOutcome === 'hold'
                    ? 'HOLD'
                    : tr('AUFBAU', 'BUILDING')}
            </span>
          </div>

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
                50 ({tr('Hold', 'Hold')})
              </span>
              <span className="absolute left-[80%] -translate-x-1/2 text-[#FFFFFF]">
                80 ({tr('Up', 'Up')})
              </span>
            </div>
          </div>

          <p className="text-xs text-[#9E9E9E] leading-relaxed">{projectionText}</p>

          {/* Two Side-by-Side Read-Only Sync Tiles */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            {/* Tile 1: VOLUME SYNC */}
            <div className="n-card-soft p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-tech text-[10px] text-[#8E8E8E]">
                  <Dumbbell className="w-3 h-3 text-[#FFFFFF]" />
                  <span>VOLUME SYNC</span>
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
                  +{metrics.ptsPerWorkout} {tr('Pkt/Workout', 'pts/workout')}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/[0.08]">
                <span className="text-[10px] text-[#8E8E8E]">{tr('Ziel', 'Goal')}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Workouts verringern', 'Decrease weekly gym goal')}
                    onClick={() =>
                      onUpdateGoals({ weeklyGymGoal: Math.max(1, avatar.weeklyGymGoal - 1) })
                    }
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-tech text-xs font-bold text-[#FFFFFF] w-4 text-center">
                    {avatar.weeklyGymGoal}
                  </span>
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Workouts erhöhen', 'Increase weekly gym goal')}
                    onClick={() =>
                      onUpdateGoals({ weeklyGymGoal: Math.min(7, avatar.weeklyGymGoal + 1) })
                    }
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>

            {/* Tile 2: FOOD SYNC */}
            <div className="n-card-soft p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-1">
                <span className="inline-flex items-center gap-1 font-tech text-[10px] text-[#8E8E8E]">
                  <Utensils className="w-3 h-3 text-[#FFFFFF]" />
                  <span>FOOD SYNC</span>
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
                  +{metrics.ptsPerFoodDay} {tr('Pkt/Hit-Tag', 'pts/hit day')}
                </div>
              </div>

              <div className="flex items-center justify-between gap-1 pt-1 border-t border-white/[0.08]">
                <span className="text-[10px] text-[#8E8E8E]">{tr('Ziel', 'Goal')}</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Food-Tage verringern', 'Decrease weekly food goal')}
                    onClick={() =>
                      onUpdateGoals({ weeklyFoodGoal: Math.max(1, avatar.weeklyFoodGoal - 1) })
                    }
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-tech text-xs font-bold text-[#FFFFFF] w-4 text-center">
                    {avatar.weeklyFoodGoal}
                  </span>
                  <button
                    type="button"
                    aria-label={tr('Wochenziel Food-Tage erhöhen', 'Increase weekly food goal')}
                    onClick={() =>
                      onUpdateGoals({ weeklyFoodGoal: Math.min(7, avatar.weeklyFoodGoal + 1) })
                    }
                    className="touch-btn w-6 h-6 rounded-full bg-[#242424] flex items-center justify-center text-[#FFFFFF]"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          <p className="text-[11px] text-[#6E6E6E] leading-relaxed">
            {tr(
              'Food-Hit = mind. 1 Mahlzeit geloggt & ≥ 90 % Protein-Ziel. Wochenwechsel & Level-Up laufen automatisch jeden Montag.',
              'Food Hit = at least 1 meal logged & ≥ 90% protein target. Week rollover & level updates run automatically every Monday.'
            )}
          </p>
        </section>

        {/* 3. Compact 4-Week History Strip */}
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
            {historySlots.map((entry, idx) => (
              <div
                key={entry ? entry.week : `empty-${idx}`}
                className="n-card-soft p-2.5 text-center space-y-1"
              >
                {entry ? (
                  <>
                    <div className="font-tech text-[10px] text-[#7D7D7D]">
                      {entry.week.split('-')[1] ?? entry.week}
                    </div>
                    <div
                      className={`font-tech text-sm font-bold ${
                        entry.score >= 80 ? 'text-[#D71921]' : 'text-[#FFFFFF]'
                      }`}
                    >
                      {entry.score}
                    </div>
                    <div className="font-tech text-[10px] text-[#A3A3A3]">
                      LVL {entry.levelAfter}
                    </div>
                  </>
                ) : (
                  <>
                    <div className="font-tech text-[10px] text-[#555555]">—</div>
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
    </div>
  )
}
