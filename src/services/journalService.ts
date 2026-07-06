import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
} from 'firebase/firestore'
import { db } from '../lib/firebase'
import type { JournalEntry, MonthData, DayEntries } from '../types/journal'

function journalRef(uid: string, year: string, month: string) {
  return doc(db, 'users', uid, 'journal', `${year}-${month}.json`)
}

export async function getMonthEntry(
  uid: string,
  year: string,
  month: string
): Promise<MonthData | null> {
  const snap = await getDoc(journalRef(uid, year, month))
  return snap.exists() ? (snap.data() as MonthData) : null
}

export async function saveDayEntry(
  uid: string,
  date: string,
  entry: JournalEntry
): Promise<void> {
  const [y, m] = date.split('-')
  const monthNum = String(Number(m))
  const ref = journalRef(uid, y, m)
  const existing = await getMonthEntry(uid, y, m)
  await setDoc(ref, {
    ...(existing || {}),
    [monthNum]: {
      ...(existing?.[monthNum] || {}),
      [date]: entry,
    },
  })
}

export async function getAllMonths(uid: string): Promise<string[]> {
  const col = collection(db, 'users', uid, 'journal')
  const snap = await getDocs(col)
  return snap.docs.map((d) => d.id.replace('.json', ''))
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

export async function importData(
  uid: string,
  data: Record<string, MonthData>
): Promise<void> {
  for (const [monthKey, monthData] of Object.entries(data)) {
    const [y, m] = monthKey.split('-')
    const ref = journalRef(uid, y, m)
    await setDoc(ref, monthData)
  }
}
