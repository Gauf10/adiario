import { collection, getDocs, setDoc, doc } from 'firebase/firestore'
import { db, authReady } from './firebase'
import type { User } from 'firebase/auth'
import { userKey } from './auth'

const OLD_COLLECTIONS = ['journal', 'metrics', 'settings']

export async function migrateUserData(user: User): Promise<void> {
  const email = userKey(user)
  if (!user.email) return
  if (user.uid === email) return

  await authReady

  // Si el destino ya tiene datos de journal, ya está migrado
  const targetJournal = await getDocs(collection(db, 'users', email, 'journal'))
  if (!targetJournal.empty) return

  for (const col of OLD_COLLECTIONS) {
    try {
      const oldCol = collection(db, 'users', user.uid, col)
      const snap = await getDocs(oldCol)
      if (snap.empty) continue
      const newCol = collection(db, 'users', email, col)
      for (const d of snap.docs) {
        await setDoc(doc(newCol, d.id), d.data())
      }
    } catch {
      // Si una colección vieja no es legible (permisos), no bloquea el resto
    }
  }
}
