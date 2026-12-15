// ============================================================================
// HYPERTROPHY OS — LemurminScene (Layer 1 Dynamic Backdrop + Solo / 1v1 Buddy)
// Supports Day / Night / Storm dynamic pixel sky, Solo & 1v1 Buddy shared scene,
// compact monochrome status pills, and tap inspection popover.
// ============================================================================

import { X } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import type { LemurminLiveSnapshot, SkyMode } from '../types/lemurmin'
import { formatRelativeSyncAge } from '../utils/lemurminLiveEngine'
import { playUiTick } from '../utils/soundEngine'
import { LemurminSprite } from './LemurminSprite'

interface LemurminSceneProps {
  userSnapshot: LemurminLiveSnapshot
  buddySnapshot: LemurminLiveSnapshot | null
  userBodyAnimClass: string
  userStageBorderClass: string
  /** Extra Solo-mode overlays (tail sway, tap escalation brows, hearts, bubble) */
  userExtraOverlays?: React.ReactNode
  inspectedTarget: 'user' | 'buddy' | null
  onTapUser: () => void
  onTapBuddy: () => void
  onSelectInspect: (target: 'user' | 'buddy' | null) => void
  nowMs: number
}

function DynamicSkyOverlay({
  skyMode,
  isBuddyMode,
}: {
  skyMode: SkyMode
  isBuddyMode: boolean
}) {
  if (skyMode === 'night') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {/* Subtle night tint over sky upper half */}
        <div
          className="absolute inset-x-0 top-0 h-[58%]"
          style={{
            background:
              'linear-gradient(180deg, rgba(6,10,24,0.68) 0%, rgba(8,12,26,0.34) 65%, rgba(0,0,0,0) 100%)',
          }}
        />
        {/* Crisp pixel crescent moon (centered in 1v1, upper-right in Solo) */}
        <svg
          viewBox="0 0 12 12"
          shapeRendering="crispEdges"
          className={`absolute w-6 h-6 pixel-art drop-shadow-[0_0_8px_rgba(255,255,255,0.45)] ${
            isBuddyMode ? 'top-[9%] left-1/2 -translate-x-1/2' : 'top-[10%] right-[10%]'
          }`}
        >
          <rect x="4" y="1" width="4" height="1" fill="#F5F5F5" />
          <rect x="2" y="2" width="4" height="2" fill="#F5F5F5" />
          <rect x="1" y="4" width="3" height="4" fill="#F5F5F5" />
          <rect x="2" y="8" width="4" height="2" fill="#F5F5F5" />
          <rect x="4" y="10" width="5" height="1" fill="#F5F5F5" />
          <rect x="8" y="9" width="2" height="1" fill="#D4D4D4" />
        </svg>
        {/* Twinkling pixel stars */}
        {[
          { left: '12%', top: '14%', delay: '0s' },
          { left: '26%', top: '22%', delay: '0.9s' },
          { left: '44%', top: '11%', delay: '1.6s' },
          { left: '66%', top: '18%', delay: '0.4s' },
          { left: '78%', top: '26%', delay: '1.2s' },
        ].map((st) => (
          <span
            key={`${st.left}-${st.top}`}
            className="absolute w-[3px] h-[3px] bg-[#FFFFFF] lemur-star-twinkle"
            style={{ left: st.left, top: st.top, animationDelay: st.delay }}
          />
        ))}
      </div>
    )
  }

  if (skyMode === 'storm') {
    return (
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {/* Stormy dark sky vignette */}
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(10,10,14,0.72) 0%, rgba(16,16,20,0.28) 55%, rgba(0,0,0,0.18) 100%)',
          }}
        />
        {/* Crisp dark pixel storm clouds */}
        <svg
          viewBox="0 0 28 10"
          shapeRendering="crispEdges"
          className="absolute top-[7%] left-[8%] w-16 h-6 pixel-art opacity-90"
        >
          <rect x="6" y="1" width="10" height="2" fill="#3A3A40" />
          <rect x="3" y="3" width="18" height="3" fill="#2A2A30" />
          <rect x="1" y="6" width="24" height="3" fill="#1C1C22" />
          <rect x="13" y="8" width="2" height="2" fill="#D71921" />
        </svg>
        <svg
          viewBox="0 0 24 9"
          shapeRendering="crispEdges"
          className="absolute top-[9%] right-[9%] w-14 h-5 pixel-art opacity-85"
        >
          <rect x="5" y="1" width="10" height="2" fill="#3A3A40" />
          <rect x="2" y="3" width="17" height="3" fill="#26262C" />
          <rect x="0" y="6" width="22" height="2" fill="#18181E" />
        </svg>
        {/* Falling pixel rain */}
        {['16%', '32%', '48%', '64%', '82%'].map((left, i) => (
          <span
            key={left}
            className="lemur-rain absolute top-[18%] w-[2px] h-3 bg-[#A8B8CC]/70"
            style={{ left, animationDelay: `${i * 0.35}s`, animationDuration: '1.3s' }}
          />
        ))}
      </div>
    )
  }

  // 'day' — corner sun in Solo, centered radiant sun unifying the 1v1 arena
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {isBuddyMode && (
        <div
          className="absolute left-1/2 top-[22%] w-36 h-36 rounded-full mix-blend-screen lemur-sun-glow"
          style={{
            background:
              'radial-gradient(circle, rgba(255,228,130,0.48) 0%, rgba(255,196,70,0.18) 44%, rgba(255,196,70,0) 74%)',
          }}
        />
      )}
      <svg
        viewBox="0 0 12 12"
        shapeRendering="crispEdges"
        className={`absolute pixel-art opacity-95 drop-shadow-[0_0_12px_rgba(255,227,128,0.65)] ${
          isBuddyMode
            ? 'top-[9%] left-1/2 -translate-x-1/2 w-7 h-7'
            : 'top-[9%] right-[9%] w-6 h-6'
        }`}
      >
        <rect x="5" y="0" width="2" height="2" fill="#FFE380" />
        <rect x="5" y="10" width="2" height="2" fill="#FFE380" />
        <rect x="0" y="5" width="2" height="2" fill="#FFE380" />
        <rect x="10" y="5" width="2" height="2" fill="#FFE380" />
        <rect x="3" y="3" width="6" height="6" fill="#FFD166" />
        <rect x="4" y="4" width="4" height="4" fill="#FFF2B2" />
      </svg>
    </div>
  )
}

