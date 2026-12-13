import { useEffect, useState } from 'react'

export interface VisualViewportState {
  height: number
  offsetTop: number
  keyboardHeight: number
  isKeyboardOpen: boolean
}

function readViewport(): VisualViewportState {
  if (typeof window === 'undefined') {
    return { height: 800, offsetTop: 0, keyboardHeight: 0, isKeyboardOpen: false }
  }
  const vv = window.visualViewport
  if (!vv) {
    return {
      height: window.innerHeight,
      offsetTop: 0,
      keyboardHeight: 0,
      isKeyboardOpen: false,
    }
  }
  const height = Math.round(vv.height)
  const offsetTop = Math.max(0, Math.round(vv.offsetTop))
  const keyboardHeight = Math.max(0, Math.round(window.innerHeight - vv.height))
  // Soft keyboards are typically 220–360px; ignore small iOS Safari toolbar shifts (<120px)
  const isKeyboardOpen = keyboardHeight > 120
  return { height, offsetTop, keyboardHeight, isKeyboardOpen }
}

/**
 * Tracks the real visible area above the iOS/Android virtual keyboard via window.visualViewport.
 * Prevents fixed modals and inputs from getting trapped behind the iPhone keyboard.
 */
export function useVisualViewport(): VisualViewportState {
  const [vp, setVp] = useState<VisualViewportState>(() => readViewport())

  useEffect(() => {
    const vv = window.visualViewport
    const update = () => {
      const next = readViewport()
      setVp((prev) =>
        prev.height === next.height &&
        prev.offsetTop === next.offsetTop &&
        prev.isKeyboardOpen === next.isKeyboardOpen
          ? prev
          : next
      )
    }

    update()
    window.addEventListener('resize', update)
    if (vv) {
      vv.addEventListener('resize', update)
      vv.addEventListener('scroll', update)
    }

    return () => {
      window.removeEventListener('resize', update)
      if (vv) {
        vv.removeEventListener('resize', update)
        vv.removeEventListener('scroll', update)
      }
    }
  }, [])

  return vp
}

/**
 * Keeps focused inputs/textareas smoothly centered in the visible viewport above the mobile keyboard.
 */
export function useKeyboardAutoScroll(): void {
  useEffect(() => {
    let timerId: number | null = null

    const handleFocusIn = (e: FocusEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      const tag = target.tagName
      if (tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') return
      if (target instanceof HTMLInputElement && (target.type === 'range' || target.type === 'checkbox')) {
        return
      }

      if (timerId !== null) window.clearTimeout(timerId)
      // Wait briefly for the iOS keyboard animation to resize visualViewport
      timerId = window.setTimeout(() => {
        try {
          target.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' })
        } catch {
          // Ignore older browser fallback
        }
      }, 180)
    }

    document.addEventListener('focusin', handleFocusIn, { passive: true })
    return () => {
      document.removeEventListener('focusin', handleFocusIn)
      if (timerId !== null) window.clearTimeout(timerId)
    }
  }, [])
}
