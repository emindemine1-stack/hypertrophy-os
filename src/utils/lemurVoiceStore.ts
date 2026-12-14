import {
  decodeAudioArrayBuffer,
  isSoundEnabled,
  playCustomAudioBuffer,
  triggerHaptic,
} from './soundEngine'

export type LemurMood = 'friendly' | 'irritated' | 'pissed'

export interface LemurVoiceClip {
  id: string
  mood: LemurMood
  label: string
  mimeType: string
  data: ArrayBuffer
  durationMs: number
  pitchRate: number
  createdAt: number
}

export const MAX_CLIPS_PER_MOOD = 5
export const MAX_RECORD_MS = 3000

const DB_NAME = 'hypertrophy_lemur_voices_v1'
const DB_VERSION = 1
const STORE_NAME = 'clips'

const MOOD_HAPTIC: Record<LemurMood, number[]> = {
  friendly: [8],
  irritated: [14, 28, 14],
  pissed: [30, 22, 30],
}

let cachedClips: LemurVoiceClip[] = []
const decodedBuffers = new Map<string, AudioBuffer>()
const lastPlayedByMood: Partial<Record<LemurMood, string>> = {}
let activeHtmlAudio: HTMLAudioElement | null = null
let activeHtmlAudioUrl: string | null = null
let preloadPromise: Promise<LemurVoiceClip[]> | null = null

const storeListeners = new Set<() => void>()

function notifyListeners(): void {
  storeListeners.forEach((fn) => fn())
}

export function subscribeLemurVoices(listener: () => void): () => void {
  storeListeners.add(listener)
  return () => {
    storeListeners.delete(listener)
  }
}

export function getCachedLemurClips(): LemurVoiceClip[] {
  return cachedClips
}

function openVoiceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
  })
}

async function readAllClipsFromDb(): Promise<LemurVoiceClip[]> {
  try {
    const db = await openVoiceDb()
    const clips = await new Promise<LemurVoiceClip[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.getAll()
      req.onsuccess = () => resolve((req.result as LemurVoiceClip[] | undefined) ?? [])
      req.onerror = () => reject(req.error)
    })
    db.close()
    return clips.sort((a, b) => a.createdAt - b.createdAt)
  } catch {
    return []
  }
}

function trimLeadingSilence(buffer: AudioBuffer): AudioBuffer {
  try {
    const channels = buffer.numberOfChannels
    const length = buffer.length
    const sampleRate = buffer.sampleRate
    if (channels === 0 || length < sampleRate * 0.08) return buffer

    // Find peak amplitude to compute a sensible silence threshold
    let peak = 0
    for (let ch = 0; ch < channels; ch++) {
      const data = buffer.getChannelData(ch)
      for (let i = 0; i < length; i += 4) {
        const v = Math.abs(data[i])
        if (v > peak) peak = v
      }
    }
    if (peak < 0.008) return buffer

    const threshold = Math.max(0.012, peak * 0.06)
    let firstActive = 0
    outer: for (let i = 0; i < length; i++) {
      for (let ch = 0; ch < channels; ch++) {
        if (Math.abs(buffer.getChannelData(ch)[i]) >= threshold) {
          firstActive = i
          break outer
        }
      }
    }

    // Keep a small 15ms pre-roll so consonants aren't clipped
    const startSample = Math.max(0, firstActive - Math.floor(sampleRate * 0.015))
    // Only trim if there's more than 40ms of leading silence
    if (startSample < Math.floor(sampleRate * 0.04)) return buffer

    const newLength = length - startSample
    if (newLength < Math.floor(sampleRate * 0.04)) return buffer

    const AudioCtxCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtxCtor) return buffer

    // Use OfflineAudioContext-less AudioBuffer constructor when supported
    const trimmed = new AudioBuffer({
      length: newLength,
      numberOfChannels: channels,
      sampleRate,
    })
    for (let ch = 0; ch < channels; ch++) {
      const src = buffer.getChannelData(ch)
      trimmed.copyToChannel(src.subarray(startSample), ch)
    }
    return trimmed
  } catch {
    return buffer
  }
}

async function decodeAndCacheClip(clip: LemurVoiceClip): Promise<AudioBuffer | null> {
  const existing = decodedBuffers.get(clip.id)
  if (existing) return existing
  const decoded = await decodeAudioArrayBuffer(clip.data)
  if (!decoded) return null
  const trimmed = trimLeadingSilence(decoded)
  decodedBuffers.set(clip.id, trimmed)
  return trimmed
}

export async function preloadLemurVoices(): Promise<LemurVoiceClip[]> {
  if (preloadPromise) return preloadPromise
  preloadPromise = (async () => {
    const clips = await readAllClipsFromDb()
    cachedClips = clips
    notifyListeners()
    // Decode in background for instant 0ms tap latency
    await Promise.allSettled(clips.map((c) => decodeAndCacheClip(c)))
    return clips
  })()
  try {
    return await preloadPromise
  } finally {
    preloadPromise = null
  }
}

