import { Camera, Flashlight, FlashlightOff, ImageUp, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import {
  type ActiveCameraSession,
  decodeBarcodeFromFile,
  openScannerCamera,
  startRoiBarcodeLoop,
} from '../utils/barcodeEngine'
import { playSetComplete, playUiTick } from '../utils/soundEngine'
import { useVisualViewport } from '../utils/useVisualViewport'

interface CameraBarcodeScannerModalProps {
  onDetected: (barcode: string) => void
  onClose: () => void
}

export function CameraBarcodeScannerModal({
  onDetected,
  onClose,
}: CameraBarcodeScannerModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const sessionRef = useRef<ActiveCameraSession | null>(null)
  const stopLoopRef = useRef<(() => void) | null>(null)
  const detectedRef = useRef(false)
  const cssZoomRef = useRef<number>(1)

  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [zoomLevel, setZoomLevel] = useState<1 | 2>(1)
  const [usingCssZoom, setUsingCssZoom] = useState(false)
  const [photoDecoding, setPhotoDecoding] = useState(false)

  const cleanupScanner = () => {
    stopLoopRef.current?.()
    stopLoopRef.current = null
    sessionRef.current?.stop()
    sessionRef.current = null
  }

  useEffect(() => {
    let active = true
    detectedRef.current = false
    cssZoomRef.current = 1

    async function init() {
      const videoEl = videoRef.current
      if (!videoEl) return

      try {
        const session = await openScannerCamera(videoEl)
        if (!active) {
          session.stop()
          return
        }

        sessionRef.current = session
        setTorchSupported(session.capabilities.torchSupported)
        setStatus('scanning')

        stopLoopRef.current = startRoiBarcodeLoop({
          videoEl,
          getCssZoomFactor: () => cssZoomRef.current,
          intervalMs: 145, // ~7 fps ROI decode
          onDetected: (code) => {
            if (!active || detectedRef.current) return
            detectedRef.current = true
            playSetComplete()
            cleanupScanner()
            onDetected(code)
          },
        })
      } catch (err) {
        if (!active) return
        setStatus('error')
        const name = err instanceof Error ? err.name : ''
        const msg = err instanceof Error ? err.message : ''
        if (msg === 'CAMERA_UNSUPPORTED') {
          setErrorMsg(
            tr(
              'Kamera wird in diesem Browser nicht unterstützt (HTTPS erforderlich). Nutze „Foto scannen“ oder tippe den Code manuell ein.',
              'Camera is not available in this browser (HTTPS required). Use "Scan photo" or enter the code manually.'
            )
          )
        } else if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMsg(
            tr(
              'Kamerazugriff wurde abgelehnt. Bitte erlaube die Kamera in den Einstellungen oder nutze „Foto scannen“.',
              'Camera permission was denied. Please allow camera access in your browser settings or use "Scan photo".'
            )
          )
        } else {
          setErrorMsg(
            tr(
              'Kamera konnte nicht gestartet werden. Du kannst stattdessen ein Foto vom Barcode scannen.',
              'Could not start camera. You can scan a barcode from a photo instead.'
            )
          )
        }
      }
    }

    void init()

    return () => {
      active = false
      cleanupScanner()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleToggleTorch = async () => {
    const session = sessionRef.current
    if (!session) return
    const next = !torchOn
    const ok = await session.setTorch(next)
    if (ok) {
      playUiTick()
      setTorchOn(next)
    } else {
      setTorchSupported(false)
    }
  }

  const handleToggleZoom = async () => {
    const session = sessionRef.current
    const next: 1 | 2 = zoomLevel === 1 ? 2 : 1
    playUiTick()
    setZoomLevel(next)

    if (session) {
      const { appliedHardware } = await session.setZoom(next)
      if (appliedHardware) {
        setUsingCssZoom(false)
        cssZoomRef.current = 1
        return
      }
    }

    // Fallback to clean CSS preview zoom + narrower ROI crop
    setUsingCssZoom(next === 2)
    cssZoomRef.current = next
  }

  const handleDecodeFromPhoto = async (file: File) => {
    setPhotoDecoding(true)
    setErrorMsg(null)
    try {
      const code = await decodeBarcodeFromFile(file)
      if (code) {
        playSetComplete()
        cleanupScanner()
        onDetected(code)
      } else {
        setErrorMsg(
          tr(
            'Kein gültiger EAN/UPC-Barcode im Bild erkannt. Bitte näher und schärfer fotografieren.',
            'No valid EAN/UPC barcode found in photo. Please take a closer, sharper picture.'
          )
        )
      }
    } catch {
      setErrorMsg(
        tr(
          'Kein Barcode im Bild erkannt. Bitte bei gutem Licht gerade auf den Strichcode halten.',
          'No barcode detected in image. Try holding straight over the barcode in good light.'
        )
      )
    } finally {
      setPhotoDecoding(false)
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr('Barcode-Scanner', 'Barcode scanner')}
      style={{
        top: vp.offsetTop,
        height: vp.height,
      }}
      className="fixed inset-x-0 z-50 bg-[#000000] flex flex-col overflow-hidden"
    >
      {/* Safe-Area Top Bar */}
      <header className="relative z-20 flex items-center justify-between px-4 pb-3 pt-safe-header bg-[#000000]/85 backdrop-blur-md border-b border-white/[0.1]">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-[#FFFFFF]" />
          <div>
            <h2 className="text-sm font-bold text-[#FFFFFF] leading-tight">
              {tr('Barcode scannen', 'Scan barcode')}
            </h2>
            <div className="font-tech text-[10px] tracking-[0.12em] text-[#7D7D7D] uppercase">
              WASM · EAN / UPC
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {status === 'scanning' && (
            <button
              type="button"
              onClick={() => void handleToggleZoom()}
              aria-label={tr('Zoom umschalten', 'Toggle zoom')}
              className={`touch-btn h-9 px-3 rounded-full border font-tech text-xs font-bold flex items-center justify-center ${
                zoomLevel === 2
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                  : 'bg-[#1A1A1A] border-white/[0.14] text-[#FFFFFF]'
              }`}
            >
              {zoomLevel}x
            </button>
          )}
          {torchSupported && (
            <button
              type="button"
              onClick={() => void handleToggleTorch()}
              aria-label={tr('Taschenlampe', 'Flashlight')}
              className={`touch-btn w-9 h-9 rounded-full border flex items-center justify-center ${
                torchOn
                  ? 'bg-[#FFFFFF] border-[#FFFFFF] text-[#000000]'
                  : 'bg-[#1A1A1A] border-white/[0.14] text-[#FFFFFF]'
              }`}
            >
              {torchOn ? <Flashlight className="w-4 h-4" /> : <FlashlightOff className="w-4 h-4" />}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              cleanupScanner()
              onClose()
            }}
            aria-label={tr('Schließen', 'Close')}
            className="touch-btn w-9 h-9 rounded-full bg-[#1A1A1A] border border-white/[0.14] flex items-center justify-center text-[#FFFFFF]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Live Camera Viewport */}
      <div className="relative flex-1 bg-[#000000] overflow-hidden flex items-center justify-center">
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          style={{
            transform: usingCssZoom ? 'scale(2)' : 'scale(1)',
            transition: 'transform 180ms ease-out',
          }}
          className={`w-full h-full object-cover ${status === 'error' ? 'opacity-20' : 'opacity-100'}`}
        />

        {/* ROI Scanning Viewfinder Frame */}
        {status !== 'error' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
            <div className="relative w-full max-w-[300px] h-[148px] rounded-2xl border border-white/25 shadow-[0_0_0_9999px_rgba(0,0,0,0.56)]">
              {/* Crisp corner brackets */}
              <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-[3px] border-l-[3px] border-[#FFFFFF] rounded-tl-xl" />
              <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-[3px] border-r-[3px] border-[#FFFFFF] rounded-tr-xl" />
              <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-[3px] border-l-[3px] border-[#FFFFFF] rounded-bl-xl" />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-[3px] border-r-[3px] border-[#FFFFFF] rounded-br-xl" />

              {/* Nothing-red active laser scan line */}
              <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[2px] bg-[#D71921] shadow-[0_0_12px_#D71921] n-pulse" />
            </div>

            <div className="mt-5 px-4 py-1.5 rounded-full bg-[#000000]/80 backdrop-blur-md border border-white/[0.12] font-tech text-[11px] text-[#FFFFFF]">
              {status === 'starting'
                ? tr('KAMERA WIRD GESTARTET…', 'STARTING CAMERA…')
                : tr('EAN / UPC IN DEN RAHMEN HALTEN', 'ALIGN EAN / UPC INSIDE FRAME')}
            </div>
          </div>
        )}

        {/* Error Overlay */}
        {status === 'error' && errorMsg && (
          <div className="absolute inset-x-4 max-w-sm mx-auto n-card p-5 text-center space-y-3">
            <Camera className="w-7 h-7 text-[#8E8E8E] mx-auto" />
            <p className="text-xs text-[#CCCCCC] leading-relaxed">{errorMsg}</p>
          </div>
        )}

        {/* Inline non-fatal photo decode notice */}
        {status !== 'error' && errorMsg && (
          <div className="absolute bottom-4 inset-x-4 max-w-sm mx-auto rounded-2xl bg-[#111111]/92 border border-white/[0.16] px-3.5 py-2.5 text-center text-xs text-[#CCCCCC]">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Bottom Bar: Scan from Photo Fallback + Manual */}
      <footer className="relative z-20 px-4 pt-3 pb-safe bg-[#000000]/92 border-t border-white/[0.1] flex items-center gap-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void handleDecodeFromPhoto(f)
            e.target.value = ''
          }}
        />
        <button
          type="button"
          disabled={photoDecoding}
          onClick={() => fileInputRef.current?.click()}
          className="touch-btn flex-1 h-11 rounded-full bg-[#1A1A1A] border border-white/[0.16] text-xs font-semibold text-[#FFFFFF] flex items-center justify-center gap-1.5"
        >
          <ImageUp className="w-4 h-4" />
          <span>
            {photoDecoding
              ? tr('Lese Barcode…', 'Reading barcode…')
              : tr('Foto scannen', 'Scan photo')}
          </span>
        </button>

        <button
          type="button"
          onClick={() => {
            cleanupScanner()
            onClose()
          }}
          className="touch-btn h-11 px-5 rounded-full bg-[#FFFFFF] text-[#000000] text-xs font-bold"
        >
          {tr('Manuell', 'Manual')}
        </button>
      </footer>
    </div>
  )
}
