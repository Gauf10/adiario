import type { DayEntries, JournalEntry, MonthData } from '../types/journal'

function stamp(e?: JournalEntry | null): number {
  const t = e?.updatedAt ? Date.parse(e.updatedAt) : 0
  return Number.isFinite(t) ? t : 0
}

/** La versión más nueva de un día (a igual fecha, la segunda). */
export function newestEntry(a: JournalEntry, b: JournalEntry): JournalEntry {
  return stamp(a) > stamp(b) ? a : b
}

/** Días de `incoming` que faltan en `existing` o son más nuevos. */
export function pickNewerDays(existing: DayEntries | undefined, incoming: DayEntries): DayEntries {
  const out: DayEntries = {}
  for (const [date, entry] of Object.entries(incoming)) {
    const cur = existing?.[date]
    if (!cur || stamp(entry) > stamp(cur)) out[date] = entry
  }
  return out
}

/**
 * Deja cada día en el mes que le corresponde. Hay copias viejas guardadas en
 * otro mes: si el día existe en su lugar, vale ese; si no, se usa la copia.
 */
export function normalizeMonths(data: Record<string, MonthData>): Record<string, MonthData> {
  const out: Record<string, MonthData> = {}
  const put = (date: string, entry: JournalEntry) => {
    const month = ((out[date.slice(0, 7)] ??= {})[String(Number(date.slice(5, 7)))] ??= {})
    month[date] = entry
  }
  const misplaced: [string, JournalEntry][] = []
  for (const [monthKey, months] of Object.entries(data)) {
    for (const [num, days] of Object.entries(months || {})) {
      for (const [date, entry] of Object.entries(days || {})) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) continue
        if (date.slice(0, 7) === monthKey && String(Number(date.slice(5, 7))) === num) put(date, entry)
        else misplaced.push([date, entry])
      }
    }
  }
  for (const [date, entry] of misplaced) {
    if (!out[date.slice(0, 7)]?.[String(Number(date.slice(5, 7)))]?.[date]) put(date, entry)
  }
  return out
}

/** Agrega lo tipeado al final de lo ya guardado, sin repetirlo. */
export function joinTyped(saved: string, typed: string): string {
  if (!typed || saved.includes(typed)) return saved
  if (!saved || typed.startsWith(saved)) return typed
  return saved + typed
}
