import { describe, it, expect } from 'vitest'
import { adjustTrackerWords } from '../trackerWords'
import { matchTrackers } from '../../services/trackerService'
import { defaultTrackers } from '../../defaultTrackers'

describe('ajuste de palabras', () => {
  const list = adjustTrackerWords(defaultTrackers)
  const ids = (t: string) => matchTrackers(`<p>${t}</p>`, list)

  it('no marca los falsos positivos', () => {
    expect(ids('linda charla, lo acompaño a fútbol, me rio, cada escena, mi camino como mentor')).toEqual([])
  })
  it('sigue marcando lo real', () => {
    expect(ids('hoy doy una charla')).toEqual(['talks'])
    expect(ids('juego fútbol con los chicos')).toEqual(['sport'])
    expect(ids('clase de clown')).toEqual(['arts'])
    expect(ids('mentoría')).toEqual(['mentoring'])
  })
  it('no toca los demás y se puede repetir', () => {
    expect(list.find((t) => t.id === 'reading')).toBe(defaultTrackers.find((t) => t.id === 'reading'))
    expect(adjustTrackerWords(list)).toEqual(list)
  })
})
