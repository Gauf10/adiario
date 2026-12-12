import type { JournalEntry } from '../types/journal'

export interface DraftLike {
  content: string
  timestamp: number
}

/**
 * Decide si el borrador local debe reemplazar lo que vino del servidor.
 * Solo se usa si tiene contenido y es MÁS NUEVO que la última edición
 * guardada en el servidor (evita que una copia vieja del celular pise
 * lo que se escribió después en otro dispositivo).
 */
export function shouldUseDraft(server: JournalEntry | null, draft: DraftLike | null): boolean {
  if (!draft || !draft.content) return false
  if (!server) return true
  if (draft.content === server.content) return false
  const serverAt = server.updatedAt ? Date.parse(server.updatedAt) : 0
  if (!Number.isFinite(serverAt) || serverAt === 0) return true
  return draft.timestamp > serverAt
}

/** Quita claves undefined (Firestore rechaza escrituras con undefined). */
export function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) return obj.map(stripUndefined) as unknown as T
  if (obj && typeof obj === 'object') {
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined) out[k] = stripUndefined(v)
    }
    return out as T
  }
  return obj
}
