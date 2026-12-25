import type { Tracker } from '../types/tracker'

/** Ajuste 2026-12: palabras que marcaban hábitos de más (se quitaban a mano). */
const CHANGES: Record<string, { only?: string[]; remove?: string[]; add?: string[] }> = {
  talks: {
    only: [
      'doy charla', 'doy una charla', 'doy mi charla', 'doy la charla',
      'di una charla', 'di la charla', 'di mi charla', 'dar una charla', 'dar la charla',
      'conferencia', 'workshop', 'keynote',
    ],
  },
  mentoring: { remove: ['mentor', 'sesión con'] },
  arts: { remove: ['escena', 'teatro'] },
  sport: {
    remove: ['fútbol', 'futbol', 'correr'],
    add: ['juego fútbol', 'juego futbol', 'juego al fútbol', 'jugué fútbol', 'jugamos fútbol', 'jugamos al fútbol'],
  },
  work: { remove: ['equipo'] },
  nature: { remove: ['rio', 'hoja'] },
}

export function adjustTrackerWords(list: Tracker[]): Tracker[] {
  return list.map((t) => {
    const c = CHANGES[t.id]
    if (!c) return t
    const words = c.only ?? t.words.filter((w) => !c.remove?.includes(w.trim().toLowerCase()))
    return { ...t, words: [...new Set([...words, ...(c.add ?? [])])] }
  })
}
