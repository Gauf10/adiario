import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from './firebase'
import { compressImage, photoPath } from '../utils/image'

export async function uploadPhoto(
  file: File,
  date: string,
  index: number
): Promise<string> {
  let toUpload = file
  try {
    toUpload = await compressImage(file)
  } catch (err) {
    console.warn('Compress failed, uploading original:', err)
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
