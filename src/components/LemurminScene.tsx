// ============================================================================
// HYPERTROPHY OS — LemurminScene (Layer 1 Dynamic Backdrop + Solo / 1v1 Buddy)
// Supports Day / Night / Storm dynamic pixel sky, Solo & 1v1 Buddy shared scene,
// compact monochrome status pills, and tap inspection popover.
// ============================================================================

import { Check, X, Zap } from 'lucide-react'
import { useLanguage } from '../i18n/LanguageContext'
import type { BuddySlot, GymPact, LemurminLiveSnapshot, SkyMode } from '../types/lemurmin'
import { formatRelativeSyncAge, translateLemurminStatusTag } from '../utils/lemurminLiveEngine'
import { playUiTick } from '../utils/soundEngine'
import { LemurminAnnoyanceOverlay } from './LemurminAnnoyanceOverlay'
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
  gymPact?: GymPact | null
  mySlot?: BuddySlot
  pactBusy?: boolean
  onSendGymRequest?: () => void
  onRespondGymRequest?: (accept: boolean) => void
  onCancelGymRequest?: () => void
  buddyBodyAnimClass?: string
  buddyAnnoyanceLevel?: number
  buddyPokePop?: { id: number; text: string } | null
  pokeStats?: {
    myToday: number
    myWeek: number
    buddyToday: number
    buddyWeek: number
    winnerBonus: number
    needsGymGoal?: boolean
  } | null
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
          className="absolute left-1/2 top-[28%] w-36 h-36 rounded-full mix-blend-screen lemur-sun-glow"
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
            ? 'top-[20%] left-1/2 -translate-x-1/2 w-6 h-6'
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
  gymPact = null,
  mySlot = 'a',
  pactBusy = false,
  onSendGymRequest,
  onRespondGymRequest,
  onCancelGymRequest,
  buddyBodyAnimClass = 'lemur-idle',
  buddyAnnoyanceLevel = 0,
  buddyPokePop = null,
  pokeStats = null,
  nowMs,
}: LemurminSceneProps) {
  const { lang, tr } = useLanguage()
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

            {/* Right: Buddy (flipped inward; tapping pokes/annoys their Lemurmin!) */}
            <button
              type="button"
              onClick={onTapBuddy}
              aria-label={tr('Buddy-Lemurmin nerven', 'Poke Buddy Lemurmin')}
              className="relative block w-full h-full cursor-pointer focus:outline-none"
            >
              <LemurminSprite
                snapshot={buddySnapshot}
                flipped
                compact
                bodyAnimClass={buddyBodyAnimClass}
              >
                <LemurminAnnoyanceOverlay
                  level={buddySnapshot.level}
                  annoyanceLevel={buddyAnnoyanceLevel}
                  compact
                />
              </LemurminSprite>
              {buddyPokePop && (
                <span
                  key={buddyPokePop.id}
                  aria-hidden="true"
                  className={`pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 z-30 max-w-[90%] truncate px-2.5 py-0.5 rounded-full bg-[#0B0B0B]/92 backdrop-blur-sm border font-tech text-[10px] font-bold text-[#FFFFFF] shadow-[0_2px_10px_rgba(0,0,0,0.9)] animate-pop ${
                    buddyAnnoyanceLevel >= 6 ? 'border-[#D71921]' : 'border-white/[0.25]'
                  }`}
                >
                  {buddyPokePop.text}
                </span>
              )}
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

            {/* Subtle 1v1 Pixel Scene Tie-In for Active Gym Pact */}
            {gymPact && gymPact.status === 'pending' && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-1.5 z-20 lemur-pixel-float ${
                  gymPact.initiatorSlot === mySlot ? 'left-2' : 'right-2'
                }`}
              >
                <div className="px-2 py-0.5 rounded-md bg-[#0B0B0B]/95 border border-[#FFFFFF] font-tech text-[9px] font-bold tracking-wider text-[#FFFFFF] shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
                  GYM?
                </div>
              </div>
            )}

            {gymPact && (gymPact.status === 'accepted' || gymPact.status === 'completed') && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-1.5 left-1/2 -translate-x-1/2 z-20"
              >
                <div
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border font-tech text-[9px] font-bold shadow-[0_2px_10px_rgba(0,0,0,0.9)] ${
                    gymPact.status === 'completed'
                      ? 'bg-[#0B0B0B]/95 border-[#FACC15] text-[#FACC15]'
                      : 'bg-[#0B0B0B]/90 border-white/[0.32] text-[#FFFFFF]'
                  }`}
                >
                  <Zap className="w-2.5 h-2.5 fill-current" />
                  <span>{gymPact.status === 'completed' ? `+${gymPact.bonusPoints}` : 'DUO'}</span>
                </div>
              </div>
            )}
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
                        snap.trainedToday ? 'bg-emerald-400' : 'bg-white/25'
                      }`}
                    />
                    <span className="text-xs font-bold text-[#FFFFFF] truncate">
                      {snap.displayName === 'You' ? tr('Du', 'You') : snap.displayName}
                    </span>
                  </div>
                  <span className="font-tech text-[10px] text-[#9E9E9E] shrink-0">
                    LVL {snap.level}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-1 mt-1 font-tech text-[10px] text-[#8E8E8E]">
                  <span className="truncate">
                    {translateLemurminStatusTag(snap.statusTag, snap.level, lang)}
                  </span>
                  <span className="text-[#CCCCCC] shrink-0">{snap.weeklyScore}/100</span>
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Compact 1v1 "Gym?" Duo Pact Bar (1v1 Mode Only — completely hidden in Solo) */}
      {isBuddyMode && onSendGymRequest && (() => {
        const myTrained = gymPact ? (mySlot === 'a' ? gymPact.slotATrained : gymPact.slotBTrained) : false
        const buddyTrained = gymPact ? (mySlot === 'a' ? gymPact.slotBTrained : gymPact.slotATrained) : false

        if (!gymPact) {
          // State 1: Idle
          return (
            <button
              id="gym-pact-send-btn"
              type="button"
              disabled={pactBusy}
              onClick={onSendGymRequest}
              className="touch-btn w-full h-9 px-3 rounded-2xl bg-[#101010] border border-white/[0.12] hover:border-white/[0.28] disabled:opacity-50 font-tech text-[11px] font-semibold text-[#E5E5E5] flex items-center justify-center gap-1.5 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" />
              <span className="truncate">
                {tr('Gym? · +10 Pkt Duo-Bonus', 'Gym? · +10 pts duo bonus')}
              </span>
            </button>
          )
        }

        if (gymPact.status === 'pending' && gymPact.initiatorSlot === mySlot) {
          // State 2: Pending (sent by you)
          return (
            <div
              id="gym-pact-sent-bar"
              className="rounded-2xl bg-[#101010] border border-white/[0.14] px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5 min-w-0 font-tech text-[11px] text-[#CCCCCC]">
                <Zap className="w-3.5 h-3.5 text-[#FFFFFF] shrink-0" />
                <span className="truncate">
                  {tr(
                    `Gym? an ${buddySnapshot.displayName} gesendet · Warte…`,
                    `Gym? sent to ${buddySnapshot.displayName} · Waiting…`
                  )}
                </span>
              </div>
              {onCancelGymRequest && (
                <button
                  type="button"
                  disabled={pactBusy}
                  onClick={onCancelGymRequest}
                  className="touch-btn font-tech text-[10px] text-[#8E8E8E] hover:text-[#FFFFFF] shrink-0 px-1.5 py-0.5"
                >
                  {tr('Abbrechen', 'Cancel')}
                </button>
              )}
            </div>
          )
        }

        if (gymPact.status === 'pending') {
          // State 3: Pending (received from Buddy)
          return (
            <div
              id="gym-pact-received-bar"
              className="rounded-2xl bg-[#141414] border border-[#FFFFFF] px-3 py-2 flex items-center justify-between gap-2 animate-pop"
            >
              <div className="flex items-center gap-1.5 min-w-0 font-tech text-[11px] font-bold text-[#FFFFFF]">
                <Zap className="w-3.5 h-3.5 text-[#FACC15] shrink-0 fill-current" />
                <span className="truncate">
                  {buddySnapshot.displayName}: &quot;{tr('Gym?', 'Gym?')}&quot; (+
                  {gymPact.bonusPoints} {tr('Pkt', 'pts')})
                </span>
              </div>
              {onRespondGymRequest && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={pactBusy}
                    onClick={() => onRespondGymRequest(true)}
                    className="touch-btn h-7 px-2.5 rounded-full bg-[#FFFFFF] text-[#000000] font-tech text-[10px] font-bold disabled:opacity-50"
                  >
                    {tr('Annehmen', 'Accept')}
                  </button>
                  <button
                    type="button"
                    disabled={pactBusy}
                    onClick={() => onRespondGymRequest(false)}
                    aria-label={tr('Ablehnen', 'Pass')}
                    className="touch-btn w-7 h-7 rounded-full bg-[#1C1C1C] border border-white/[0.16] text-[#9E9E9E] hover:text-[#FFFFFF] flex items-center justify-center disabled:opacity-50"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )
        }

        if (gymPact.status === 'accepted') {
          // State 4: Accepted (in progress today)
          return (
            <div
              id="gym-pact-accepted-bar"
              className="rounded-2xl bg-[#121212] border border-white/[0.2] px-3 py-2 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-1.5 min-w-0 font-tech text-[10px] font-bold text-[#FFFFFF]">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {tr('Duo Gym Pact', 'Duo Gym Pact')} · +{gymPact.bonusPoints}{' '}
                  {tr('Pkt', 'pts')}
                </span>
              </div>
              <div className="flex items-center gap-2 font-tech text-[10px] shrink-0">
                <span className={myTrained ? 'text-[#FFFFFF] font-bold' : 'text-[#7D7D7D]'}>
                  {tr('Du', 'You')} {myTrained ? '✓' : '○'}
                </span>
                <span className="text-white/20">·</span>
                <span
                  className={`max-w-[82px] truncate ${
                    buddyTrained ? 'text-[#FFFFFF] font-bold' : 'text-[#7D7D7D]'
                  }`}
                >
                  {buddySnapshot.displayName} {buddyTrained ? '✓' : '○'}
                </span>
              </div>
            </div>
          )
        }

        // State 5: Completed today
        return (
          <div
            id="gym-pact-completed-bar"
            className="rounded-2xl bg-[#151515] border border-[#FACC15]/55 px-3 py-2 flex items-center justify-between gap-2"
          >
            <div className="flex items-center gap-1.5 min-w-0 font-tech text-[11px] font-bold text-[#FFFFFF]">
              <Check className="w-3.5 h-3.5 text-[#FACC15] shrink-0" strokeWidth={2.8} />
              <span className="truncate">
                {tr('Duo Gym erledigt', 'Duo Gym Done')} · +{gymPact.bonusPoints}{' '}
                {tr('Pkt', 'pts')} ✓
              </span>
            </div>
            <span className="font-tech text-[10px] text-[#FACC15] font-bold shrink-0">
              {tr('Aktiv', 'Synced')}
            </span>
          </div>
        )
      })()}

      {/* Compact 1v1 Poke Battle Bar (whoever annoys the other more this week wins +5 pts) */}
      {isBuddyMode && pokeStats && (
        <div
          id="lemur-poke-battle-bar"
          className="rounded-2xl bg-[#0F0F0F] border border-white/[0.1] px-3 py-2 flex items-center justify-between gap-2"
        >
          <span className="font-tech text-[10px] text-[#B8B8B8] truncate min-w-0">
            {pokeStats.buddyToday > 0
              ? tr(
                  `${buddySnapshot.displayName} nervte dich ${pokeStats.buddyToday}× heute`,
                  `${buddySnapshot.displayName} poked you ${pokeStats.buddyToday}× today`
                )
              : pokeStats.myToday > 0
                ? tr(
                    `Du hast ${buddySnapshot.displayName} ${pokeStats.myToday}× genervt`,
                    `You poked ${buddySnapshot.displayName} ${pokeStats.myToday}× today`
                  )
                : tr(
                    `Tippe auf ${buddySnapshot.displayName} zum Nerven (+5 Pkt)`,
                    `Tap ${buddySnapshot.displayName} to poke (+5 pts/wk)`
                  )}
          </span>
          <div className="flex items-center gap-1.5 font-tech text-[10px] shrink-0">
            <span
              className={
                pokeStats.myWeek > pokeStats.buddyWeek
                  ? 'text-[#FFFFFF] font-bold'
                  : 'text-[#8E8E8E]'
              }
            >
              {tr('Du', 'You')} {pokeStats.myWeek}
            </span>
            <span className="text-white/20">:</span>
            <span
              className={
                pokeStats.buddyWeek > pokeStats.myWeek
                  ? 'text-[#D71921] font-bold'
                  : 'text-[#8E8E8E]'
              }
            >
              {pokeStats.buddyWeek}
            </span>
            {pokeStats.winnerBonus > 0 ? (
              <span className="px-1.5 py-0.5 rounded-full bg-[#FFFFFF] text-[#000000] text-[9px] font-bold">
                +{pokeStats.winnerBonus}
              </span>
            ) : pokeStats.needsGymGoal ? (
              <span
                title={tr('Erst Gym-Goal erfüllen für +5 Pkt', 'Meet weekly gym goal for +5 pts')}
                className="px-1.5 py-0.5 rounded-full bg-[#1C1C1C] border border-white/[0.16] text-[#8E8E8E] text-[9px]"
              >
                {tr('Gym offen', 'Gym req.')}
              </span>
            ) : null}
          </div>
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
                {inspectedSnapshot.displayName === 'You'
                  ? tr('Du', 'You')
                  : inspectedSnapshot.displayName}{' '}
                · LVL {inspectedSnapshot.level}
              </span>
              {inspectedTarget === 'buddy' && (
                <span className="font-tech text-[10px] text-[#7D7D7D] shrink-0">
                  · {tr('synced', 'synced')}{' '}
                  {formatRelativeSyncAge(inspectedSnapshot.updatedAt, nowMs, lang)}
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
            {translateLemurminStatusTag(inspectedSnapshot.statusTag, inspectedSnapshot.level, lang)}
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
