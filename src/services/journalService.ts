import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
} from 'firebase/firestore'
import { getAuth } from 'firebase/auth'
import { db, authReady } from '../lib/firebase'
import type { JournalEntry, MonthData, DayEntries } from '../types/journal'

function journalRef(uid: string, year: string, month: string) {
  return doc(db, 'users', uid, 'journal', `${year}-${month}.json`)
}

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

export async function getMonthEntry(
  uid: string,
  year: string,
  month: string
): Promise<MonthData | null> {
  await authReady
  return retry(async () => {
    const snap = await getDoc(journalRef(uid, year, month))
    return snap.exists() ? (snap.data() as MonthData) : null
  })
}

export async function saveDayEntry(
  uid: string,
  date: string,
  entry: JournalEntry
): Promise<void> {
  await authReady
  const [y, m] = date.split('-')
  const monthNum = String(Number(m))
  const ref = journalRef(uid, y, m)
  await retry(async () => {
    const existing = await getMonthEntry(uid, y, m)
    await setDoc(ref, {
      ...(existing || {}),
      [monthNum]: {
        ...(existing?.[monthNum] || {}),
        [date]: entry,
      },
    })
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

function stripUndefined(obj: unknown): unknown {
  if (Array.isArray(obj)) return obj.map(stripUndefined)
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(obj)) {
      if (v !== undefined) out[k] = stripUndefined(v)
    }
    return out
  }
  return obj
}
