import { describe, it, expect } from 'vitest'
import { joinTyped, newestEntry, normalizeMonths, pickNewerDays } from '../monthData'
import { countOwnWords } from '../wordCount'
import { parseBackup } from '../../services/exportService'
import type { JournalEntry } from '../../types/journal'

const e = (date: string, content: string, updatedAt = '2026-01-01T00:00:00Z'): JournalEntry => ({
  date, content, photos: [], createdAt: updatedAt, updatedAt,
})

describe('monthData', () => {
  it('no pisa un día más nuevo al importar', () => {
    const mine = { '2026-01-01': e('2026-01-01', 'nuevo', '2026-03-01T00:00:00Z') }
    const inc = { '2026-01-01': e('2026-01-01', 'viejo'), '2026-01-02': e('2026-01-02', 'falta') }
    expect(Object.keys(pickNewerDays(mine, inc))).toEqual(['2026-01-02'])
    expect(Object.keys(pickNewerDays(undefined, inc))).toHaveLength(2)
  })

  it('ubica días guardados en otro mes sin pisar los correctos', () => {
    const out = normalizeMonths({
      '-undefined': {},
      '2026-01': { '1': { '2026-01-31': e('2026-01-31', 'a'), '2026-02-01': e('2026-02-01', 'perdido'), '2026-02-02': e('2026-02-02', 'copia') } },
      '2026-02': { '2': { '2026-02-02': e('2026-02-02', 'bueno') } },
    })
    expect(Object.keys(out).sort()).toEqual(['2026-01', '2026-02'])
    expect(out['2026-02']['2']['2026-02-01'].content).toBe('perdido')
    expect(out['2026-02']['2']['2026-02-02'].content).toBe('bueno')
    expect(Object.keys(out['2026-01']['1'])).toEqual(['2026-01-31'])
  })

  it('une lo tipeado antes de cargar', () => {
    expect(joinTyped('<p>a</p>', '<p>b</p>')).toBe('<p>a</p><p>b</p>')
    expect(joinTyped('<p>a</p>', '<p>a</p>')).toBe('<p>a</p>')
    expect(joinTyped('', '<p>b</p>')).toBe('<p>b</p>')
  })

  it('se queda con la versión más nueva', () => {
    const viejo = e('d', 'v'), nuevo = e('d', 'n', '2026-02-01T00:00:00Z')
    expect(newestEntry(nuevo, viejo)).toBe(nuevo)
    expect(newestEntry(viejo, nuevo)).toBe(nuevo)
  })

  it('cuenta palabras sin pegar renglones ni contar citas', () => {
    expect(countOwnWords('<p>hola</p><p>chau <em class="quote">una cita</em></p>')).toBe(2)
  })

  it('lee backups viejos y nuevos', () => {
    const old = parseBackup(JSON.stringify({ app: 'A diario', version: '1.0', journal: {}, trackers: [{ id: 'x' }] }))
    expect(old?.settings.list).toHaveLength(1)
    expect(old?.kms).toEqual({})
    expect(parseBackup('{}')).toBeNull()
  })
})
