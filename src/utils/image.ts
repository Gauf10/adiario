import imageCompression from 'browser-image-compression'

export async function compressImage(file: File): Promise<File> {
  return imageCompression(file, {
    maxSizeMB: 1,
    maxWidthOrHeight: 1920,
    useWebWorker: false,
    fileType: 'image/jpeg',
  })
}

export function photoPath(date: string, index: number): string {
  const [y, m, d] = date.split('-')
  return `photos/${y}/${m}/${date}_${String(index).padStart(2, '0')}.jpg`
}
