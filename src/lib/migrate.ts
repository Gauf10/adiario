import { collection, getDocs, setDoc, doc, query, limit } from 'firebase/firestore'
import { db, authReady } from './firebase'
import type { User } from 'firebase/auth'
import { userKey } from './auth'

const OLD_COLLECTIONS = ['journal', 'metrics', 'settings']
const doneKey = (email: string) => `adiario_migrated_${email}`

export async function migrateUserData(user: User): Promise<void> {
  const email = userKey(user)
  if (!user.email) return
  if (user.uid === email) return
  // Ya se comprobó en este dispositivo: no repetir en cada apertura
  try {
    if (localStorage.getItem(doneKey(email))) return
  } catch {
    // localStorage no disponible: se sigue
  }

  await authReady

  // Si el destino ya tiene datos de journal, ya está migrado.
  // limit(1): antes se descargaban TODOS los meses en cada apertura.
  const targetJournal = await getDocs(query(collection(db, 'users', email, 'journal'), limit(1)))
  if (!targetJournal.empty) {
    try { localStorage.setItem(doneKey(email), '1') } catch { /* nada */ }
    return
  }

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
  try { localStorage.setItem(doneKey(email), '1') } catch { /* nada */ }
}
