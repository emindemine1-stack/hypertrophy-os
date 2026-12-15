// ============================================================================
// HYPERTROPHY OS — LemurminAccessoryOverlay
// Crisp integer-grid inline pixel-SVGs (shape-rendering="crispEdges") for
// the 1 Head Accessory slot. Scales identically in Solo (16:9) & 1v1 (8:9).
// ============================================================================

import type { AvatarPhysiqueLevel } from '../types/avatar'
import type { LemurminAccessory } from '../types/lemurmin'
import { ACCESSORY_ANCHORS } from '../utils/lemurminAccessories'

interface AccessoryPlacement {
  dx: number
  dy: number
  widthScale: number
}

const ACCESSORY_PLACEMENT: Record<Exclude<LemurminAccessory, 'none'>, AccessoryPlacement> = {
  shades: { dx: 0, dy: -2.6, widthScale: 1.14 },
  headband: { dx: 0.5, dy: -10.6, widthScale: 1.06 },
  beanie: { dx: 0, dy: -20.5, widthScale: 0.94 },
  headphones: { dx: 0, dy: -16.8, widthScale: 1.44 },
  crown: { dx: 0, dy: -19.2, widthScale: 0.78 },
  cap: { dx: -0.4, dy: -16.5, widthScale: 1.1 },
  cowboy: { dx: 0, dy: -19.4, widthScale: 1.45 },
  wizard: { dx: 0, dy: -23.3, widthScale: 0.95 },
  halo: { dx: 0, dy: -17, widthScale: 0.8 },
  ninja: { dx: 0.5, dy: -10.6, widthScale: 1.06 },
  party: { dx: 0, dy: -23.3, widthScale: 0.5 },
}

