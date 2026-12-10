import { doc, getDoc, setDoc } from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { db, authReady } from '../lib/firebase'

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function retry<T>(fn: () => Promise<T>, attempts = 3, delay = 1000): Promise<T> {
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i === attempts - 1) throw err
      const code = (err as { code?: string })?.code || ''
      if (code === 'permission-denied' || code === 'unavailable') {
        const a = getAuth()
        if (a.currentUser) {
          try {
            await a.currentUser.getIdToken(true)
          } catch {
            // se reintenta igual
          }
        }
      }
      await sleep(delay * (i + 1))
    }
  }
  throw new Error('retry failed')
}

export async function getMonthlyKms(uid: string, month: string): Promise<number> {
  await authReady
  return retry(async () => {
    const snap = await getDoc(doc(db, 'users', uid, 'metrics', month))
    return snap.data()?.kms ?? 0
  })
}

export async function setMonthlyKms(uid: string, month: string, kms: number): Promise<void> {
  await authReady
  await retry(async () => {
    await setDoc(doc(db, 'users', uid, 'metrics', month), { kms })
  })
}
