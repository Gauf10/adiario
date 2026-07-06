import { monthToMarkdown } from '../utils/markdown'
import type { MonthData, DayEntries, JournalEntry } from '../types/journal'
import JSZip from 'jszip'

export function exportMonthToMarkdown(
  month: string,
  monthData: MonthData
): string {
  const entries: { date: string; content: string; photos: string[]; ecosLinks: import('../types/journal').EcosLink[] }[] = []
  for (const dayEntries of Object.values(monthData)) {
    for (const [date, entry] of Object.entries(dayEntries)) {
      entries.push({ date, content: entry.content, photos: entry.photos, ecosLinks: entry.ecosLinks || [] })
    }
  }
  entries.sort((a, b) => a.date.localeCompare(b.date))
  return monthToMarkdown(month, entries)
}

export function downloadBlob(content: string, filename: string, mime = 'text/markdown') {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export async function exportAllToZip(
  monthsData: Record<string, MonthData>
): Promise<Blob> {
  const zip = new JSZip()
  for (const [month, data] of Object.entries(monthsData)) {
    const md = exportMonthToMarkdown(month, data)
    zip.file(`${month}.md`, md)
    for (const dayEntries of Object.values(data)) {
      for (const [date, entry] of Object.entries(dayEntries)) {
        if (entry.photos.length > 0) {
          const folder = zip.folder(`photos/${date}`)
          for (const [i, photo] of entry.photos.entries()) {
            folder?.file(`photo_${i + 1}.jpg`, photo, { binary: true })
          }
        }
      }
    }
  }
  return zip.generateAsync({ type: 'blob' })
}

export function exportBackup(
  journalData: Record<string, unknown>,
  trackersData: unknown
) {
  const payload = {
    app: 'A diario',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    journal: journalData,
    trackers: trackersData,
  }
  const content = JSON.stringify(payload, null, 2)
  const date = new Date().toISOString().slice(0, 10)
  downloadBlob(content, `adiario-backup-${date}.json`, 'application/json')
}

export function parseBackup(
  text: string
): { journal: Record<string, unknown>; trackers: unknown } | null {
  try {
    const data = JSON.parse(text)
    if (data.app !== 'A diario') return null
    return { journal: data.journal || {}, trackers: data.trackers }
  } catch {
    return null
  }
}
