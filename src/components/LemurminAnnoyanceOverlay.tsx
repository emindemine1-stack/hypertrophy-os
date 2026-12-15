// ============================================================================
// HYPERTROPHY OS — LemurminAnnoyanceOverlay
// Reusable crisp pixel-art angry brows, glowing red eyes, pulsing anger vein,
// and rising steam puffs — calibrated via ACCESSORY_ANCHORS for Solo & 1v1.
// ============================================================================

import type { AvatarPhysiqueLevel } from '../types/avatar'
import { ACCESSORY_ANCHORS } from '../utils/lemurminAccessories'

interface LemurminAnnoyanceOverlayProps {
  level: AvatarPhysiqueLevel
  /** Escalating annoyance level 0..9 */
  annoyanceLevel: number
  /** True in 1v1 side-by-side mode (each half is 8:9 -> 2x horizontal scale) */
  compact?: boolean
}

export function LemurminAnnoyanceOverlay({
  level,
  annoyanceLevel,
  compact = false,
}: LemurminAnnoyanceOverlayProps) {
  if (annoyanceLevel < 3) return null

  const anchor = ACCESSORY_ANCHORS[level]
  const isIrritated = annoyanceLevel >= 3 && annoyanceLevel <= 5
  const isPissed = annoyanceLevel >= 6

  const toX = (soloX: number) => (compact ? 50 + (soloX - 50) * 2 : soloX)
  const eyeLeft = toX(anchor.eyeX)
  const eyeWidth = anchor.headW * (compact ? 2 : 1)
  const veinLeft = toX(anchor.eyeX + 9.5)
  const veinTop = Math.max(4, anchor.eyeY - 11.5)
  const steamLeftX = toX(anchor.eyeX - 11.5)
  const steamRightX = toX(anchor.eyeX + 11.5)
  const steamTop = Math.max(8, anchor.eyeY - 1.5)

  return (
    <>
      {/* Subtle red vignette glow when pissed */}
      {isPissed && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[11]"
          style={{
            background:
              'radial-gradient(circle at 50% 35%, rgba(215,25,33,0.16) 0%, rgba(215,25,33,0) 68%)',
          }}
        />
      )}

      {/* Dynamic Pixel-Art Furrowed / Angry Brows + Glowing Red Eyes */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute z-[13] -translate-x-1/2 -translate-y-1/2"
        style={{
          left: `${eyeLeft}%`,
          top: `${anchor.eyeY}%`,
          width: `${eyeWidth}%`,
        }}
      >
        <svg
          viewBox="0 0 40 18"
          className="w-full h-auto overflow-visible"
          shapeRendering="crispEdges"
        >
          {isIrritated && (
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
            <g>
              <rect x="2" y="1" width="5" height="3" fill="#060606" />
              <rect x="7" y="2" width="5" height="3" fill="#060606" />
              <rect x="12" y="4" width="5" height="3" fill="#060606" />
              <rect x="33" y="1" width="5" height="3" fill="#060606" />
              <rect x="28" y="2" width="5" height="3" fill="#060606" />
              <rect x="23" y="4" width="5" height="3" fill="#060606" />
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

      {/* Pixel Anger Vein (annoyanceLevel >= 4, faster pulse at >= 7) */}
      {annoyanceLevel >= 4 && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute z-[14] ${
            compact ? 'w-4' : 'w-[5.5%] min-w-[16px] max-w-[26px]'
          } ${annoyanceLevel >= 7 ? 'lemur-vein-fast' : 'lemur-vein-pulse'}`}
          style={{
            left: `${veinLeft}%`,
            top: `${veinTop}%`,
            filter: 'drop-shadow(0 0 6px rgba(215,25,33,0.7))',
          }}
        >
          <svg viewBox="0 0 16 16" className="w-full h-auto" shapeRendering="crispEdges">
            <rect x="2" y="5" width="4" height="2" fill="#D71921" />
            <rect x="4" y="2" width="2" height="5" fill="#D71921" />
            <rect x="10" y="5" width="4" height="2" fill="#D71921" />
            <rect x="10" y="2" width="2" height="5" fill="#D71921" />
            <rect x="2" y="9" width="4" height="2" fill="#D71921" />
            <rect x="4" y="9" width="2" height="5" fill="#D71921" />
            <rect x="10" y="9" width="4" height="2" fill="#D71921" />
            <rect x="10" y="9" width="2" height="5" fill="#D71921" />
          </svg>
        </div>
      )}

      {/* Rising Pixel Steam Puffs from both sides of head (annoyanceLevel >= 7) */}
      {annoyanceLevel >= 7 && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[14]">
          <span
            className="absolute w-1.5 h-1.5 bg-[#FFFFFF]/85 lemur-steam-left"
            style={{ left: `${steamLeftX}%`, top: `${steamTop}%`, animationDelay: '0s' }}
          />
          <span
            className="absolute w-1.5 h-1.5 bg-[#D71921]/90 lemur-steam-right"
            style={{ left: `${steamRightX}%`, top: `${steamTop}%`, animationDelay: '0.28s' }}
          />
          <span
            className="absolute w-1 h-1 bg-[#FFFFFF]/75 lemur-steam-left"
            style={{ left: `${steamLeftX}%`, top: `${steamTop - 3}%`, animationDelay: '0.55s' }}
          />
        </div>
      )}
    </>
  )
}
