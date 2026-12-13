import { BrowserMultiFormatReader, type IScannerControls } from '@zxing/browser'
import { BarcodeFormat, DecodeHintType } from '@zxing/library'
import { Camera, Flashlight, FlashlightOff, ImageUp, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useLanguage } from '../i18n/LanguageContext'
import { playDigitalBlip, unlockAudio, vibrateDevice } from '../utils/audioFeedback'
import { useVisualViewport } from '../utils/useVisualViewport'

interface CameraBarcodeScannerModalProps {
  onDetected: (barcode: string) => void
  onClose: () => void
}

const BARCODE_FORMATS = [
  BarcodeFormat.EAN_13,
  BarcodeFormat.EAN_8,
  BarcodeFormat.UPC_A,
  BarcodeFormat.UPC_E,
  BarcodeFormat.CODE_128,
]

function createConfiguredReader(): BrowserMultiFormatReader {
  const hints = new Map<DecodeHintType, unknown>()
  hints.set(DecodeHintType.POSSIBLE_FORMATS, BARCODE_FORMATS)
  hints.set(DecodeHintType.TRY_HARDER, true)
  return new BrowserMultiFormatReader(hints, {
    delayBetweenScanAttempts: 180,
    delayBetweenScanSuccess: 500,
  })
}

export function CameraBarcodeScannerModal({
  onDetected,
  onClose,
}: CameraBarcodeScannerModalProps) {
  const { tr } = useLanguage()
  const vp = useVisualViewport()
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const controlsRef = useRef<IScannerControls | null>(null)
  const detectedRef = useRef(false)

  const [status, setStatus] = useState<'starting' | 'scanning' | 'error'>('starting')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [photoDecoding, setPhotoDecoding] = useState(false)

  const stopCamera = () => {
    try {
      controlsRef.current?.stop()
    } catch {
      // ignore
    }
    controlsRef.current = null

    const videoEl = videoRef.current
    if (videoEl && videoEl.srcObject) {
      const stream = videoEl.srcObject as MediaStream
      stream.getTracks().forEach((t) => t.stop())
      videoEl.srcObject = null
    }
  }

  useEffect(() => {
    let active = true
    detectedRef.current = false
    unlockAudio()

    async function startScanner() {
      if (
        typeof navigator === 'undefined' ||
        !navigator.mediaDevices ||
        !navigator.mediaDevices.getUserMedia
      ) {
        if (!active) return
        setStatus('error')
        setErrorMsg(
          tr(
            'Kamera wird in diesem Browser nicht unterstützt (HTTPS erforderlich). Nutze „Foto scannen“ oder tippe den Code manuell ein.',
            'Camera is not available in this browser (HTTPS required). Use "Scan photo" or enter the code manually.'
          )
        )
        return
      }

      const videoEl = videoRef.current
      if (!videoEl) return

      const reader = createConfiguredReader()
      const constraints: MediaStreamConstraints = {
        audio: false,
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      }

      try {
        const controls = await reader.decodeFromConstraints(
          constraints,
          videoEl,
          (result) => {
            if (!active || detectedRef.current || !result) return
            const raw = result.getText().replace(/\D/g, '').trim()
            if (raw.length < 6) return
            detectedRef.current = true
            playDigitalBlip(false)
            vibrateDevice(45)
            stopCamera()
            onDetected(raw)
          }
        )

        if (!active) {
          controls.stop()
          return
        }

        controlsRef.current = controls
        setStatus('scanning')

        // Check flashlight (torch) capability on active track
        try {
          const stream = videoEl.srcObject as MediaStream | null
          const track = stream?.getVideoTracks()[0]
          const caps = track?.getCapabilities?.() as { torch?: boolean } | undefined
          if (caps?.torch) {
            setTorchSupported(true)
          }
        } catch {
          // Torch not supported on this browser/device
        }
      } catch (err) {
        if (!active) return
        setStatus('error')
        const name = err instanceof Error ? err.name : ''
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setErrorMsg(
            tr(
              'Kamerazugriff wurde abgelehnt. Bitte erlaube die Kamera in den Safari-/iPhone-Einstellungen oder nutze „Foto scannen“.',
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

    void startScanner()

    return () => {
      active = false
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleToggleTorch = async () => {
    const videoEl = videoRef.current
    const stream = videoEl?.srcObject as MediaStream | null
    const track = stream?.getVideoTracks()[0]
    if (!track) return
    try {
      const next = !torchOn
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      setTorchSupported(false)
    }
  }

  const handleDecodeFromPhoto = async (file: File) => {
    setPhotoDecoding(true)
    setErrorMsg(null)
    const url = URL.createObjectURL(file)
    try {
      const reader = createConfiguredReader()
      const res = await reader.decodeFromImageUrl(url)
      const code = res.getText().replace(/\D/g, '').trim()
      if (code.length >= 6) {
        playDigitalBlip(false)
        vibrateDevice(45)
        stopCamera()
        onDetected(code)
      } else {
        setErrorMsg(
          tr(
            'Kein gültiger Barcode im Bild erkannt. Bitte näher und schärfer fotografieren.',
            'No valid barcode found in photo. Please take a closer, sharper picture.'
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
      URL.revokeObjectURL(url)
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
          <h2 className="text-base font-bold text-[#FFFFFF]">
            {tr('Barcode scannen', 'Scan barcode')}
          </h2>
        </div>

        <div className="flex items-center gap-2">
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
              stopCamera()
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
          className={`w-full h-full object-cover ${status === 'error' ? 'opacity-20' : 'opacity-100'}`}
        />

        {/* Scanning Viewfinder Frame */}
        {status !== 'error' && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6">
            <div className="relative w-full max-w-[300px] h-[160px] rounded-2xl border border-white/25 shadow-[0_0_0_9999px_rgba(0,0,0,0.52)]">
              {/* Crisp corner brackets */}
              <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-[3px] border-l-[3px] border-[#FFFFFF] rounded-tl-xl" />
              <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-[3px] border-r-[3px] border-[#FFFFFF] rounded-tr-xl" />
              <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-[3px] border-l-[3px] border-[#FFFFFF] rounded-bl-xl" />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-[3px] border-r-[3px] border-[#FFFFFF] rounded-br-xl" />

              {/* Subtle animated red laser line */}
              <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 h-[2px] bg-[#D71921] shadow-[0_0_12px_#D71921] n-pulse" />
            </div>

            <div className="mt-5 px-4 py-1.5 rounded-full bg-[#000000]/75 backdrop-blur-md border border-white/[0.12] text-xs font-medium text-[#FFFFFF]">
              {status === 'starting'
                ? tr('Kamera wird gestartet…', 'Starting camera…')
                : tr('EAN-Barcode in den Rahmen halten', 'Align EAN barcode inside frame')}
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

      {/* Bottom Bar: Scan from Photo Fallback + Cancel */}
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
            stopCamera()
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
