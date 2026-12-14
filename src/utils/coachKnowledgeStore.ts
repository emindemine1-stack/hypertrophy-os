// ============================================================================
// HYPERTROPHY OS — Local Coach Knowledge Store (IndexedDB) + Client PDF Parser
// Lets each user privately upload PDFs / TXT / MD / Notes on their own device.
// Uses lazy-loaded pdfjs-dist so initial bundle size stays untouched.
// ============================================================================

export interface UserCoachDoc {
  id: string
  title: string
  sourceType: 'pdf' | 'text' | 'note'
  fileName?: string
  pageCount?: number
  charCount: number
  text: string
  enabled: boolean
  addedAt: number
}

const DB_NAME = 'hypertrophy_os_coach_docs_v1'
const STORE_NAME = 'docs'
const MAX_DOC_CHARS = 120_000
const MAX_EXTRACTED_PAGES = 120

function openCoachDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = window.indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error ?? new Error('Failed to open coach docs DB'))
  })
}

export async function loadUserCoachDocs(): Promise<UserCoachDoc[]> {
  try {
    const db = await openCoachDb()
    const docs = await new Promise<UserCoachDoc[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly')
      const req = tx.objectStore(STORE_NAME).getAll()
      req.onsuccess = () => resolve((req.result as UserCoachDoc[]) ?? [])
      req.onerror = () => reject(req.error)
    })
    db.close()
    return docs.sort((a, b) => b.addedAt - a.addedAt)
  } catch {
    return []
  }
}

export async function saveUserCoachDoc(doc: UserCoachDoc): Promise<void> {
  const db = await openCoachDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).put(doc)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function deleteUserCoachDoc(id: string): Promise<void> {
  const db = await openCoachDb()
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite')
    tx.objectStore(STORE_NAME).delete(id)
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
  db.close()
}

export async function toggleUserCoachDoc(id: string, enabled: boolean): Promise<void> {
  const docs = await loadUserCoachDocs()
  const target = docs.find((d) => d.id === id)
  if (!target) return
  await saveUserCoachDoc({ ...target, enabled })
}

function cleanExtractedText(raw: string): string {
  return raw
    .split('\0')
    .join(' ')
    .replace(/[\r\t]+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

export interface PdfExtractResult {
  text: string
  pageCount: number
  truncated: boolean
  isScannedLikely: boolean
}

/**
 * Extracts selectable text from a PDF file locally in the browser using pdfjs-dist.
 * Worker is bundled via Vite URL import so it works offline & on GitHub Pages.
 */
export async function extractTextFromPdfFile(file: File): Promise<PdfExtractResult> {
  const pdfjsLib = await import('pdfjs-dist')
  const workerUrl = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  if (pdfjsLib.GlobalWorkerOptions.workerSrc !== workerUrl) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl
  }

  const buffer = await file.arrayBuffer()
  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
  })
  const pdf = await loadingTask.promise
  const totalPages = pdf.numPages
  const pagesToRead = Math.min(totalPages, MAX_EXTRACTED_PAGES)

  const parts: string[] = []
  let totalChars = 0
  let truncated = totalPages > MAX_EXTRACTED_PAGES

  for (let p = 1; p <= pagesToRead; p++) {
    const page = await pdf.getPage(p)
    const content = await page.getTextContent()
    const line = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim()

    if (line.length > 0) {
      const chunk = `[p.${p}] ${line}`
      if (totalChars + chunk.length > MAX_DOC_CHARS) {
        parts.push(chunk.slice(0, Math.max(0, MAX_DOC_CHARS - totalChars)))
        truncated = true
        break
      }
      parts.push(chunk)
      totalChars += chunk.length + 1
    }
  }

  const text = cleanExtractedText(parts.join('\n'))
  return {
    text,
    pageCount: totalPages,
    truncated,
    isScannedLikely: text.length < 80,
  }
}

export async function extractTextFromPlainFile(file: File): Promise<{ text: string; truncated: boolean }> {
  const raw = await file.text()
  const cleaned = cleanExtractedText(raw)
  if (cleaned.length > MAX_DOC_CHARS) {
    return { text: cleaned.slice(0, MAX_DOC_CHARS), truncated: true }
  }
  return { text: cleaned, truncated: false }
}

/**
 * Selects the most relevant excerpts from enabled user-uploaded docs based on
 * the current conversation query so prompts stay fast, focused, and within token limits.
 */
export function buildUserDocsPromptContext(
  docs: UserCoachDoc[],
  queryText: string,
  maxTotalChars = 14_000
): string {
  const active = docs.filter((d) => d.enabled && d.text.trim().length > 0)
  if (active.length === 0) return ''

  const tokens = queryText
    .toLowerCase()
    .replace(/[^a-z0-9äöüß\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3)

  const perDocBudget = Math.max(1800, Math.floor(maxTotalChars / active.length))
  const sections: string[] = []

  for (const doc of active) {
    if (doc.text.length <= perDocBudget) {
      sections.push(`=== USER KNOWLEDGE DOC: ${doc.title} ===\n${doc.text}`)
      continue
    }

    // Split into ~700-char chunks and rank by keyword overlap with user query
    const chunkSize = 700
    const chunks: { idx: number; text: string; score: number }[] = []
    for (let i = 0; i < doc.text.length; i += chunkSize) {
      const slice = doc.text.slice(i, i + chunkSize)
      const lower = slice.toLowerCase()
      let score = i === 0 ? 2 : 0 // slight bias for intro/overview
      for (const t of tokens) {
        if (lower.includes(t)) score += 3
      }
      chunks.push({ idx: i, text: slice, score })
    }

    chunks.sort((a, b) => b.score - a.score || a.idx - b.idx)
    const picked: typeof chunks = []
    let used = 0
    for (const c of chunks) {
      if (used + c.text.length > perDocBudget) break
      picked.push(c)
      used += c.text.length + 5
    }
    picked.sort((a, b) => a.idx - b.idx)
    sections.push(
      `=== USER KNOWLEDGE DOC: ${doc.title} (relevant excerpts) ===\n${picked.map((p) => p.text).join('\n...\n')}`
    )
  }

  return sections.join('\n\n')
}
