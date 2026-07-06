import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage'
import { storage } from './firebase'
import { compressImage, photoPath } from '../utils/image'

export async function uploadPhoto(
  file: File,
  date: string,
  index: number
): Promise<string> {
  const compressed = await compressImage(file)
  const path = photoPath(date, index)
  const storageRef = ref(storage, path)
  await uploadBytes(storageRef, compressed)
  return getDownloadURL(storageRef)
}

export async function deletePhoto(path: string): Promise<void> {
  const storageRef = ref(storage, path)
  await deleteObject(storageRef)
}
