import { isSoundEnabled, playRestTimerChime, unlockAudioContext } from './soundEngine'

export function unlockAudio(): void {
  try {
    unlockAudioContext()
  } catch {
    // Ignore browser audio restrictions
  }
}

export function playDigitalBlip(double = true): void {
  try {
    playRestTimerChime(double)
  } catch {
    // Silent fallback
  }
}

export function vibrateDevice(pattern: number | number[] = 16): void {
  if (!isSoundEnabled()) return
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern)
    }
  } catch {
    // Ignore unsupported devices
  }
}
