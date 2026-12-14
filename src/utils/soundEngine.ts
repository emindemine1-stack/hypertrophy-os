import { useSyncExternalStore } from 'react'

// ============================================================================
// HYPERTROPHY OS — Velvet Tactile / Creamy Premium Sound & Haptics Engine
// Synthesized 100% via native Web Audio API (zero external audio files).
// Uses a warm master chain (low-mid warmth, high-shelf silk rolloff, gentle
// glue compressor, subtle micro-room convolver) + filtered tactile transients.
// ============================================================================

const SOUND_STORAGE_KEY = 'hypertrophy_sound_enabled'

interface AudioRig {
  ctx: AudioContext
  dryBus: GainNode
  wetBus: GainNode
  noiseBuffer: AudioBuffer
}

let sharedRig: AudioRig | null = null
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

function createNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12))
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  // Soft pink-ish filtered noise for organic matte/ceramic tactile transients
  let b0 = 0
  let b1 = 0
  let b2 = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.18
  }
  return buffer
}

function createMicroRoomImpulse(ctx: AudioContext): AudioBuffer {
  // Ultra-short (~145ms), damped stereo room air for subtle studio luxury
  const duration = 0.145
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration))
  const impulse = ctx.createBuffer(2, length, ctx.sampleRate)

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch)
    let lp = 0
    for (let i = 0; i < length; i++) {
      const t = i / length
      // Smooth pre-delay fade-in + velvety exponential decay
      const attack = Math.min(1, i / (ctx.sampleRate * 0.008))
      const decay = Math.pow(1 - t, 3.2)
      const white = Math.random() * 2 - 1
      // One-pole lowpass damping so tail stays warm & silky, never metallic
      lp = lp * 0.72 + white * 0.28
      data[i] = lp * attack * decay * 0.65
    }
  }
  return impulse
}

function getAudioRig(): AudioRig | null {
  if (typeof window === 'undefined') return null
  try {
    if (!sharedRig) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AudioCtor) return null

      const ctx = new AudioCtor()

      // Master EQ: subtle low-mid velvet warmth + silky high-frequency rolloff
      const warmthEq = ctx.createBiquadFilter()
      warmthEq.type = 'lowshelf'
      warmthEq.frequency.value = 260
      warmthEq.gain.value = 1.8

      const silkRolloff = ctx.createBiquadFilter()
      silkRolloff.type = 'highshelf'
      silkRolloff.frequency.value = 3800
      silkRolloff.gain.value = -4.2

      // Gentle master glue compressor to keep levels plush and consistent
      const compressor = ctx.createDynamicsCompressor()
      compressor.threshold.value = -16
      compressor.knee.value = 18
      compressor.ratio.value = 3
      compressor.attack.value = 0.004
      compressor.release.value = 0.12

      const masterOut = ctx.createGain()
      masterOut.gain.value = 0.92

      const dryBus = ctx.createGain()
      dryBus.gain.value = 1

      const wetBus = ctx.createGain()
      wetBus.gain.value = 1

      dryBus.connect(warmthEq)

      try {
        const convolver = ctx.createConvolver()
        convolver.buffer = createMicroRoomImpulse(ctx)
        const wetLevel = ctx.createGain()
        wetLevel.gain.value = 0.22
        wetBus.connect(convolver)
        convolver.connect(wetLevel)
        wetLevel.connect(warmthEq)
      } catch {
        // Fallback if ConvolverNode is unavailable
        const wetFallback = ctx.createGain()
        wetFallback.gain.value = 0.08
        wetBus.connect(wetFallback)
        wetFallback.connect(warmthEq)
      }

      warmthEq.connect(silkRolloff)
      silkRolloff.connect(compressor)
      compressor.connect(masterOut)
      masterOut.connect(ctx.destination)

      sharedRig = {
        ctx,
        dryBus,
        wetBus,
        noiseBuffer: createNoiseBuffer(ctx),
      }
    }

    if (sharedRig.ctx.state === 'suspended') {
      void sharedRig.ctx.resume()
    }
    return sharedRig
  } catch {
    return null
  }
}