export function LemurminScene({
  userSnapshot,
  buddySnapshot,
  userBodyAnimClass,
  userStageBorderClass,
  userExtraOverlays,
  inspectedTarget,
  onTapUser,
  onTapBuddy,
  onSelectInspect,
  nowMs,
}: LemurminSceneProps) {
  const { tr } = useLanguage()
  const isBuddyMode = buddySnapshot !== null
  // Shared sky: storm takes priority if either avatar is in storm, else user's local sky
  const effectiveSky: SkyMode =
    userSnapshot.skyMode === 'storm' || buddySnapshot?.skyMode === 'storm'
      ? 'storm'
      : userSnapshot.skyMode

  const inspectedSnapshot =
    inspectedTarget === 'buddy' && buddySnapshot
      ? buddySnapshot
      : inspectedTarget === 'user'
        ? userSnapshot
        : null

  const formatPropLabel = (p: LemurminLiveSnapshot['props'][number]) => {
    if (p === 'shaker') return tr('Shaker (3+ Tage Protein)', 'Shaker (3+d Protein)')
    if (p === 'dumbbell') return tr('Hantel (Crunchtime)', 'Dumbbell (Crunchtime)')
    return tr('Pump / Schweiß (Heute trainiert)', 'Pump / Sweat (Trained today)')
  }

  const formatDebuffLabel = (d: LemurminLiveSnapshot['debuffs'][number]) => {
    if (d === 'no_legs_10d') return tr('Keine Beine (10T)', 'No Legs (10d)')
    return tr('Kein Rücken (10T)', 'No Back (10d)')
  }

  const getMoodReason = (snap: LemurminLiveSnapshot) => {
    if (snap.emote === 'alert') {
      return tr(
        'Wochenende ab 16 Uhr & unter 50 Punkten — Crunchtime!',
        'Weekend >= 16:00 & under 50 pts — Crunchtime!'
      )
    }
    if (snap.emote === 'annoyed') {
      return tr(
        'Ungleichgewicht erkannt: Mind. 2 Workouts in 10 Tagen ohne Quads/Rücken.',
        'Imbalance detected: 2+ workouts in 10d with 0 direct quad/back sets.'
      )
    }
    if (snap.emote === 'pump') {
      return tr(
        'Mindestens 1 Workout heute geloggt — frischer Pump aktiv.',
        'At least 1 workout logged today — fresh pump active.'
      )
    }
    if (snap.props.includes('shaker')) {
      return tr(
        '3+ Food-Hit-Tage in Folge — Protein-Streak aktiv.',
        '3+ consecutive Food Hit days — Protein Streak active.'
      )
    }
    return tr('Entspannter Basis-Zustand.', 'Steady idle physique state.')
  }

  return (
    <div className="space-y-2.5">
      {/* Shared 4-Layer 16:9 Pixel Stage */}
      <div
        className={`relative w-full aspect-video rounded-2xl overflow-hidden bg-[#000000] border transition-all duration-300 ${userStageBorderClass}`}
      >
        {/* Layer 1: Dynamic Sky Backdrop Overlay */}
        <DynamicSkyOverlay skyMode={effectiveSky} isBuddyMode={isBuddyMode} />

        {!isBuddyMode ? (
          /* SOLO MODE: User centered */
          <button
            type="button"
            onClick={onTapUser}
            aria-label={tr('Lemurmin antippen', 'Tap Lemurmin')}
            className="relative block w-full h-full cursor-pointer focus:outline-none text-left"
          >
            <LemurminSprite snapshot={userSnapshot} bodyAnimClass={userBodyAnimClass}>
              {userExtraOverlays}
            </LemurminSprite>
          </button>
        ) : (
          /* 1v1 BUDDY LINKED MODE: User (Left) + Mirrored Buddy (Right) */
          <div className="relative w-full h-full grid grid-cols-2">
            {/* Left: User */}
            <button
              type="button"
              onClick={onTapUser}
              aria-label={tr('Deinen Lemurmin antippen', 'Tap your Lemurmin')}
              className="relative block w-full h-full cursor-pointer focus:outline-none"
            >
              <LemurminSprite
                snapshot={userSnapshot}
                compact
                bodyAnimClass={userBodyAnimClass}
              />
            </button>

            {/* Right: Buddy (flipped inward; emote stays unflipped!) */}
            <button
              type="button"
              onClick={onTapBuddy}
              aria-label={tr('Buddy-Lemurmin inspizieren', 'Inspect Buddy Lemurmin')}
              className="relative block w-full h-full cursor-pointer focus:outline-none"
            >
              <LemurminSprite snapshot={buddySnapshot} flipped compact />
            </button>

            {/* Soft center sky seam blend so the two halves read as one shared arena */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-10 z-[9]"
              style={{
                background:
                  'linear-gradient(90deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.42) 50%, rgba(0,0,0,0) 100%)',
                maskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 96%)',
                WebkitMaskImage: 'linear-gradient(180deg, #000 0%, #000 72%, transparent 96%)',
              }}
            />
          </div>
        )}
      </div>

      {/* Buddy Mode: Two Compact Monochrome Status Pills Side by Side */}
      {isBuddyMode && (
        <div className="grid grid-cols-2 gap-2">
          {[
            { key: 'user' as const, snap: userSnapshot },
            { key: 'buddy' as const, snap: buddySnapshot },
          ].map(({ key, snap }) => {
            const selected = inspectedTarget === key
            return (
              <button
                key={key}
                type="button"
                onClick={() => {
                  playUiTick()
                  onSelectInspect(selected ? null : key)
                }}
                className={`touch-btn px-2.5 py-2 rounded-2xl border text-left transition-colors min-w-0 ${
                  selected
                    ? 'bg-[#1A1A1A] border-white/[0.35]'
                    : 'bg-[#101010] border-white/[0.1]'
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        snap.activeToday ? 'bg-emerald-400' : 'bg-white/25'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#FFFFFF] truncate">
                      {snap.displayName}
                    </span>
                  </div>
                  <span className="font-tech text-[10px] text-[#9E9E9E] shrink-0">
                    LVL {snap.level}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-1 font-tech text-[10px] text-[#8E8E8E]">
                  <span className="truncate">{snap.statusTag}</span>
                  <span className="text-[#CCCCCC] shrink-0">{snap.weeklyScore}/100</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Inline Tap Inspection Popover (Buffs, Debuffs, Mood Reason & Sync Age) */}
      {inspectedSnapshot && (
        <div className="rounded-2xl bg-[#101010] border border-white/[0.16] p-3 space-y-2 animate-pop">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  inspectedSnapshot.activeToday ? 'bg-emerald-400' : 'bg-white/25'
                }`}
              />
              <span className="text-xs font-bold text-[#FFFFFF] truncate">
                {inspectedSnapshot.displayName} · LVL {inspectedSnapshot.level}
              </span>
              {inspectedTarget === 'buddy' && (
                <span className="font-tech text-[10px] text-[#7D7D7D] shrink-0">
                  · {tr('synced', 'synced')}{' '}
                  {formatRelativeSyncAge(inspectedSnapshot.updatedAt, nowMs)}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectInspect(null)}
              aria-label={tr('Schließen', 'Close')}
              className="text-[#8E8E8E] hover:text-[#FFFFFF] shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="font-tech text-[11px] text-[#FFFFFF]">
            {inspectedSnapshot.statusTag}
          </div>

          <p className="text-[11px] text-[#9E9E9E] leading-relaxed">
            {getMoodReason(inspectedSnapshot)}
          </p>

          {(inspectedSnapshot.props.length > 0 || inspectedSnapshot.debuffs.length > 0) && (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {inspectedSnapshot.props.map((p) => (
                <span
                  key={p}
                  className="px-2 py-0.5 rounded-full bg-white/[0.1] font-tech text-[10px] text-[#E5E5E5]"
                >
                  + {formatPropLabel(p)}
                </span>
              ))}
              {inspectedSnapshot.debuffs.map((d) => (
                <span
                  key={d}
                  className="px-2 py-0.5 rounded-full bg-[#D71921]/20 border border-[#D71921]/45 font-tech text-[10px] text-[#FF9EA3]"
                >
                  − {formatDebuffLabel(d)}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
