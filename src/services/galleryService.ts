import { getAllData } from './journalService'
import { normalizeMonths } from '../utils/monthData'

export interface PhotoItem {
  url: string
  date: string
}

function decodeHtml(s: string): string {
  const el = document.createElement('textarea')
  el.innerHTML = s
  return el.value
}

export async function getAllPhotos(uid: string): Promise<PhotoItem[]> {
  try {
    const allData = normalizeMonths(await getAllData(uid))
    const result: PhotoItem[] = []
    for (const monthKey of Object.keys(allData).sort()) {
      const monthData = allData[monthKey]
      for (const dayKey of Object.keys(monthData).sort((a, b) => Number(a) - Number(b))) {
        const day = monthData[dayKey]
        for (const [date, entry] of Object.entries(day)) {
          if (!entry.content) continue
          const matches = entry.content.match(/<img[^>]+src="([^">]+)"/g)
          if (matches) {
            for (const m of matches) {
              const src = m.match(/src="([^">]+)"/)?.[1]
              if (!src) continue
              const url = decodeHtml(src)
              if (url && !result.some((p) => p.url === url)) result.push({ url, date })
            }
          }
        }
      }
    }
    return result.sort((a, b) => b.date.localeCompare(a.date))
  } catch {
    return []
  }
}

export function monthLabel(date: string): string {
  const d = new Date(date + 'T12:00:00')
  const s = d.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}