export function unlockAudioContext(): void {
  getAudioRig()
}

export function triggerHaptic(pattern: number | number[]): void {
  haptic(pattern)
}

let activeVoiceSource: { source: AudioBufferSourceNode; gain: GainNode } | null = null

export async function decodeAudioArrayBuffer(data: ArrayBuffer): Promise<AudioBuffer | null> {
  const rig = getAudioRig()
  if (!rig) return null
  try {
    // Pass a copy because decodeAudioData detaches the ArrayBuffer in some browsers
    const copy = data.slice(0)
    return await rig.ctx.decodeAudioData(copy)
  } catch {
    return null
  }
}

export function playCustomAudioBuffer(
  buffer: AudioBuffer,
  opts?: { playbackRate?: number; gain?: number; reverbSend?: number }
): boolean {
  if (!isSoundEnabled()) return false
  const rig = getAudioRig()
  if (!rig) return false

  try {
    const { ctx, dryBus, wetBus } = rig
    const now = ctx.currentTime + 0.004

    // Gracefully stop previous voice clip so rapid taps don't overlap chaotically
    if (activeVoiceSource) {
      try {
        const prev = activeVoiceSource
        prev.gain.gain.cancelScheduledValues(now)
        prev.gain.gain.setValueAtTime(Math.max(0.0001, prev.gain.gain.value), now)
        prev.gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.018)
        prev.source.stop(now + 0.022)
      } catch {
        // already stopped
      }
      activeVoiceSource = null
    }

    const source = ctx.createBufferSource()
    source.buffer = buffer
    const rate = opts?.playbackRate ?? 1
    source.playbackRate.setValueAtTime(rate, now)

    const gainNode = ctx.createGain()
    const targetGain = opts?.gain ?? 0.9
    const playDuration = buffer.duration / Math.max(0.25, rate)

    // Micro fade-in & fade-out to eliminate recording edge clicks
    gainNode.gain.setValueAtTime(0.0001, now)
    gainNode.gain.linearRampToValueAtTime(targetGain, now + 0.008)
    if (playDuration > 0.03) {
      gainNode.gain.setValueAtTime(targetGain, now + playDuration - 0.016)
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + playDuration)
    }

    source.connect(gainNode)
    gainNode.connect(dryBus)

    const reverbSend = opts?.reverbSend ?? 0.14
    if (reverbSend > 0) {
      const send = ctx.createGain()
      send.gain.setValueAtTime(reverbSend, now)
      gainNode.connect(send)
      send.connect(wetBus)
    }

    const currentEntry = { source, gain: gainNode }
    activeVoiceSource = currentEntry
    source.onended = () => {
      if (activeVoiceSource === currentEntry) {
        activeVoiceSource = null
      }
    }

    source.start(now)
    return true
  } catch {
    return false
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

interface WarmToneOptions {
  type: OscillatorType
  freqStart: number
  freqEnd?: number
  detune?: number
  startOffset?: number
  attack?: number
  duration: number
  peakGain: number
  filterStart?: number
  filterEnd?: number
  filterQ?: number
  reverbSend?: number
}

function scheduleWarmTone(rig: AudioRig, opts: WarmToneOptions): void {
  const { ctx, dryBus, wetBus } = rig
  const start = ctx.currentTime + 0.004 + (opts.startOffset ?? 0)
  const duration = Math.max(0.01, opts.duration)
  const attack = Math.min(opts.attack ?? 0.005, duration * 0.4)

  const osc = ctx.createOscillator()
  const gain = ctx.createGain()

  osc.type = opts.type
  osc.frequency.setValueAtTime(Math.max(20, opts.freqStart), start)
  if (opts.detune) {
    osc.detune.setValueAtTime(opts.detune, start)
  }
  if (opts.freqEnd !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, opts.freqEnd), start + duration)
  }

  // Smooth velvety onset & natural exponential decay (zero digital click)
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.peakGain), start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  if (opts.filterStart !== undefined) {
    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.Q.setValueAtTime(opts.filterQ ?? 0.75, start)
    filter.frequency.setValueAtTime(Math.max(40, opts.filterStart), start)
    if (opts.filterEnd !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, opts.filterEnd), start + duration)
    }
    osc.connect(filter)
    filter.connect(gain)
  } else {
    osc.connect(gain)
  }

  gain.connect(dryBus)

  if (opts.reverbSend && opts.reverbSend > 0) {
    const send = ctx.createGain()
    send.gain.setValueAtTime(opts.reverbSend, start)
    gain.connect(send)
    send.connect(wetBus)
  }

  osc.start(start)
  osc.stop(start + duration + 0.015)
}

