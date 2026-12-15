// ============================================================================
// HYPERTROPHY OS — LemurminSprite (Layers 2, 3, 4)
// Layer 2: Existing Level 1–7 Lemurmin artwork (image-rendering: pixelated)
// Layer 3: Crisp inline pixel-art prop overlays (shaker, dumbbell, sweat)
// Layer 4: Unflipped pixel emote bubble (!, #, pump flame) with 2-step float
// ============================================================================

import { AVATAR_LEVEL_META } from '../types/avatar'
import type { EmoteType, LemurminLiveSnapshot, PropType } from '../types/lemurmin'
import { ACCESSORY_THEME_RGB, isTallHeadAccessory } from '../utils/lemurminAccessories'
import { LemurminAccessoryOverlay } from './LemurminAccessoryOverlay'

interface LemurminSpriteProps {
  snapshot: LemurminLiveSnapshot
  /** Mirror base sprite + props horizontally (Buddy on right facing inward) */
  flipped?: boolean
  /** Compact mode when rendering 2 avatars side-by-side in 1v1 Buddy scene */
  compact?: boolean
  /** Animation class for base sprite (e.g. lemur-idle, lemur-boop, lemur-shake-*) */
  bodyAnimClass?: string
  /** Optional extra overlays (e.g. Solo tap escalation facial expressions) */
  children?: React.ReactNode
}

function PixelPropOverlay({ prop, compact }: { prop: PropType; compact: boolean }) {
  if (prop === 'shaker') {
    return (
      <svg
        viewBox="0 0 12 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pointer-events-none absolute pixel-art drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)] ${
          compact ? 'right-[10%] bottom-[22%] w-5 h-7' : 'right-[24%] bottom-[22%] w-6 h-8'
        }`}
      >
        {/* Pixel Protein Shaker Bottle */}
        <rect x="4" y="0" width="4" height="2" fill="#D71921" />
        <rect x="2" y="2" width="8" height="2" fill="#FFFFFF" />
        <rect x="2" y="4" width="8" height="10" fill="#1C1C1C" />
        <rect x="3" y="4" width="6" height="9" fill="#E5E5E5" />
        <rect x="3" y="8" width="6" height="5" fill="#D71921" />
        <rect x="4" y="5" width="1" height="6" fill="#FFFFFF" opacity="0.7" />
        <rect x="2" y="14" width="8" height="2" fill="#111111" />
      </svg>
    )
  }

  if (prop === 'dumbbell') {
    return (
      <svg
        viewBox="0 0 18 10"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pointer-events-none absolute pixel-art drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)] ${
          compact ? 'left-[8%] bottom-[7%] w-7 h-4' : 'left-[22%] bottom-[8%] w-9 h-5'
        }`}
      >
        {/* Pixel Hex Dumbbell resting on grass */}
        <rect x="1" y="2" width="3" height="6" fill="#2A2A2A" />
        <rect x="0" y="3" width="1" height="4" fill="#111111" />
        <rect x="4" y="1" width="2" height="8" fill="#525252" />
        <rect x="6" y="4" width="6" height="2" fill="#D4D4D4" />
        <rect x="12" y="1" width="2" height="8" fill="#525252" />
        <rect x="14" y="2" width="3" height="6" fill="#2A2A2A" />
        <rect x="17" y="3" width="1" height="4" fill="#111111" />
        <rect x="2" y="3" width="1" height="2" fill="#8E8E8E" />
        <rect x="15" y="3" width="1" height="2" fill="#8E8E8E" />
      </svg>
    )
  }

  // 'sweat' / sparkle droplets near shoulders
  return (
    <svg
      viewBox="0 0 24 14"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pointer-events-none absolute pixel-art lemur-pixel-float ${
        compact ? 'left-[14%] top-[28%] w-8 h-5' : 'left-[30%] top-[26%] w-10 h-6'
      }`}
    >
      {/* Left sweat droplet */}
      <rect x="2" y="2" width="2" height="2" fill="#7DD3FC" />
      <rect x="1" y="4" width="4" height="3" fill="#38BDF8" />
      <rect x="2" y="5" width="1" height="1" fill="#FFFFFF" />
      {/* Right pump sparkle */}
      <rect x="18" y="1" width="2" height="6" fill="#FFFFFF" />
      <rect x="16" y="3" width="6" height="2" fill="#FFFFFF" />
      <rect x="18" y="3" width="2" height="2" fill="#FFE380" />
    </svg>
  )
}

function PixelEmoteBubble({
  emote,
  compact,
  tallAccessory,
}: {
  emote: EmoteType
  compact: boolean
  tallAccessory: boolean
}) {
  if (emote === 'none') return null

  const positionClass = compact
    ? tallAccessory
      ? 'top-[2%] left-[76%] -translate-x-1/2'
      : 'top-[4%] left-[72%] -translate-x-1/2'
    : tallAccessory
      ? 'top-[2%] left-[63%] -translate-x-1/2'
      : 'top-[6%] left-[60%] -translate-x-1/2'

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute z-20 lemur-pixel-float ${positionClass}`}
    >
      <svg
        viewBox="0 0 20 18"
        shapeRendering="crispEdges"
        className={`pixel-art drop-shadow-[0_3px_6px_rgba(0,0,0,0.85)] ${
          compact ? 'w-7 h-6' : 'w-9 h-8'
        }`}
      >
        {/* Crisp pixel speech bubble frame */}
        <rect x="2" y="0" width="16" height="1" fill="#FFFFFF" />
        <rect x="1" y="1" width="1" height="1" fill="#FFFFFF" />
        <rect x="18" y="1" width="1" height="1" fill="#FFFFFF" />
        <rect x="0" y="2" width="1" height="10" fill="#FFFFFF" />
        <rect x="19" y="2" width="1" height="10" fill="#FFFFFF" />
        <rect x="1" y="12" width="1" height="1" fill="#FFFFFF" />
        <rect x="18" y="12" width="1" height="1" fill="#FFFFFF" />
        <rect x="2" y="13" width="5" height="1" fill="#FFFFFF" />
        <rect x="11" y="13" width="7" height="1" fill="#FFFFFF" />
        {/* Bubble fill */}
        <rect x="1" y="2" width="18" height="10" fill="#0B0B0B" />
        <rect x="2" y="1" width="16" height="12" fill="#0B0B0B" />
        {/* Bubble tail */}
        <rect x="7" y="13" width="4" height="2" fill="#0B0B0B" />
        <rect x="6" y="14" width="1" height="2" fill="#FFFFFF" />
        <rect x="10" y="14" width="1" height="1" fill="#FFFFFF" />
        <rect x="7" y="15" width="3" height="1" fill="#FFFFFF" />
        <rect x="6" y="16" width="2" height="1" fill="#FFFFFF" />

        {emote === 'alert' && (
          <>
            {/* Crisp red pixel ! */}
            <rect x="9" y="3" width="2" height="5" fill="#D71921" />
            <rect x="9" y="9" width="2" height="2" fill="#D71921" />
          </>
        )}

        {emote === 'annoyed' && (
          <>
            {/* Crisp red pixel # */}
            <rect x="7" y="3" width="1" height="8" fill="#D71921" />
            <rect x="12" y="3" width="1" height="8" fill="#D71921" />
            <rect x="5" y="5" width="10" height="1" fill="#D71921" />
            <rect x="5" y="8" width="10" height="1" fill="#D71921" />
          </>
        )}

        {emote === 'pump' && (
          <>
            {/* Crisp pixel flame / pump spark */}
            <rect x="9" y="2" width="2" height="2" fill="#FFE380" />
            <rect x="8" y="4" width="4" height="3" fill="#FF8C24" />
            <rect x="7" y="6" width="6" height="4" fill="#D71921" />
            <rect x="9" y="7" width="2" height="3" fill="#FFE380" />
            <rect x="8" y="10" width="4" height="1" fill="#D71921" />
          </>
        )}
      </svg>
    </div>
  )
}

