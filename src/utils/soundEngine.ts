import { useSyncExternalStore } from 'react'

// ============================================================================
// HYPERTROPHY OS — Minimalist Nothing-OS / Teenage Engineering Sound & Haptics
// Synthesized 100% via native Web Audio API (zero external audio files).
// ============================================================================

const SOUND_STORAGE_KEY = 'hypertrophy_sound_enabled'

let sharedAudioCtx: AudioContext | null = null
const listeners = new Set<() => void>()

export function isSoundEnabled(): boolean {
  try {
    const raw = window.localStorage.getItem(SOUND_STORAGE_KEY)
    if (raw === 'false' || raw === '0') return false
    return true
  } catch {
    return true
  }
}

export function setSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_STORAGE_KEY, enabled ? 'true' : 'false')
  } catch {
    // ignore storage errors
  }
  listeners.forEach((fn) => fn())
}

export function subscribeSoundEnabled(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useSoundEnabled(): [boolean, (next: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeSoundEnabled, isSoundEnabled, () => true)
  return [enabled, setSoundEnabled]
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null
  try {
    if (!sharedAudioCtx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtor) return null
      sharedAudioCtx = new AudioCtor()
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume()
    }
    return sharedAudioCtx
  } catch {
    return null
  }
}

function haptic(pattern: number | number[]): void {
  if (!isSoundEnabled()) return
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // Safari / unsupported devices safely ignored
  }
}

function scheduleTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType
    freqStart: number
    freqEnd?: number
    startOffset?: number
    duration: number
    peakGain: number
    filterFreq?: number
  }
): void {
  const start = ctx.currentTime + (opts.startOffset ?? 0)
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = opts.type
  osc.frequency.setValueAtTime(opts.freqStart, start)
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), start + opts.duration)
  }

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(opts.peakGain, start + Math.min(0.003, opts.duration * 0.25))
  gain.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration)

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(opts.filterFreq, start)
    osc.connect(filter)
    filter.connect(gain)
  } else {
    osc.connect(gain)
  }

  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + opts.duration + 0.005)
}

/**
 * 1. Bottom Navigation Switch: ultra-short, soft matte click (~12ms) + haptic [6]
 */
export function playNavTick(): void {
  if (!isSoundEnabled()) return
  haptic([6])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'triangle',
    freqStart: 540,
    freqEnd: 210,
    duration: 0.012,
    peakGain: 0.045,
    filterFreq: 1800,
  })
}

/**
 * 2. General UI Tick: crisp 10ms mechanical micro-tick + haptic [8]
 */
export function playUiTick(): void {
  if (!isSoundEnabled()) return
  haptic([8])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'sine',
    freqStart: 1420,
    freqEnd: 680,
    duration: 0.01,
    peakGain: 0.05,
  })
}

/**
 * 3. Set Complete / Meal Logged: satisfying dry two-tone tactile snap (~35ms) + haptic [12]
 */
export function playSetComplete(): void {
  if (!isSoundEnabled()) return
  haptic([12])
  const ctx = getAudioContext()
  if (!ctx) return
  // Warm low-mid pop
  scheduleTone(ctx, {
    type: 'triangle',
    freqStart: 270,
    freqEnd: 460,
    duration: 0.022,
    peakGain: 0.075,
    filterFreq: 2000,
  })
  // Dry crisp snap harmonic
  scheduleTone(ctx, {
    type: 'sine',
    freqStart: 980,
    freqEnd: 1180,
    startOffset: 0.014,
    duration: 0.022,
    peakGain: 0.055,
  })
}

/**
 * 4. Workout Finish / Level-Up: clean 3-note ascending Nothing-OS glassy chime (~280ms) + haptic [15, 35, 25]
 */
export function playWorkoutFinish(): void {
  if (!isSoundEnabled()) return
  haptic([15, 35, 25])
  const ctx = getAudioContext()
  if (!ctx) return
  const notes = [523.25, 659.25, 783.99] // C5 -> E5 -> G5
  notes.forEach((freq, idx) => {
    scheduleTone(ctx, {
      type: 'sine',
      freqStart: freq,
      startOffset: idx * 0.075,
      duration: 0.13,
      peakGain: 0.065,
    })
    scheduleTone(ctx, {
      type: 'triangle',
      freqStart: freq * 2,
      startOffset: idx * 0.075,
      duration: 0.06,
      peakGain: 0.018,
      filterFreq: 3200,
    })
  })
}

/**
 * 5. Delete / Error: short, muted low-frequency thud (~40ms) + haptic [20, 20, 20]
 */
export function playDeleteOrError(): void {
  if (!isSoundEnabled()) return
  haptic([20, 20, 20])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'triangle',
    freqStart: 155,
    freqEnd: 62,
    duration: 0.04,
    peakGain: 0.085,
    filterFreq: 420,
  })
}

/**
 * 6a. Avatar Tap (Friendly, tapCount 0–3): ~25ms soft playful blip + haptic [10]
 */
export function playTapFriendly(): void {
  if (!isSoundEnabled()) return
  haptic([10])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'sine',
    freqStart: 540,
    freqEnd: 820,
    duration: 0.025,
    peakGain: 0.06,
  })
}

/**
 * 6b. Avatar Tap (Irritated, tapCount 4–6): ~45ms dry double-tick + haptic [15, 30, 15]
 */
export function playTapIrritated(): void {
  if (!isSoundEnabled()) return
  haptic([15, 30, 15])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'square',
    freqStart: 920,
    freqEnd: 740,
    duration: 0.014,
    peakGain: 0.032,
    filterFreq: 1600,
  })
  scheduleTone(ctx, {
    type: 'square',
    freqStart: 780,
    freqEnd: 620,
    startOffset: 0.028,
    duration: 0.016,
    peakGain: 0.036,
    filterFreq: 1400,
  })
}

/**
 * 6c. Avatar Tap (Pissed, tapCount 7–9): ~80ms low dry digital buzz + haptic [35, 25, 35]
 */
export function playTapPissed(): void {
  if (!isSoundEnabled()) return
  haptic([35, 25, 35])
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleTone(ctx, {
    type: 'sawtooth',
    freqStart: 140,
    freqEnd: 92,
    duration: 0.08,
    peakGain: 0.075,
    filterFreq: 340,
  })
}
