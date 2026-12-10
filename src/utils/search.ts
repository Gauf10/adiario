import type { MonthData } from '../types/journal'

export function foldText(s: string): string {
  let out = ''
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    const f = (c.normalize('NFD')[0] ?? c).toLowerCase()
    out += f.length === 1 ? f : c
  }
  return out
}

export function htmlToPlainText(html: string): string {
  return html
    .replace(/<img\b[^>]*>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|h[1-3]|blockquote|div)>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&amp;/gi, '&')
}

export function findAllIndices(text: string, query: string): number[] {
  const q = foldText(query.trim())
  if (!q) return []
  const f = foldText(text)
  const out: number[] = []
  let i = f.indexOf(q)
  while (i !== -1) {
    out.push(i)
    i = f.indexOf(q, i + q.length)
  }
  return out
}

export interface SearchHit {
  date: string
  snippet: string
  matches: number
}

function snippetAt(plain: string, idx: number, qLen: number): string {
  const start = Math.max(0, idx - 50)
  const end = Math.min(plain.length, idx + qLen + 70)
  const body = plain.slice(start, end).replace(/\s+/g, ' ').trim()
  return `${start > 0 ? '…' : ''}${body}${end < plain.length ? '…' : ''}`
}

export function searchMonths(monthsData: Record<string, MonthData>, query: string): SearchHit[] {
  const q = query.trim()
  if (!q) return []
  const hits: SearchHit[] = []
  for (const monthData of Object.values(monthsData)) {
    for (const dayEntries of Object.values(monthData)) {
      for (const [date, entry] of Object.entries(dayEntries)) {
        if (!entry.content) continue
        const plain = htmlToPlainText(entry.content)
        const idx = findAllIndices(plain, q)
        if (idx.length === 0) continue
        hits.push({ date, snippet: snippetAt(plain, idx[0], q.length), matches: idx.length })
      }
    }
  }
  return hits.sort((a, b) => b.date.localeCompare(a.date))
}
