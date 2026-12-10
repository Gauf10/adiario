import { get, set, del, keys } from 'idb-keyval'

const DRAFT_PREFIX = 'adiario_draft_'
const DRAFT_TTL = 48 * 60 * 60 * 1000

interface DraftData {
  content: string
  meals: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }
  timestamp: number
}

export async function saveDraft(date: string, data: { content: string; meals: DraftData['meals'] }): Promise<void> {
  await set(DRAFT_PREFIX + date, { ...data, timestamp: Date.now() } satisfies DraftData)
}

export async function getDraft(date: string): Promise<DraftData | null> {
  const draft = await get<DraftData>(DRAFT_PREFIX + date)
  if (!draft) return null
  if (Date.now() - draft.timestamp > DRAFT_TTL) {
    await del(DRAFT_PREFIX + date)
    return null
  }
  return draft
}

export async function clearDraft(date: string): Promise<void> {
  await del(DRAFT_PREFIX + date)
}

export async function clearExpiredDrafts(): Promise<void> {
  const all = await keys()
  for (const k of all) {
    if (typeof k === 'string' && k.startsWith(DRAFT_PREFIX)) {
      const draft = await get<DraftData>(k)
      if (!draft || Date.now() - draft.timestamp > DRAFT_TTL) {
        await del(k)
      }
    }
  }
}