export async function saveLemurClip(input: {
  mood: LemurMood
  blob: Blob
  durationMs: number
  label?: string
  pitchRate?: number
}): Promise<LemurVoiceClip> {
  const arrayBuffer = await input.blob.arrayBuffer()
  const existingInMood = cachedClips.filter((c) => c.mood === input.mood)
  const clip: LemurVoiceClip = {
    id: `lv_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    mood: input.mood,
    label: input.label?.trim() || `Clip ${existingInMood.length + 1}`,
    mimeType: input.blob.type || 'audio/webm',
    data: arrayBuffer,
    durationMs: Math.max(100, Math.round(input.durationMs)),
    pitchRate: input.pitchRate ?? 1,
    createdAt: Date.now(),
  }

  const db = await openVoiceDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(clip)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()

  cachedClips = [...cachedClips, clip]
  notifyListeners()
  void decodeAndCacheClip(clip)
  return clip
}

export async function updateLemurClipPitch(id: string, pitchRate: number): Promise<void> {
  const target = cachedClips.find((c) => c.id === id)
  if (!target) return
  const updated: LemurVoiceClip = { ...target, pitchRate }

  const db = await openVoiceDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(updated)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()

  cachedClips = cachedClips.map((c) => (c.id === id ? updated : c))
  notifyListeners()
}

export async function deleteLemurClip(id: string): Promise<void> {
  const db = await openVoiceDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()

  decodedBuffers.delete(id)
  cachedClips = cachedClips.filter((c) => c.id !== id)
  notifyListeners()
}

function playFallbackHtmlAudio(clip: LemurVoiceClip): void {
  try {
    if (activeHtmlAudio) {
      activeHtmlAudio.pause()
      activeHtmlAudio = null
    }
    if (activeHtmlAudioUrl) {
      URL.revokeObjectURL(activeHtmlAudioUrl)
      activeHtmlAudioUrl = null
    }
    const blob = new Blob([clip.data], { type: clip.mimeType || 'audio/webm' })
    const url = URL.createObjectURL(blob)
    const audio = new Audio(url)
    audio.playbackRate = clip.pitchRate || 1
    activeHtmlAudio = audio
    activeHtmlAudioUrl = url
    audio.onended = () => {
      if (activeHtmlAudioUrl === url) {
        URL.revokeObjectURL(url)
        activeHtmlAudioUrl = null
        activeHtmlAudio = null
      }
    }
    void audio.play()
  } catch {
    // Silent fallback
  }
}

export async function previewLemurClip(clip: LemurVoiceClip): Promise<void> {
  const buffer = await decodeAndCacheClip(clip)
  if (buffer) {
    const played = playCustomAudioBuffer(buffer, {
      playbackRate: clip.pitchRate || 1,
      gain: 0.95,
      reverbSend: 0.14,
    })
    if (played) return
  }
  playFallbackHtmlAudio(clip)
}

/**
 * Plays a random custom voice clip for the given Lemur mood if one is recorded.
 * Returns `true` if a custom clip exists & was triggered, `false` to fall back to default synth.
 */
export function playCustomLemurVoice(mood: LemurMood): boolean {
  const pool = cachedClips.filter((c) => c.mood === mood)
  if (pool.length === 0) return false

  if (!isSoundEnabled()) return true
  triggerHaptic(MOOD_HAPTIC[mood])

  // Pick a random clip, avoiding repeating the exact same one twice in a row when pool >= 2
  const lastId = lastPlayedByMood[mood]
  const candidates = pool.length > 1 ? pool.filter((c) => c.id !== lastId) : pool
  const chosen = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0]
  lastPlayedByMood[mood] = chosen.id

  const cachedBuffer = decodedBuffers.get(chosen.id)
  if (cachedBuffer) {
    playCustomAudioBuffer(cachedBuffer, {
      playbackRate: chosen.pitchRate || 1,
      gain: 0.95,
      reverbSend: 0.14,
    })
    return true
  }

  // If not yet decoded (e.g., very first tap right after reload), decode & play immediately
  void decodeAndCacheClip(chosen).then((buf) => {
    if (buf) {
      playCustomAudioBuffer(buf, {
        playbackRate: chosen.pitchRate || 1,
        gain: 0.95,
        reverbSend: 0.14,
      })
    } else {
      playFallbackHtmlAudio(chosen)
    }
  })
  return true
}

export function pickSupportedAudioMimeType(): string | undefined {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return undefined
  const candidates = [
    'audio/mp4',
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
  ]
  return candidates.find((type) => {
    try {
      return MediaRecorder.isTypeSupported(type)
    } catch {
      return false
    }
  })
}
