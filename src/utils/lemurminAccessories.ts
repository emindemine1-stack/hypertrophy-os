// ============================================================================
// HYPERTROPHY OS — Lemurmin Head Accessory Metadata & Per-Level Anchors
// ============================================================================

import type { AvatarPhysiqueLevel } from '../types/avatar'
import type { LemurminAccessory } from '../types/lemurmin'

export const LEMURMIN_ACCESSORY_OPTIONS: readonly LemurminAccessory[] = [
  'none',
  'shades',
  'headband',
  'beanie',
  'headphones',
  'crown',
  'cap',
  'cowboy',
  'wizard',
  'halo',
  'ninja',
  'party',
] as const

export function isTallHeadAccessory(accessory: LemurminAccessory): boolean {
  return accessory === 'beanie' || accessory === 'headphones' || accessory === 'crown' ||
    accessory === 'cowboy' ||
    accessory === 'wizard' ||
    accessory === 'party' ||
    accessory === 'halo'
}

export interface AccessoryAnchor {
  /** Horizontal center of the eyes in Solo 16:9 viewport (%) */
  eyeX: number
  /** Vertical center of the eyes in viewport (%) */
  eyeY: number
  /** Reference eye/face width in Solo 16:9 viewport (%) */
  headW: number
}

/**
 * Per-level head/eye calibration map (LVL 1–7) matching SCENE_FX so each
 * accessory sits flush regardless of posture or scale differences.
 */
export const ACCESSORY_ANCHORS: Record<AvatarPhysiqueLevel, AccessoryAnchor> = {
  1: { eyeX: 50.0, eyeY: 40.0, headW: 14.0 },
  2: { eyeX: 49.5, eyeY: 24.5, headW: 14.5 },
  3: { eyeX: 50.0, eyeY: 24.5, headW: 14.5 },
  4: { eyeX: 49.5, eyeY: 24.5, headW: 15.0 },
  5: { eyeX: 49.5, eyeY: 25.0, headW: 15.0 },
  6: { eyeX: 49.5, eyeY: 24.0, headW: 15.0 },
  7: { eyeX: 50.0, eyeY: 24.0, headW: 15.5 },
}

/**
 * Signature base RGB color per accessory for the subtle ~5% sky tint
 * so characters in Solo & 1v1 are immediately distinguishable at a glance.
 */
export const ACCESSORY_THEME_RGB: Record<LemurminAccessory, string | null> = {
  none: null,
  shades: '163, 163, 163',
  headband: '215, 25, 33',
  beanie: '59, 130, 246',
  headphones: '205, 210, 220',
  crown: '250, 204, 21',
  cap: '239, 68, 68',
  cowboy: '180, 120, 60',
  wizard: '139, 92, 246',
  halo: '253, 230, 138',
  ninja: '100, 116, 139',
  party: '236, 72, 153',
}

/**
 * The Gold Crown is exclusively reserved for Jamiro (User #1).
 */
export function isCrownUnlockedForName(displayName: string | null | undefined): boolean {
  return (displayName ?? '').trim().toLowerCase() === 'jamiro'
}
