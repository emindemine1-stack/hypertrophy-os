import { BarcodeDetector } from 'barcode-detector/ponyfill'

// ============================================================================
// HYPERTROPHY OS — High-Performance WASM Barcode Engine
// Strictly restricted to retail 1D formats (EAN-13, EAN-8, UPC-A, UPC-E)
// ============================================================================

export const RETAIL_BARCODE_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e'] as const

export interface CameraCapabilitiesInfo {
  torchSupported: boolean
  hardwareZoomSupported: boolean
  minZoom: number
  maxZoom: number
}

export interface ActiveCameraSession {
  stream: MediaStream
  track: MediaStreamTrack | null
  capabilities: CameraCapabilitiesInfo
  stop: () => void
  setTorch: (enabled: boolean) => Promise<boolean>
  setZoom: (zoomLevel: 1 | 2) => Promise<{ appliedHardware: boolean }>
}

interface ExtendedMediaTrackCapabilities extends MediaTrackCapabilities {
  torch?: boolean
  zoom?: { min?: number; max?: number; step?: number }
  focusMode?: string[]
}

let sharedDetector: BarcodeDetector | null = null

export function getRetailBarcodeDetector(): BarcodeDetector {
  if (!sharedDetector) {
    sharedDetector = new BarcodeDetector({
      formats: [...RETAIL_BARCODE_FORMATS],
    })
  }
  return sharedDetector
}

/**
 * Opens rear camera at 1280x720 (ideal 1920x1080) and enables continuous autofocus when supported.
 */
export async function openScannerCamera(videoEl: HTMLVideoElement): Promise<ActiveCameraSession> {
  if (
    typeof navigator === 'undefined' ||
    !navigator.mediaDevices ||
    !navigator.mediaDevices.getUserMedia
  ) {
    throw new Error('CAMERA_UNSUPPORTED')
  }

  let stream: MediaStream
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { min: 1280, ideal: 1920 },
        height: { min: 720, ideal: 1080 },
      },
    })
  } catch {
    // Graceful fallback if min 1280x720 is rejected by an older front/rear sensor
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1280 },
        height: { ideal: 720 },
      },
    })
  }

  videoEl.srcObject = stream
  videoEl.setAttribute('playsinline', 'true')
  videoEl.muted = true
  await videoEl.play()

  const track = stream.getVideoTracks()[0] ?? null
  let caps: ExtendedMediaTrackCapabilities | undefined
  try {
    caps = track?.getCapabilities?.() as ExtendedMediaTrackCapabilities | undefined
  } catch {
    caps = undefined
  }

  // Enable continuous autofocus if supported
  if (track && Array.isArray(caps?.focusMode) && caps.focusMode.includes('continuous')) {
    try {
      await track.applyConstraints({
        advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
      })
    } catch {
      // Non-fatal
    }
  }

  const minZoom = typeof caps?.zoom?.min === 'number' ? caps.zoom.min : 1
  const maxZoom = typeof caps?.zoom?.max === 'number' ? caps.zoom.max : 1
  const hardwareZoomSupported = Boolean(caps?.zoom && maxZoom >= 1.5)

  const capabilities: CameraCapabilitiesInfo = {
    torchSupported: Boolean(caps?.torch),
    hardwareZoomSupported,
    minZoom,
    maxZoom,
  }

  const stop = () => {
    stream.getTracks().forEach((t) => {
      try {
        t.stop()
      } catch {
        // ignore
      }
    })
    if (videoEl.srcObject === stream) {
      videoEl.srcObject = null
    }
  }

  const setTorch = async (enabled: boolean): Promise<boolean> => {
    if (!track || !capabilities.torchSupported) return false
    try {
      await track.applyConstraints({
        advanced: [{ torch: enabled } as MediaTrackConstraintSet],
      })
      return true
    } catch {
      return false
    }
  }

  const setZoom = async (zoomLevel: 1 | 2): Promise<{ appliedHardware: boolean }> => {
    if (!track || !capabilities.hardwareZoomSupported) {
      return { appliedHardware: false }
    }
    const target = Math.min(capabilities.maxZoom, Math.max(capabilities.minZoom, zoomLevel))
    try {
      await track.applyConstraints({
        advanced: [{ zoom: target } as MediaTrackConstraintSet],
      })
      return { appliedHardware: true }
    } catch {
      return { appliedHardware: false }
    }
  }

  return {
    stream,
    track,
    capabilities,
    stop,
    setTorch,
    setZoom,
  }
}