export function LemurminSprite({
  snapshot,
  flipped = false,
  compact = false,
  bodyAnimClass = 'lemur-idle',
  children,
}: LemurminSpriteProps) {
  const meta = AVATAR_LEVEL_META[snapshot.level]
  const accessory = snapshot.accessory ?? 'none'
  const tallAccessory = isTallHeadAccessory(accessory)
  const themeRgb = ACCESSORY_THEME_RGB[accessory]

  return (
    <div className="relative w-full h-full overflow-hidden select-none">
      {/* Flipped wrapper for Layer 2 (Base Sprite + Head Accessory) + Layer 3 (Props) */}
      <div
        className="relative w-full h-full"
        style={flipped ? { transform: 'scaleX(-1)' } : undefined}
      >
        {/* Layer 2: Base Level 1–7 Artwork + Head Accessory moving in lockstep */}
        <div className={`relative w-full h-full ${bodyAnimClass}`}>
          <img
            src={meta.imagePath}
            alt={`${snapshot.displayName} — Lemurmin Level ${snapshot.level}`}
            className="w-full h-full object-cover pixel-art"
            draggable={false}
          />
          <LemurminAccessoryOverlay
            level={snapshot.level}
            accessory={accessory}
            compact={compact}
          />
        </div>

        {/* Layer 3: Stackable Pixel Prop Overlays */}
        {snapshot.props.map((prop) => (
          <PixelPropOverlay key={prop} prop={prop} compact={compact} />
        ))}

        {/* Optional Solo tap overlays */}
        {children}
      </div>

      {/* Subtle ~5% sky tint in the accessory's signature base color (fades out before grass) */}
      {themeRgb && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[78%] z-[8] transition-all duration-300"
          style={{
            background: `linear-gradient(180deg, rgba(${themeRgb}, 0.085) 0%, rgba(${themeRgb}, 0.05) 68%, rgba(${themeRgb}, 0) 100%)`,
          }}
        />
      )}

      {/* Layer 4: Unflipped Pixel Emote Bubble (always readable, clear of tall hats) */}
      <PixelEmoteBubble
        emote={snapshot.emote}
        compact={compact}
        tallAccessory={tallAccessory}
      />
    </div>
  )
}
