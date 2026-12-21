import { useState, useCallback, useEffect, useRef } from 'react'
import ReactCrop, { type PercentCrop, convertToPixelCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'
import { normalizeImage, type NormalizedImage } from '../../utils/normalizeImage'

interface PhotoCropperProps {
  file: File
  onConfirm: (blob: Blob) => void
  onCancel: () => void
}

// Por defecto: la imagen entera.
const FULL: PercentCrop = { unit: '%', x: 0, y: 0, width: 100, height: 100 }

function isFull(c: PercentCrop | undefined): boolean {
  if (!c) return true
  return c.x <= 0.5 && c.y <= 0.5 && c.width >= 99.5 && c.height >= 99.5
}

export default function PhotoCropper({ file, onConfirm, onCancel }: PhotoCropperProps) {
  const [crop, setCrop] = useState<PercentCrop>(FULL)
  const cropRef = useRef<PercentCrop>(FULL)
  const [rotation, setRotation] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const [prepared, setPrepared] = useState<NormalizedImage | null>(null)
  const [src, setSrc] = useState<string | null>(null)
  const imgRef = useRef<HTMLImageElement>(null)

  // Cerrar el teclado: el editor queda con el foco al elegir la foto.
  // Al volver de la galería el navegador le devuelve el foco al editor, así que
  // mientras el recorte está abierto se lo saca cada vez que vuelve.
  const modalRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const blurOutside = () => {
      const el = document.activeElement as HTMLElement | null
      if (el && el !== document.body && !modalRef.current?.contains(el)) el.blur?.()
    }
    blurOutside()
    const t = setTimeout(blurOutside, 300)
    const deferred = () => setTimeout(blurOutside, 0)
    document.addEventListener('focusin', deferred)
    window.addEventListener('focus', deferred)
    return () => {
      clearTimeout(t)
      document.removeEventListener('focusin', deferred)
      window.removeEventListener('focus', deferred)
    }
  }, [])

  // Preparar la foto una sola vez (derecha, 1920 px, JPEG).
  useEffect(() => {
    let cancelled = false
    let url: string | null = null
    normalizeImage(file)
      .then((n) => {
        if (cancelled) return
        url = URL.createObjectURL(n.blob)
        setPrepared(n)
        setSrc(url)
      })
      .catch((err) => {
        console.error('PhotoCropper normalize error:', err)
        if (!cancelled) setError(true)
      })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file])

  const handleConfirm = useCallback(async () => {
    if (!prepared) return
    const c = cropRef.current
    // Imagen entera sin girar: se sube tal cual quedó preparada (instantáneo).
    if (isFull(c) && rotation === 0 && !flipH) {
      onConfirm(prepared.blob)
      return
    }
    setLoading(true)
    setError(false)
    try {
      const imgEl = imgRef.current
      if (!imgEl || !imgEl.naturalWidth) throw new Error('La imagen no cargó')
      // Misma imagen que se ve en pantalla: el % siempre coincide.
      const natW = imgEl.naturalWidth
      const natH = imgEl.naturalHeight
      const pc = isFull(c) ? { x: 0, y: 0, width: natW, height: natH } : convertToPixelCrop(c, natW, natH)
      const sX = Math.max(0, Math.min(Math.round(pc.x), natW - 1))
      const sY = Math.max(0, Math.min(Math.round(pc.y), natH - 1))
      const sW = Math.max(1, Math.min(Math.round(pc.width), natW - sX))
      const sH = Math.max(1, Math.min(Math.round(pc.height), natH - sY))

      const swapped = rotation === 90 || rotation === 270
      const outW = swapped ? sH : sW
      const outH = swapped ? sW : sH
      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('No se pudo crear el canvas')
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, outW, outH)
      ctx.translate(outW / 2, outH / 2)
      ctx.rotate((rotation * Math.PI) / 180)
      if (flipH) ctx.scale(-1, 1)
      ctx.drawImage(imgEl, sX, sY, sW, sH, -sW / 2, -sH / 2, sW, sH)
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
      onConfirm(blob || prepared.blob)
    } catch (err) {
      console.error('PhotoCropper error:', err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [prepared, rotation, flipH, onConfirm])

  return (
    <div className="cropper-overlay">
      <div className="cropper-modal" ref={modalRef}>
        <h3 className="cropper-title">Foto</h3>
        <div className="cropper-image-wrap">
          {error ? (
            <div className="cropper-error-wrap">
              <p className="cropper-error">No se pudo procesar la imagen.</p>
              <button className="btn btn-primary" onClick={() => onConfirm(file)} disabled={loading}>
                Subir sin recortar
              </button>
            </div>
          ) : !src ? (
            <div className="cropper-preparing">Preparando foto…</div>
          ) : (
            <ReactCrop
              crop={crop}
              onChange={(_, percentageCrop) => {
                cropRef.current = percentageCrop
                setCrop(percentageCrop)
              }}
              onComplete={(_, percentageCrop) => {
                cropRef.current = percentageCrop
              }}
            >
              <img
                ref={imgRef}
                src={src}
                alt="Recortar"
              />
            </ReactCrop>
          )}
        </div>
        <p className="cropper-hint">Se sube entera. Arrastrá los bordes solo si querés recortar.</p>
        <div className="cropper-tools">
          <button type="button" className="btn btn-icon" onClick={() => setFlipH((f) => !f)} title="Voltear horizontal" data-active={flipH}>
            ↔
          </button>
          <button type="button" className="btn btn-icon" onClick={() => setRotation((r) => (r + 270) % 360)} title="Rotar izquierda">
            ↺
          </button>
          <span className="cropper-rotation-badge">{rotation ? `${rotation}°` : ''}</span>
          <button type="button" className="btn btn-icon" onClick={() => setRotation((r) => (r + 90) % 360)} title="Rotar derecha">
            ↻
          </button>
          {!isFull(crop) && (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => { cropRef.current = FULL; setCrop(FULL) }}>
              Entera
            </button>
          )}
        </div>
        <div className="cropper-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={loading}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={!prepared || loading || error}>
            {loading ? 'Procesando…' : 'Aceptar'}
          </button>
        </div>
      </div>
    </div>
  )
}
