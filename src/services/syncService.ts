import { get, set, del } from 'idb-keyval'

const SYNC_QUEUE = 'adiario_sync_queue'

interface PendingEntry {
  uid: string
  date: string
  content: string
  photos: string[]
  timestamp: number
}

export async function queueEntry(entry: PendingEntry): Promise<void> {
  const queue = await get<PendingEntry[]>(SYNC_QUEUE) || []
  queue.push(entry)
  await set(SYNC_QUEUE, queue)
}

export async function getPendingEntries(): Promise<PendingEntry[]> {
  return (await get<PendingEntry[]>(SYNC_QUEUE)) || []
}

export async function clearQueue(): Promise<void> {
  await del(SYNC_QUEUE)
}

export async function removeFromQueue(date: string): Promise<void> {
  const queue = await getPendingEntries()
  await set(
    SYNC_QUEUE,
    queue.filter((e) => e.date !== date)
  )
}

export async function saveToCache(key: string, data: unknown): Promise<void> {
  await set(`adiario_${key}`, data)
}

export async function getFromCache<T>(key: string): Promise<T | null> {
  return (await get(`adiario_${key}`)) || null
}
