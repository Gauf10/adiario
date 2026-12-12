import { describe, it, expect } from 'vitest'
import { shouldUseDraft, stripUndefined } from '../draftPick'
import type { JournalEntry } from '../../types/journal'

const entry = (content: string, updatedAt: string): JournalEntry => ({
  date: '2026-12-10', content, photos: [], ecosLinks: [], createdAt: updatedAt, updatedAt,
})

describe('shouldUseDraft', () => {
  it('sin borrador: usa el servidor', () => {
    expect(shouldUseDraft(entry('a', '2026-12-10T10:00:00Z'), null)).toBe(false)
  })
  it('borrador vacío: no pisa', () => {
    expect(shouldUseDraft(entry('a', '2026-12-10T10:00:00Z'), { content: '', timestamp: Date.now() })).toBe(false)
  })
  it('día sin datos en servidor: usa el borrador', () => {
    expect(shouldUseDraft(null, { content: 'x', timestamp: 1 })).toBe(true)
  })
  it('borrador más viejo que el servidor (editado en otro equipo): NO pisa', () => {
    const server = entry('texto nuevo desde la compu', '2026-12-10T20:00:00Z')
    const draft = { content: 'texto viejo del celular', timestamp: Date.parse('2026-12-10T09:00:00Z') }
    expect(shouldUseDraft(server, draft)).toBe(false)
  })
  it('borrador más nuevo (no llegó a subirse): se usa', () => {
    const server = entry('a', '2026-12-10T09:00:00Z')
    const draft = { content: 'a + lo que escribí sin red', timestamp: Date.parse('2026-12-10T09:05:00Z') }
    expect(shouldUseDraft(server, draft)).toBe(true)
  })
  it('mismo contenido: no hace nada', () => {
    expect(shouldUseDraft(entry('a', '2026-12-10T09:00:00Z'), { content: 'a', timestamp: Date.now() })).toBe(false)
  })
})

describe('stripUndefined', () => {
  it('quita undefined anidados (Firestore los rechaza)', () => {
    expect(stripUndefined({ a: 1, b: undefined, c: { d: undefined, e: [1, { f: undefined }] } }))
      .toEqual({ a: 1, c: { e: [1, {}] } })
  })
})
