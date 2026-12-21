import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from './firebase'
import { compressImage, photoPath } from '../utils/image'

export async function uploadPhoto(
  file: File,
  date: string,
  index: number
): Promise<string> {
  let toUpload = file
  // Las fotos que vienen del recorte ya son JPEG de 1920 px: no se vuelven a
  // comprimir (era el paso que más demoraba en el celular).
  const alreadySmall = file.type === 'image/jpeg' && file.size <= 1.5 * 1024 * 1024
  if (!alreadySmall) {
    try {
      toUpload = await compressImage(file)
    } catch (err) {
      console.warn('Compress failed, uploading original:', err)
    }
  }
  const path = photoPath(date, index)
  const storageRef = ref(storage, path)
  await uploadBytes(storageRef, toUpload)
  return getDownloadURL(storageRef)
}

export async function deletePhoto(path: string): Promise<void> {
  const storageRef = ref(storage, path)
  await deleteObject(storageRef)
}