export function LemurminAccessoryIcon({
  accessory,
  className = 'w-8 h-6',
}: {
  accessory: LemurminAccessory
  className?: string
}) {
  if (accessory === 'none') {
    return (
      <svg
        viewBox="0 0 16 12"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="4" y="2" width="8" height="1" fill="#7D7D7D" />
        <rect x="4" y="9" width="8" height="1" fill="#7D7D7D" />
        <rect x="3" y="3" width="1" height="6" fill="#7D7D7D" />
        <rect x="12" y="3" width="1" height="6" fill="#7D7D7D" />
        <rect x="5" y="7" width="2" height="1" fill="#A3A3A3" />
        <rect x="7" y="5" width="2" height="2" fill="#A3A3A3" />
        <rect x="9" y="4" width="2" height="1" fill="#A3A3A3" />
      </svg>
    )
  }

  if (accessory === 'shades') {
    return (
      <svg
        viewBox="0 0 22 9"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        {/* Top frame & bridge */}
        <rect x="0" y="1" width="22" height="2" fill="#0B0B0B" />
        {/* Left lens */}
        <rect x="2" y="2" width="7" height="5" fill="#141414" />
        <rect x="3" y="7" width="5" height="1" fill="#0B0B0B" />
        {/* Right lens */}
        <rect x="13" y="2" width="7" height="5" fill="#141414" />
        <rect x="14" y="7" width="5" height="1" fill="#0B0B0B" />
        {/* Crisp frame border */}
        <rect x="1" y="2" width="1" height="5" fill="#2A2A2A" />
        <rect x="9" y="2" width="1" height="5" fill="#2A2A2A" />
        <rect x="12" y="2" width="1" height="5" fill="#2A2A2A" />
        <rect x="20" y="2" width="1" height="5" fill="#2A2A2A" />
        <rect x="2" y="1" width="18" height="1" fill="#3A3A3A" />
        {/* Diagonal white pixel glints */}
        <rect x="3" y="3" width="2" height="1" fill="#FFFFFF" />
        <rect x="4" y="4" width="2" height="1" fill="#E5E5E5" />
        <rect x="14" y="3" width="2" height="1" fill="#FFFFFF" />
        <rect x="15" y="4" width="2" height="1" fill="#E5E5E5" />
      </svg>
    )
  }

  if (accessory === 'headband') {
    return (
      <svg
        viewBox="0 0 24 8"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        {/* Athletic red forehead band */}
        <rect x="1" y="2" width="18" height="4" fill="#D71921" />
        <rect x="1" y="2" width="18" height="1" fill="#F03E45" />
        <rect x="1" y="5" width="18" height="1" fill="#991117" />
        {/* Subtle white center stripe */}
        <rect x="8" y="3" width="4" height="1" fill="#FFFFFF" />
        {/* Side knot & two trailing tails */}
        <rect x="19" y="3" width="2" height="2" fill="#B9151C" />
        <rect x="21" y="2" width="2" height="1" fill="#D71921" />
        <rect x="22" y="1" width="2" height="1" fill="#F03E45" />
        <rect x="21" y="5" width="2" height="1" fill="#D71921" />
        <rect x="22" y="6" width="2" height="1" fill="#991117" />
      </svg>
    )
  }

  if (accessory === 'beanie') {
    return (
      <svg
        viewBox="0 0 20 12"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        {/* Top crown of blue ribbed beanie */}
        <rect x="7" y="0" width="6" height="1" fill="#3B82F6" />
        <rect x="5" y="1" width="10" height="2" fill="#2563EB" />
        <rect x="3" y="3" width="14" height="5" fill="#1D4ED8" />
        {/* Ribbing highlights */}
        <rect x="5" y="3" width="1" height="5" fill="#3B82F6" />
        <rect x="8" y="2" width="1" height="6" fill="#60A5FA" />
        <rect x="11" y="2" width="1" height="6" fill="#60A5FA" />
        <rect x="14" y="3" width="1" height="5" fill="#3B82F6" />
        {/* Folded deep-blue cuff */}
        <rect x="1" y="8" width="18" height="3" fill="#1E3A8A" />
        <rect x="2" y="8" width="16" height="1" fill="#60A5FA" />
        <rect x="2" y="11" width="16" height="1" fill="#172554" />
        {/* Cuff ribs */}
        <rect x="4" y="9" width="1" height="2" fill="#2563EB" />
        <rect x="8" y="9" width="1" height="2" fill="#2563EB" />
        <rect x="12" y="9" width="1" height="2" fill="#2563EB" />
        <rect x="16" y="9" width="1" height="2" fill="#2563EB" />
      </svg>
    )
  }

  if (accessory === 'headphones') {
    return (
      <svg
        viewBox="0 0 28 13"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        {/* Low-profile matte grey/white headband arching across top of skull */}
        <rect x="7" y="0" width="14" height="2" fill="#E5E5E5" />
        <rect x="8" y="0" width="12" height="1" fill="#FFFFFF" />
        <rect x="4" y="1" width="4" height="2" fill="#CCCCCC" />
        <rect x="20" y="1" width="4" height="2" fill="#CCCCCC" />
        <rect x="2" y="3" width="2" height="2" fill="#9E9E9E" />
        <rect x="24" y="3" width="2" height="2" fill="#9E9E9E" />
        {/* Left ear cup aligned right on the Lemur's upper ear */}
        <rect x="0" y="5" width="4" height="7" fill="#1C1C1C" />
        <rect x="1" y="6" width="2" height="5" fill="#D4D4D4" />
        <rect x="1" y="8" width="1" height="2" fill="#FFFFFF" />
        <rect x="4" y="6" width="2" height="5" fill="#2E2E2E" />
        {/* Right ear cup aligned right on the Lemur's upper ear */}
        <rect x="24" y="5" width="4" height="7" fill="#1C1C1C" />
        <rect x="25" y="6" width="2" height="5" fill="#D4D4D4" />
        <rect x="26" y="8" width="1" height="2" fill="#FFFFFF" />
        <rect x="22" y="6" width="2" height="5" fill="#2E2E2E" />
      </svg>
    )
  }

  if (accessory === 'cap') {
    return (
      <svg
        viewBox="0 0 24 9"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="3" y="0" width="14" height="1" fill="#B91C1C" />
        <rect x="1" y="1" width="18" height="5" fill="#DC2626" />
        <rect x="3" y="1" width="6" height="1" fill="#F87171" />
        <rect x="9" y="1" width="1" height="5" fill="#B91C1C" />
        <rect x="1" y="6" width="18" height="2" fill="#7F1D1D" />
        <rect x="15" y="5" width="9" height="2" fill="#991B1B" />
        <rect x="15" y="5" width="9" height="1" fill="#DC2626" />
        <rect x="9" y="3" width="3" height="2" fill="#FFFFFF" />
      </svg>
    )
  }

  if (accessory === 'cowboy') {
    return (
      <svg
        viewBox="0 0 28 10"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="9" y="0" width="10" height="1" fill="#92400E" />
        <rect x="8" y="1" width="12" height="4" fill="#B45309" />
        <rect x="10" y="1" width="2" height="3" fill="#D97706" />
        <rect x="8" y="4" width="12" height="1" fill="#451A03" />
        <rect x="0" y="5" width="28" height="2" fill="#92400E" />
        <rect x="1" y="7" width="26" height="1" fill="#78350F" />
        <rect x="0" y="4" width="3" height="1" fill="#B45309" />
        <rect x="25" y="4" width="3" height="1" fill="#B45309" />
        <rect x="13" y="4" width="2" height="1" fill="#FACC15" />
      </svg>
    )
  }

  if (accessory === 'wizard') {
    return (
      <svg
        viewBox="0 0 20 14"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="9" y="0" width="2" height="1" fill="#FDE047" />
        <rect x="8" y="1" width="4" height="2" fill="#6D28D9" />
        <rect x="7" y="3" width="6" height="2" fill="#7C3AED" />
        <rect x="6" y="5" width="8" height="2" fill="#6D28D9" />
        <rect x="5" y="7" width="10" height="2" fill="#7C3AED" />
        <rect x="3" y="9" width="14" height="2" fill="#5B21B6" />
        <rect x="1" y="11" width="18" height="2" fill="#4C1D95" />
        <rect x="0" y="12" width="20" height="1" fill="#3B0764" />
        <rect x="9" y="5" width="2" height="1" fill="#FDE047" />
        <rect x="7" y="8" width="1" height="1" fill="#FDE047" />
        <rect x="12" y="9" width="1" height="1" fill="#FDE047" />
        <rect x="1" y="11" width="18" height="1" fill="#FACC15" />
      </svg>
    )
  }

  if (accessory === 'halo') {
    return (
      <svg
        viewBox="0 0 16 6"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="4" y="0" width="8" height="1" fill="#FDE68A" />
        <rect x="2" y="1" width="2" height="1" fill="#FDE68A" />
        <rect x="12" y="1" width="2" height="1" fill="#FDE68A" />
        <rect x="0" y="2" width="2" height="2" fill="#FACC15" />
        <rect x="14" y="2" width="2" height="2" fill="#FACC15" />
        <rect x="2" y="4" width="2" height="1" fill="#CA8A04" />
        <rect x="12" y="4" width="2" height="1" fill="#CA8A04" />
        <rect x="4" y="5" width="8" height="1" fill="#CA8A04" />
        <rect x="5" y="0" width="3" height="1" fill="#FFFFFF" />
      </svg>
    )
  }

  if (accessory === 'ninja') {
    return (
      <svg
        viewBox="0 0 24 7"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="1" y="2" width="18" height="4" fill="#171717" />
        <rect x="1" y="2" width="18" height="1" fill="#404040" />
        <rect x="1" y="5" width="18" height="1" fill="#000000" />
        <rect x="6" y="2" width="8" height="4" fill="#94A3B8" />
        <rect x="7" y="3" width="6" height="2" fill="#CBD5E1" />
        <rect x="9" y="3" width="2" height="2" fill="#475569" />
        <rect x="19" y="3" width="2" height="2" fill="#0A0A0A" />
        <rect x="21" y="2" width="2" height="1" fill="#171717" />
        <rect x="22" y="1" width="2" height="1" fill="#404040" />
        <rect x="21" y="5" width="2" height="1" fill="#171717" />
        <rect x="22" y="6" width="2" height="1" fill="#000000" />
      </svg>
    )
  }

  if (accessory === 'party') {
    return (
      <svg
        viewBox="0 0 12 16"
        shapeRendering="crispEdges"
        aria-hidden="true"
        className={`pixel-art ${className}`}
      >
        <rect x="5" y="0" width="2" height="1" fill="#FDE047" />
        <rect x="4" y="1" width="4" height="2" fill="#EC4899" />
        <rect x="4" y="3" width="4" height="2" fill="#FDE047" />
        <rect x="3" y="5" width="6" height="2" fill="#EC4899" />
        <rect x="3" y="7" width="6" height="2" fill="#22D3EE" />
        <rect x="2" y="9" width="8" height="2" fill="#EC4899" />
        <rect x="2" y="11" width="8" height="2" fill="#FDE047" />
        <rect x="1" y="13" width="10" height="2" fill="#EC4899" />
        <rect x="0" y="15" width="12" height="1" fill="#9D174D" />
      </svg>
    )
  }

  // 'crown' — compact 3-peak gold pixel mini-crown
  return (
    <svg
      viewBox="0 0 18 11"
      shapeRendering="crispEdges"
      aria-hidden="true"
      className={`pixel-art ${className}`}
    >
      {/* 3 Peaks */}
      <rect x="1" y="2" width="2" height="2" fill="#FACC15" />
      <rect x="8" y="0" width="2" height="4" fill="#FDE047" />
      <rect x="15" y="2" width="2" height="2" fill="#FACC15" />
      {/* Mid body */}
      <rect x="1" y="4" width="16" height="4" fill="#EAB308" />
      <rect x="3" y="4" width="3" height="1" fill="#FACC15" />
      <rect x="12" y="4" width="3" height="1" fill="#FACC15" />
      {/* Base band */}
      <rect x="2" y="8" width="14" height="2" fill="#CA8A04" />
      <rect x="2" y="9" width="14" height="1" fill="#A16207" />
      {/* Center red gem & side white highlights */}
      <rect x="8" y="5" width="2" height="2" fill="#D71921" />
      <rect x="4" y="6" width="1" height="1" fill="#FEF9C3" />
      <rect x="13" y="6" width="1" height="1" fill="#FEF9C3" />
    </svg>
  )
}

interface LemurminAccessoryOverlayProps {
  level: AvatarPhysiqueLevel
  accessory: LemurminAccessory
  /** True in 1v1 side-by-side mode (each half is 8:9 with object-cover -> 2x width%) */
  compact?: boolean
}

export function LemurminAccessoryOverlay({
  level,
  accessory,
  compact = false,
}: LemurminAccessoryOverlayProps) {
  if (accessory === 'none') return null

  const anchor = ACCESSORY_ANCHORS[level]
  const placement = ACCESSORY_PLACEMENT[accessory]

  // In 1v1 compact mode, the container width is halved while height stays fixed,
  // so object-cover doubles horizontal distances from center and doubles width %.
  const soloX = anchor.eyeX + placement.dx
  const leftPct = compact ? 50 + (soloX - 50) * 2 : soloX
  const topPct = anchor.eyeY + placement.dy
  const widthPct = anchor.headW * placement.widthScale * (compact ? 2 : 1)

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute z-[12] -translate-x-1/2 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]"
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: `${widthPct}%`,
      }}
    >
      <LemurminAccessoryIcon accessory={accessory} className="w-full h-auto" />
    </div>
  )
}