interface CreamyTransientOptions {
  startOffset?: number
  duration: number
  centerFreq: number
  q?: number
  peakGain: number
}

function scheduleCreamyTransient(rig: AudioRig, opts: CreamyTransientOptions): void {
  const { ctx, dryBus, noiseBuffer } = rig
  const start = ctx.currentTime + 0.004 + (opts.startOffset ?? 0)
  const duration = Math.max(0.004, opts.duration)

  const src = ctx.createBufferSource()
  src.buffer = noiseBuffer

  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(opts.centerFreq, start)
  filter.Q.setValueAtTime(opts.q ?? 1.6, start)

  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(Math.max(0.0002, opts.peakGain), start + Math.min(0.002, duration * 0.35))
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(dryBus)

  src.start(start)
  src.stop(start + duration + 0.008)
}

/**
 * 1. Bottom Navigation Switch: lubed ceramic / matte-glass tactile "thock" (~22ms) + haptic [5]
 */
export function playNavTick(): void {
  if (!isSoundEnabled()) return
  haptic([5])
  const rig = getAudioRig()
  if (!rig) return

  // Warm low-mid matte body
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 320,
    freqEnd: 128,
    attack: 0.0025,
    duration: 0.022,
    peakGain: 0.075,
    filterStart: 920,
    filterEnd: 340,
  })
  // Soft velvet transient for physical tactility
  scheduleCreamyTransient(rig, {
    duration: 0.007,
    centerFreq: 1150,
    q: 1.8,
    peakGain: 0.032,
  })
}

/**
 * 2. General UI Tick: creamy, rounded mechanical micro-click (~16ms) + haptic [6]
 */
export function playUiTick(): void {
  if (!isSoundEnabled()) return
  haptic([6])
  const rig = getAudioRig()
  if (!rig) return

  // Rounded wooden/ceramic core
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 640,
    freqEnd: 270,
    attack: 0.002,
    duration: 0.016,
    peakGain: 0.058,
    filterStart: 1650,
    filterEnd: 560,
  })
  // Delicate muted click texture
  scheduleCreamyTransient(rig, {
    duration: 0.005,
    centerFreq: 1950,
    q: 2.1,
    peakGain: 0.024,
  })
}

/**
 * 3. Set Complete / Meal Logged: creamy two-stage tactile pop + velvet marimba bloom (~130ms) + haptic [10]
 */
export function playSetComplete(): void {
  if (!isSoundEnabled()) return
  haptic([10])
  const rig = getAudioRig()
  if (!rig) return

  // Stage 1: warm lubed tactile pop
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 230,
    freqEnd: 350,
    attack: 0.003,
    duration: 0.03,
    peakGain: 0.09,
    filterStart: 1200,
    filterEnd: 480,
  })
  scheduleCreamyTransient(rig, {
    duration: 0.006,
    centerFreq: 1500,
    q: 1.7,
    peakGain: 0.026,
  })

  // Stage 2: velvety ascending glass-marimba harmonic (C5 + soft G5 shimmer)
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 523.25,
    freqEnd: 528,
    startOffset: 0.022,
    attack: 0.006,
    duration: 0.115,
    peakGain: 0.072,
    filterStart: 2400,
    filterEnd: 880,
    reverbSend: 0.32,
  })
  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 783.99,
    detune: 3,
    startOffset: 0.034,
    attack: 0.008,
    duration: 0.095,
    peakGain: 0.034,
    filterStart: 2100,
    filterEnd: 780,
    reverbSend: 0.42,
  })
}

