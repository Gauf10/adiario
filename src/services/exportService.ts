import { monthToMarkdown, type MealMap } from '../utils/markdown'
import type { MonthData } from '../types/journal'
import type { Tracker } from '../types/tracker'
import { matchTrackers } from './trackerService'
import { countOwnWords } from '../utils/wordCount'
import { today } from '../utils/date'
import type { BackupSettings } from './trackerService'
import JSZip from 'jszip'

export function countEntryPhotos(entry: { content?: string; photos?: string[] }): number {
  const srcs = new Set<string>(entry.photos || [])
  let inlineWithoutSrc = 0
  for (const m of (entry.content || '').matchAll(/<img\b[^>]*>/gi)) {
    const src = m[0].match(/\bsrc="([^"]+)"/i)?.[1]
    if (src) srcs.add(src)
    else inlineWithoutSrc++
  }
  return srcs.size + inlineWithoutSrc
}

interface ExportEntry {
  date: string
  content: string
  photos: string[]
  meals?: MealMap
}

export function exportMonthToMarkdown(
  month: string,
  monthData: MonthData,
  trackers?: Tracker[]
): string {
  const entries: ExportEntry[] = []
  let totalPhotos = 0
  let totalWords = 0
  let daysWritten = 0
  const trackerCounts: Record<string, number> = {}
  const trackerNames: Record<string, string> = {}
  if (trackers) {
    for (const t of trackers) {
      if (t.enabled && t.special !== 'diary') trackerNames[t.id] = t.name
    }
  }

  for (const dayEntries of Object.values(monthData)) {
    for (const [date, entry] of Object.entries(dayEntries)) {
      const photos = entry.photos || []
      entries.push({ date, content: entry.content, photos, meals: entry.meals })
      if (entry.content) {
        daysWritten++
        totalWords += countOwnWords(entry.content)
      }
      totalPhotos += countEntryPhotos(entry)
      if (trackers && entry.content) {
        const ignored = entry.ignoredTrackers || []
        for (const id of matchTrackers(entry.content, trackers)) {
          if (ignored.includes(id)) continue
          const name = trackerNames[id]
          if (name) trackerCounts[name] = (trackerCounts[name] || 0) + 1
        }
      }
    }
  }
  entries.sort((a, b) => a.date.localeCompare(b.date))

  return monthToMarkdown(month, entries, {
    month,
    daysWritten,
    totalPhotos,
    totalWords,
    trackerCounts: Object.keys(trackerCounts).length > 0 ? trackerCounts : undefined,
  })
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
  }
  return zip.generateAsync({ type: 'blob' })
}

export interface Backup {
  journal: Record<string, MonthData>
  settings: BackupSettings
  kms: Record<string, number>
}

export function exportBackup({ journal, settings, kms }: Backup) {
  const { list, ...rest } = settings
  const payload = {
    app: 'A diario',
    version: '1.1',
    exportedAt: new Date().toISOString(),
    journal,
    trackers: list,
    settings: rest,
    kms,
  }
  downloadBlob(JSON.stringify(payload, null, 2), `adiario-backup-${today()}.json`, 'application/json')
}

/** Lee un backup; los anteriores a la 1.1 no traen settings ni km. */
export function parseBackup(text: string): Backup | null {
  try {
    const data = JSON.parse(text)
    if (data.app !== 'A diario') return null
    const list = Array.isArray(data.trackers) && data.trackers.length > 0 ? { list: data.trackers } : {}
    return { journal: data.journal || {}, settings: { ...(data.settings || {}), ...list }, kms: data.kms || {} }
  } catch {
    return null
  }
}
