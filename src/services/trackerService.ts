import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { defaultTrackers } from '../defaultTrackers'
import type { Tracker } from '../types/tracker'

function trackersRef(uid: string) {
  return doc(db, 'users', uid, 'settings', 'trackers')
}

export async function getTrackers(uid: string): Promise<Tracker[]> {
  const snap = await getDoc(trackersRef(uid))
  if (!snap.exists()) {
    await setDoc(trackersRef(uid), { list: defaultTrackers })
    return defaultTrackers
  }
  const data = snap.data() as { list: Tracker[] }
  return data.list
}

export async function saveTrackers(
  uid: string,
  trackers: Tracker[]
): Promise<void> {
  await setDoc(trackersRef(uid), { list: trackers })
}

export function matchTrackers(
  content: string,
  trackers: Tracker[]
): string[] {
  const lower = content.toLowerCase()
  const matched: string[] = []
  for (const t of trackers) {
    if (!t.enabled || t.special === 'diary') continue
    for (const w of t.words) {
      const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        if (!matched.includes(t.id)) matched.push(t.id)
        break
      }
    }
  }
  return matched
}
