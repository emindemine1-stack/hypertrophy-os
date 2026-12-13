import type { HypertrophyStoreState } from '../types/hypertrophy'

const DB_NAME = 'hypertrophy_os_idb'
const DB_VERSION = 1
const STORE_NAME = 'app_state'
const STATE_KEY = 'primary_v2'
const FALLBACK_LS_KEY = 'hypertrophy_os_fallback_v2'

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME)
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('IndexedDB open failed'))
  })
}

export async function loadPersistedState(): Promise<HypertrophyStoreState | null> {
  try {
    const db = await openDatabase()
    const result = await new Promise<HypertrophyStoreState | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const store = tx.objectStore(STORE_NAME)
      const req = store.get(STATE_KEY)
      req.onsuccess = () => resolve((req.result as HypertrophyStoreState | undefined) ?? null)
      req.onerror = () => reject(req.error)
    })
    db.close()
    if (result) return result
  } catch {
    // Fallback to localStorage below
  }

  try {
    const raw = window.localStorage.getItem(FALLBACK_LS_KEY)
    if (!raw) return null
    return JSON.parse(raw) as HypertrophyStoreState
  } catch {
    return null
  }
}

export async function savePersistedState(state: HypertrophyStoreState): Promise<void> {
  try {
    window.localStorage.setItem(FALLBACK_LS_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota errors on fallback
  }

  try {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      const store = tx.objectStore(STORE_NAME)
      store.put(state, STATE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // Fallback already saved
  }
}

export async function clearPersistedState(): Promise<void> {
  try {
    window.localStorage.removeItem(FALLBACK_LS_KEY)
  } catch {
    // ignore
  }
  try {
    const db = await openDatabase()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite')
      tx.objectStore(STORE_NAME).delete(STATE_KEY)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    // ignore
  }
}

export function exportStateJson(state: HypertrophyStoreState): void {
  const blob = new Blob(
    [
      JSON.stringify(
        {
          app: 'HYPERTROPHY OS',
          exportedAt: new Date().toISOString(),
          state,
        },
        null,
        2
      ),
    ],
    { type: 'application/json' }
  )
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `hypertrophy-os-backup-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function parseImportedBackupJson(rawText: string): HypertrophyStoreState | null {
  try {
    const parsed = JSON.parse(rawText) as { state?: HypertrophyStoreState } | HypertrophyStoreState
    const candidate =
      parsed && typeof parsed === 'object' && 'state' in parsed && parsed.state
        ? parsed.state
        : (parsed as HypertrophyStoreState)
    if (
      candidate &&
      typeof candidate === 'object' &&
      candidate.program &&
      Array.isArray(candidate.exercises)
    ) {
      return {
        ...candidate,
        active_workout: candidate.active_workout ?? null,
        onboarding_completed: true,
      }
    }
    return null
  } catch {
    return null
  }
}