/**
 * 4. Workout Finish / Level-Up: lush ascending Cmaj7 frosted-glass / Rhodes chime (~520ms) + haptic [14, 32, 22]
 */
export function playWorkoutFinish(): void {
  if (!isSoundEnabled()) return
  haptic([14, 32, 22])
  const rig = getAudioRig()
  if (!rig) return

  // Warm ascending Cmaj7 arpeggio: C5 -> E5 -> G5 -> B5
  const notes = [523.25, 659.25, 783.99, 987.77]
  notes.forEach((freq, idx) => {
    const offset = idx * 0.076
    const isFinal = idx === notes.length - 1
    const dur = isFinal ? 0.34 : 0.2

    // Warm fundamental
    scheduleWarmTone(rig, {
      type: 'sine',
      freqStart: freq,
      startOffset: offset,
      attack: 0.009,
      duration: dur,
      peakGain: isFinal ? 0.078 : 0.064,
      filterStart: 2800,
      filterEnd: 950,
      reverbSend: 0.48,
    })

    // Creamy detuned overtone shimmer
    scheduleWarmTone(rig, {
      type: 'triangle',
      freqStart: freq * 2,
      detune: 3.5,
      startOffset: offset,
      attack: 0.012,
      duration: dur * 0.58,
      peakGain: isFinal ? 0.018 : 0.014,
      filterStart: 2400,
      filterEnd: 720,
      reverbSend: 0.55,
    })
  })

  // Subtle warm C4 root cushion underneath for luxury depth
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 261.63,
    startOffset: 0.02,
    attack: 0.025,
    duration: 0.46,
    peakGain: 0.042,
    filterStart: 620,
    filterEnd: 280,
    reverbSend: 0.3,
  })
}

/**
 * 5. Delete / Error: soft, damped matte bass thud (~75ms) + haptic [18, 22, 18]
 */
export function playDeleteOrError(): void {
  if (!isSoundEnabled()) return
  haptic([18, 22, 18])
  const rig = getAudioRig()
  if (!rig) return

  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 168,
    freqEnd: 74,
    attack: 0.004,
    duration: 0.068,
    peakGain: 0.1,
    filterStart: 460,
    filterEnd: 160,
  })
  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 112,
    freqEnd: 58,
    startOffset: 0.012,
    attack: 0.005,
    duration: 0.065,
    peakGain: 0.055,
    filterStart: 320,
    filterEnd: 120,
  })
  scheduleCreamyTransient(rig, {
    duration: 0.009,
    centerFreq: 340,
    q: 1.2,
    peakGain: 0.028,
  })
}

/**
 * 6a. Avatar Tap (Friendly, tapCount 0–3): velvety liquid-marimba upward bubble (~48ms) + haptic [8]
 */
export function playTapFriendly(): void {
  if (!isSoundEnabled()) return
  haptic([8])
  const rig = getAudioRig()
  if (!rig) return

  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 430,
    freqEnd: 650,
    attack: 0.004,
    duration: 0.046,
    peakGain: 0.068,
    filterStart: 2000,
    filterEnd: 900,
    reverbSend: 0.24,
  })
  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 860,
    freqEnd: 1300,
    detune: 2,
    attack: 0.006,
    duration: 0.032,
    peakGain: 0.018,
    filterStart: 1800,
    filterEnd: 700,
    reverbSend: 0.3,
  })
}

