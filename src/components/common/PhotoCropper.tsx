import { useState, useCallback, useEffect, useRef } from 'react'
import ReactCrop, { type Crop, type PercentCrop, convertToPixelCrop } from 'react-image-crop'
import 'react-image-crop/dist/ReactCrop.css'

interface PhotoCropperProps {
  file: File
  onConfirm: (blob: Blob) => void
  onCancel: () => void
}

function centerDefaultCrop(): PercentCrop {
  // Todos los valores en % centrados: sin centerCrop para no mezclar unidades
  // (centerCrop devuelve x/y en px con width/height en %, lo que rompe
  // convertToPixelCrop).
  return { unit: '%', x: 5, y: 5, width: 90, height: 90 }
}

export default function PhotoCropper({ file, onConfirm, onCancel }: PhotoCropperProps) {
  const [crop, setCrop] = useState<PercentCrop>()
  const cropRef = useRef<PercentCrop | undefined>(undefined)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [rotation, setRotation] = useState(0)
  const [flipH, setFlipH] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  // La URL del blob se crea UNA sola vez (lazy initializer). Antes se creaba en
  // cada render y se revocaba la anterior, lo que recargaba el <img> en un bucle
  // infinito y dejaba naturalWidth en 0 al confirmar -> la foto salía de 1x1 px.
  const [src] = useState(() => URL.createObjectURL(file))

  useEffect(() => {
    return () => URL.revokeObjectURL(src)
  }, [src])

  const onImageLoad = useCallback(() => {
    const c = centerDefaultCrop()
    cropRef.current = c
    setCrop(c)
    setError(false)
  }, [])

  const onImageError = useCallback(() => {
    setError(true)
  }, [])

  const handleConfirm = useCallback(async () => {
    // Leer del ref en vez de state: el ref siempre tiene el último valor del
    // crop aunque React haya batched el setState del último onChange.
    const currentCrop = cropRef.current || crop
    if (!currentCrop) return
    setLoading(true)
    setError(false)
    try {
      // Se dibuja desde el MISMO <img> que se muestra en pantalla. El crop de
      // react-image-crop está en % de esa imagen; si se decodificaba el archivo
      // aparte (createImageBitmap), la orientación EXIF podía no coincidir y el
      // % se aplicaba sobre otro rectángulo (recorte de más o de menos).
      const imgEl = wrapRef.current?.querySelector('img')
      if (!imgEl || !imgEl.complete || !imgEl.naturalWidth || !imgEl.naturalHeight) {
        throw new Error('La imagen no cargó correctamente')
      }
      const natW = imgEl.naturalWidth
      const natH = imgEl.naturalHeight

      const pixelCrop = convertToPixelCrop(currentCrop, natW, natH)
      if (!pixelCrop || pixelCrop.width < 1 || pixelCrop.height < 1) {
        throw new Error('No se pudo calcular el recorte')
      }

      const sX = Math.max(0, Math.min(Math.round(pixelCrop.x), natW - 1))
      const sY = Math.max(0, Math.min(Math.round(pixelCrop.y), natH - 1))
      const sW = Math.max(1, Math.min(Math.round(pixelCrop.width), natW - sX))
      const sH = Math.max(1, Math.min(Math.round(pixelCrop.height), natH - sY))

      const swapped = rotation === 90 || rotation === 270
      let outW = swapped ? sH : sW
      let outH = swapped ? sW : sH
      const MAX = 1920
      if (outW > MAX || outH > MAX) {
        const ratio = Math.min(MAX / outW, MAX / outH)
        outW = Math.max(1, Math.round(outW * ratio))
        outH = Math.max(1, Math.round(outH * ratio))
      }

      const canvas = document.createElement('canvas')
      canvas.width = outW
      canvas.height = outH
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('No se pudo crear el canvas')

      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, outW, outH)

      ctx.imageSmoothingEnabled = true
      ctx.save()
      ctx.translate(outW / 2, outH / 2)
      ctx.rotate((rotation * Math.PI) / 180)
      if (flipH) ctx.scale(-1, 1)
      ctx.drawImage(imgEl, sX, sY, sW, sH, -sW / 2, -sH / 2, sW, sH)
      ctx.restore()

      const blob = await new Promise<Blob | null>((resolve) => {
        try {
          canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.85)
        } catch {
          resolve(null)
        }
      })

      if (blob) {
        onConfirm(blob)
      } else {
        onConfirm(file)
      }
    } catch (err) {
      console.error('PhotoCropper error:', err)
      setError(true)
    } finally {
      setLoading(false)
    }
  }, [rotation, flipH, onConfirm, file])

  return (
    <div className="cropper-overlay">
      <div className="cropper-modal">
        <h3 className="cropper-title">Recortar foto</h3>
        <div className="cropper-image-wrap" ref={wrapRef}>
          {error ? (
            <div className="cropper-error-wrap">
              <p className="cropper-error">No se pudo cargar la imagen.</p>
              <button className="btn btn-primary" onClick={() => onConfirm(file)} disabled={loading}>
                Subir sin recortar
              </button>
            </div>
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
              <img src={src} onLoad={onImageLoad} onError={onImageError} alt="Recortar" />
            </ReactCrop>
          )}
        </div>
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
        </div>
        <div className="cropper-actions">
          <button className="btn btn-ghost" onClick={onCancel} disabled={loading}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleConfirm} disabled={!crop || loading || !!error}>
            {loading ? 'Procesando...' : 'Aceptar'}
          </button>
        </div>
      </div>
    </div>
  )
}