export interface RoiScanLoopOptions {
  videoEl: HTMLVideoElement
  getCssZoomFactor: () => number
  onDetected: (code: string) => void
  intervalMs?: number // default 145 ms (~7 fps)
}

/**
 * Starts a throttled (~6-8 fps) ROI scanning loop.
 * Crops the central scan band into an offscreen canvas before calling detector.detect()
 * to save battery and prevent accidental edge scans.
 */
export function startRoiBarcodeLoop({
  videoEl,
  getCssZoomFactor,
  onDetected,
  intervalMs = 145,
}: RoiScanLoopOptions): () => void {
  const detector = getRetailBarcodeDetector()
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { willReadFrequently: false })

  let stopped = false
  let rafId = 0
  let lastScanAt = 0
  let busy = false

  const tick = (now: number) => {
    if (stopped) return
    rafId = window.requestAnimationFrame(tick)

    if (busy || now - lastScanAt < intervalMs) return
    if (videoEl.readyState < 2 || videoEl.videoWidth === 0 || videoEl.videoHeight === 0 || !ctx) {
      return
    }

    lastScanAt = now
    busy = true

    const vw = videoEl.videoWidth
    const vh = videoEl.videoHeight
    const cssZoom = Math.max(1, getCssZoomFactor())

    // Central horizontal scan band (80% width, 34% height), narrowed further if CSS 2x zoom is active
    const roiW = Math.max(240, Math.round((vw * 0.82) / cssZoom))
    const roiH = Math.max(140, Math.round((vh * 0.36) / cssZoom))
    const sx = Math.max(0, Math.round((vw - roiW) / 2))
    const sy = Math.max(0, Math.round((vh - roiH) / 2))

    // Cap offscreen canvas width at 960px for crisp barcode bars + fast WASM decode
    const scale = roiW > 960 ? 960 / roiW : 1
    const dw = Math.round(roiW * scale)
    const dh = Math.round(roiH * scale)

    if (canvas.width !== dw || canvas.height !== dh) {
      canvas.width = dw
      canvas.height = dh
    }

    try {
      ctx.drawImage(videoEl, sx, sy, roiW, roiH, 0, 0, dw, dh)
    } catch {
      busy = false
      return
    }

    detector
      .detect(canvas)
      .then((barcodes) => {
        if (stopped || !barcodes || barcodes.length === 0) return
        for (const b of barcodes) {
          const digits = (b.rawValue ?? '').replace(/\D/g, '').trim()
          if (digits.length >= 8 && digits.length <= 14) {
            stopped = true
            window.cancelAnimationFrame(rafId)
            onDetected(digits)
            return
          }
        }
      })
      .catch(() => {
        // Ignore transient frame decode errors
      })
      .finally(() => {
        busy = false
      })
  }

  rafId = window.requestAnimationFrame(tick)

  return () => {
    stopped = true
    window.cancelAnimationFrame(rafId)
  }
}

/**
 * Decodes a retail barcode (EAN-13/8, UPC-A/E) from a still image file using the WASM detector.
 */
export async function decodeBarcodeFromFile(file: File): Promise<string | null> {
  const detector = getRetailBarcodeDetector()

  // Prefer ImageBitmap when available
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file)
      try {
        const results = await detector.detect(bitmap)
        for (const r of results) {
          const digits = (r.rawValue ?? '').replace(/\D/g, '').trim()
          if (digits.length >= 8 && digits.length <= 14) return digits
        }
      } finally {
        bitmap.close()
      }
    } catch {
      // Fallback to HTMLImageElement below
    }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image()
      el.onload = () => resolve(el)
      el.onerror = () => reject(new Error('Image load failed'))
      el.src = url
    })
    const results = await detector.detect(img)
    for (const r of results) {
      const digits = (r.rawValue ?? '').replace(/\D/g, '').trim()
      if (digits.length >= 8 && digits.length <= 14) return digits
    }
    return null
  } finally {
    URL.revokeObjectURL(url)
  }
}