/**
 * 6b. Avatar Tap (Irritated, tapCount 4–6): warm muted dual woodblock double-tap (~72ms) + haptic [14, 28, 14]
 */
export function playTapIrritated(): void {
  if (!isSoundEnabled()) return
  haptic([14, 28, 14])
  const rig = getAudioRig()
  if (!rig) return

  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 520,
    freqEnd: 390,
    attack: 0.003,
    duration: 0.024,
    peakGain: 0.065,
    filterStart: 1150,
    filterEnd: 460,
    filterQ: 2.0,
  })
  scheduleCreamyTransient(rig, {
    duration: 0.006,
    centerFreq: 950,
    q: 2.0,
    peakGain: 0.024,
  })

  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 430,
    freqEnd: 320,
    startOffset: 0.038,
    attack: 0.003,
    duration: 0.028,
    peakGain: 0.072,
    filterStart: 980,
    filterEnd: 380,
    filterQ: 2.0,
  })
  scheduleCreamyTransient(rig, {
    startOffset: 0.038,
    duration: 0.006,
    centerFreq: 820,
    q: 2.0,
    peakGain: 0.026,
  })
}

/**
 * 6c. Avatar Tap (Pissed, tapCount 7–9): deep velvety analog sub-growl (~115ms) + haptic [30, 22, 30]
 */
export function playTapPissed(): void {
  if (!isSoundEnabled()) return
  haptic([30, 22, 30])
  const rig = getAudioRig()
  if (!rig) return

  // Warm detuned analog low-end pair
  scheduleWarmTone(rig, {
    type: 'sawtooth',
    freqStart: 118,
    freqEnd: 70,
    attack: 0.008,
    duration: 0.11,
    peakGain: 0.065,
    filterStart: 320,
    filterEnd: 125,
    filterQ: 2.2,
  })
  scheduleWarmTone(rig, {
    type: 'triangle',
    freqStart: 121.5,
    freqEnd: 72,
    detune: -4,
    attack: 0.008,
    duration: 0.11,
    peakGain: 0.06,
    filterStart: 300,
    filterEnd: 120,
    filterQ: 1.8,
  })
  // Deep sine sub weight
  scheduleWarmTone(rig, {
    type: 'sine',
    freqStart: 62,
    freqEnd: 44,
    attack: 0.006,
    duration: 0.115,
    peakGain: 0.08,
  })
}

/**
 * 7. Rest Timer Complete: clear, warm two-note studio bell chime (open fifth E5 -> B5)
 * Designed to cut through gym ambiance gently without harshness.
 */
export function playRestTimerChime(double = true): void {
  if (!isSoundEnabled()) return
  const rig = getAudioRig()
  if (!rig) return

  const strike = (freq: number, offset: number, duration: number, gain: number) => {
    // Rich warm fundamental
    scheduleWarmTone(rig, {
      type: 'sine',
      freqStart: freq,
      startOffset: offset,
      attack: 0.007,
      duration,
      peakGain: gain,
      filterStart: 3200,
      filterEnd: 1100,
      reverbSend: 0.45,
    })
    // Soft bell harmonic (octave, gently detuned for creamy bloom)
    scheduleWarmTone(rig, {
      type: 'triangle',
      freqStart: freq * 2,
      detune: 3,
      startOffset: offset,
      attack: 0.006,
      duration: duration * 0.52,
      peakGain: gain * 0.24,
      filterStart: 2800,
      filterEnd: 900,
      reverbSend: 0.52,
    })
    // Subtle mallet transient
    scheduleCreamyTransient(rig, {
      startOffset: offset,
      duration: 0.007,
      centerFreq: freq * 2.2,
      q: 2.4,
      peakGain: 0.022,
    })
  }

  strike(659.25, 0, 0.22, 0.13) // E5
  if (double) {
    strike(987.77, 0.145, 0.34, 0.145) // B5
  }
}
