const MAX_SIDE = 1920

export interface NormalizedImage {
  blob: Blob
  width: number
  height: number
}

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; close: () => void }> {
  // createImageBitmap aplica la orientación EXIF y decodifica fuera del hilo principal.
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions)
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() }
    } catch {
      // se usa el <img> de abajo
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.decoding = 'async'
    img.src = url
    await img.decode()
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, close: () => URL.revokeObjectURL(url) }
  } catch (err) {
    URL.revokeObjectURL(url)
    throw err
  }
}

/**
 * Deja la foto "derecha" (sin EXIF), en JPEG y con lado máximo 1920 px.
 * Lo que se ve en el recorte y lo que se corta salen de ESTA misma imagen,
 * así el recorte siempre coincide con lo marcado.
 */
export async function normalizeImage(file: Blob): Promise<NormalizedImage> {
  const d = await decode(file)
  try {
    const ratio = Math.min(1, MAX_SIDE / Math.max(d.width, d.height))
    const width = Math.max(1, Math.round(d.width * ratio))
    const height = Math.max(1, Math.round(d.height * ratio))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('No se pudo crear el canvas')
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(d.source, 0, 0, width, height)
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/jpeg', 0.85))
    if (!blob) throw new Error('No se pudo generar la imagen')
    return { blob, width, height }
  } finally {
    d.close()
  }
}
