import {
  doc,
  getDoc,
  getDocFromCache,
  setDoc,
  updateDoc,
  FieldPath,
  collection,
  getDocs,
} from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { db, authReady } from '../lib/firebase'
import type { JournalEntry, MonthData } from '../types/journal'
import { stripUndefined } from '../utils/draftPick'

function journalRef(uid: string, year: string, month: string) {
  return doc(db, 'users', uid, 'journal', `${year}-${month}.json`)
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

class TimeoutError extends Error {
  code = 'timeout'
}

function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new TimeoutError(`timeout ${ms}ms`)), ms)
    p.then(
      (v) => { clearTimeout(t); resolve(v) },
      (e) => { clearTimeout(t); reject(e) }
    )
  })
}

async function retry<T>(fn: () => Promise<T>, attempts = 3, delay = 1000): Promise<T> {
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn()
    } catch (err) {
      if (i === attempts - 1) throw err
      const code = (err as { code?: string })?.code || ''
      if (code === 'permission-denied' || code === 'unauthenticated') {
        // Posible race de auth: forzar refresco del token antes de reintentar
        const a = getAuth()
        if (a.currentUser) {
          try {
            await a.currentUser.getIdToken(true)
          } catch {
            // si el refresh falla, se reintenta igual
          }
        }
      }
      await sleep(delay * (i + 1))
    }
  }
  throw new Error('retry failed')
}

// Lecturas del mismo mes en curso se comparten (al abrir se pedía 3 veces el mismo doc).
const inflight = new Map<string, Promise<MonthData | null>>()

const SERVER_READ_TIMEOUT = 8000

/**
 * Lee un mes. Intenta el servidor con tiempo límite; si la red está lenta o
 * caída, devuelve la copia local de Firestore en vez de quedarse esperando.
 */
export async function getMonthEntry(
  uid: string,
  year: string,
  month: string
): Promise<MonthData | null> {
  const k = `${uid}/${year}-${month}`
  const existing = inflight.get(k)
  if (existing) return existing
  const p = (async () => {
    await authReady
    const ref = journalRef(uid, year, month)
    try {
      return await retry(async () => {
        const snap = await withTimeout(getDoc(ref), SERVER_READ_TIMEOUT)
        return snap.exists() ? (snap.data() as MonthData) : null
      }, 2)
    } catch (err) {
      try {
        const snap = await getDocFromCache(ref)
        return snap.exists() ? (snap.data() as MonthData) : null
      } catch {
        throw err
      }
    }
  })()
  inflight.set(k, p)
  try {
    return await p
  } finally {
    inflight.delete(k)
  }
}

const WRITE_TIMEOUT = 12000

/**
 * Guarda un solo día. Reemplaza únicamente ese día dentro del documento del
 * mes (no baja ni reescribe el mes entero), así dos dispositivos no se pisan
 * días distintos y el guardado es mucho más liviano.
 */
export async function saveDayEntry(
  uid: string,
  date: string,
  entry: JournalEntry
): Promise<void> {
  await authReady
  const [y, m] = date.split('-')
  const monthNum = String(Number(m))
  const ref = journalRef(uid, y, m)
  const clean = stripUndefined(entry)
  await retry(async () => {
    try {
      await withTimeout(updateDoc(ref, new FieldPath(monthNum, date), clean), WRITE_TIMEOUT)
    } catch (err) {
      const code = (err as { code?: string })?.code || ''
      if (code !== 'not-found') throw err
      // Primer día del mes: el documento todavía no existe
      await withTimeout(setDoc(ref, { [monthNum]: { [date]: clean } }, { merge: true }), WRITE_TIMEOUT)
    }
  })
}

export async function getAllMonths(uid: string): Promise<string[]> {
  await authReady
  return retry(async () => {
    const col = collection(db, 'users', uid, 'journal')
    const snap = await getDocs(col)
    return snap.docs.map((d) => d.id.replace('.json', ''))
  })
}

export async function getAllData(uid: string): Promise<Record<string, MonthData>> {
  const months = await getAllMonths(uid)
  const data: Record<string, MonthData> = {}
  for (const m of months) {
    const [y, mo] = m.split('-')
    const entry = await getMonthEntry(uid, y, mo)
    if (entry) data[m] = entry
  }
  return data
}

export async function getYearData(
  uid: string,
  year: string
): Promise<Record<string, MonthData | null>> {
  const result: Record<string, MonthData | null> = {}
  const months = Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0'))
  await Promise.all(
    months.map(async (m) => {
      result[m] = await getMonthEntry(uid, year, m)
    })
  )
  return result
}

export async function importData(
  uid: string,
  data: Record<string, MonthData>
): Promise<void> {
  for (const [monthKey, monthData] of Object.entries(data)) {
    const [y, m] = monthKey.split('-')
    const ref = journalRef(uid, y, m)
    await setDoc(ref, stripUndefined(monthData))
  }
}

