import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from '../lib/firebase'
import { defaultTrackers } from '../defaultTrackers'
import { adjustTrackerWords } from '../utils/trackerWords'
import type { Tracker, ReflectionPrompt } from '../types/tracker'
import { defaultReflectionPrompts } from '../types/tracker'

function trackersRef(uid: string) {
  return doc(db, 'users', uid, 'settings', 'trackers')
}

export async function getTrackers(uid: string): Promise<Tracker[]> {
  const snap = await getDoc(trackersRef(uid))
  if (!snap.exists()) {
    await setDoc(trackersRef(uid), { list: adjustTrackerWords(defaultTrackers), wordsAdjusted: true })
    return adjustTrackerWords(defaultTrackers)
  }
  const data = snap.data() as { list?: Tracker[]; wordsAdjusted?: boolean }
  let list = Array.isArray(data.list) && data.list.length > 0 ? data.list : defaultTrackers

  // Incorporar el tracker Titán a listas existentes (una sola vez; no resucita borrados)
  const titan = defaultTrackers.find((t) => t.id === 'titan')
  if (titan && !list.some((t) => t.id === 'titan')) {
    list = [...list, titan]
    await setDoc(trackersRef(uid), { ...data, list })
  }

  // Ajuste de palabras, una sola vez por cuenta. Solo con datos del servidor, para
  // no pisar una edición hecha en otro dispositivo; lo que se edite después queda.
  if (!data.wordsAdjusted && !snap.metadata.fromCache) {
    list = adjustTrackerWords(list)
    setDoc(trackersRef(uid), { list, wordsAdjusted: true }, { mergeFields: ['list', 'wordsAdjusted'] }).catch((err) =>
      console.error('[guardado:habitos]', err)
    )
  }
  return list
}

export async function saveTrackers(
  uid: string,
  trackers: Tracker[]
): Promise<void> {
  const snap = await getDoc(trackersRef(uid))
  const existing = snap.exists() ? snap.data() : {}
  await setDoc(trackersRef(uid), { ...existing, list: trackers })
}

export async function getReflectionPrompts(uid: string): Promise<ReflectionPrompt[]> {
  const snap = await getDoc(trackersRef(uid))
  if (!snap.exists()) return defaultReflectionPrompts
  const data = snap.data() as { reflectionPrompts?: ReflectionPrompt[] }
  let prompts = data.reflectionPrompts || defaultReflectionPrompts
  let changed = false
  prompts = prompts.map((p) => {
    if (p.id === 'learned' && p.label === 'Aprendí') {
      changed = true
      return { ...p, label: 'Aprendo' }
    }
    return p
  })
  if (changed) {
    const existing = snap.data()
    await setDoc(trackersRef(uid), { ...existing, reflectionPrompts: prompts })
  }
  return prompts
}

export async function saveReflectionPrompts(
  uid: string,
  prompts: ReflectionPrompt[]
): Promise<void> {
  const snap = await getDoc(trackersRef(uid))
  const existing = snap.exists() ? snap.data() : { list: defaultTrackers }
  await setDoc(trackersRef(uid), { ...existing, reflectionPrompts: prompts })
}

export const defaultDrinkKeywords = [
  'agua', 'café', 'cafe', 'te', 'té', 'mate', 'jugo', 'gaseosa', 'leche',
  'cerveza', 'vino', 'infusión', 'infusion', 'soda', 'bebida', 'licuado',
  'batido', 'smoothie', 'limonada', 'yogur', 'cola', 'cocacola', 'cerveza',
]

export async function getDrinkKeywords(uid: string): Promise<string[]> {
  const snap = await getDoc(trackersRef(uid))
  if (!snap.exists()) return defaultDrinkKeywords
  const data = snap.data() as { drinkKeywords?: string[] }
  return data.drinkKeywords || defaultDrinkKeywords
}

export async function setDrinkKeywords(uid: string, keywords: string[]): Promise<void> {
  const snap = await getDoc(trackersRef(uid))
  const existing = snap.exists() ? snap.data() : { list: defaultTrackers }
  await setDoc(trackersRef(uid), { ...existing, drinkKeywords: keywords })
}

export async function getExtraStopWords(uid: string): Promise<string[]> {
  const snap = await getDoc(trackersRef(uid))
  if (!snap.exists()) return []
  const data = snap.data() as { extraStopWords?: string[] }
  return data.extraStopWords || []
}

export async function setExtraStopWords(uid: string, words: string[]): Promise<void> {
  const snap = await getDoc(trackersRef(uid))
  const existing = snap.exists() ? snap.data() : { list: defaultTrackers }
  await setDoc(trackersRef(uid), { ...existing, extraStopWords: words })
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
      if (!w) continue
      const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      const pattern = `(^|[^a-záéíóúñ])${escaped}([^a-záéíóúñ]|$)`
      if (new RegExp(pattern, 'i').test(lower)) {
        if (!matched.includes(t.id)) matched.push(t.id)
        break
      }
    }
  }
  return matched
}

export interface BackupSettings {
  list?: Tracker[]
  reflectionPrompts?: ReflectionPrompt[]
  drinkKeywords?: string[]
  extraStopWords?: string[]
}

export async function getBackupSettings(uid: string): Promise<BackupSettings> {
  const snap = await getDoc(trackersRef(uid))
  const d = (snap.data() || {}) as BackupSettings
  const out: BackupSettings = {}
  if (d.list) out.list = d.list
  if (d.reflectionPrompts) out.reflectionPrompts = d.reflectionPrompts
  if (d.drinkKeywords) out.drinkKeywords = d.drinkKeywords
  if (d.extraStopWords) out.extraStopWords = d.extraStopWords
  return out
}

export async function restoreBackupSettings(uid: string, settings: BackupSettings): Promise<void> {
  await setDoc(trackersRef(uid), settings, { mergeFields: Object.keys(settings) })
}
