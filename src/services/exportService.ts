import { monthToMarkdown, entryToMarkdown, type MealMap } from '../utils/markdown'
import type { MonthData, DayEntries, JournalEntry, EcosLink } from '../types/journal'
import type { Tracker } from '../types/tracker'
import { matchTrackers } from './trackerService'
import JSZip from 'jszip'

function wordCount(text: string): number {
  if (!text) return 0
  return text.trim().split(/\s+/).length
}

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
  ecosLinks: EcosLink[]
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
      entries.push({ date, content: entry.content, photos, ecosLinks: entry.ecosLinks || [], meals: entry.meals })
      if (entry.content) {
        daysWritten++
        totalWords += wordCount(entry.content)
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
    for (const dayEntries of Object.values(data)) {
      for (const [date, entry] of Object.entries(dayEntries)) {
        const photos = entry.photos || []
        if (photos.length > 0) {
          const folder = zip.folder(`photos/${date}`)
          for (const [i, photo] of photos.entries()) {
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

export function parseMarkdownMonth(md: string): { month: string; entries: JournalEntry[] } | null {
  try {
    let body = md.trimStart()

    // quitar front matter YAML (--- ... ---) del exportado
    const fm = body.match(/^---\n[\s\S]*?\n---\s*\n?/)
    if (fm) body = body.slice(fm[0].length).trimStart()

    const monthMatch = body.match(/^#\s+(.+)\n/)
    if (!monthMatch) return null
    body = body.replace(/^#\s+.+\n/, '')

    const entries: JournalEntry[] = []
    const sections = body.split(/\n---\n+/)
    const summaryMatch = body.match(/# Resumen del mes/)

    for (const section of sections) {
      if (!section.trim() || section.startsWith('# Resumen')) continue

      const lines = section.trim().split('\n')
      const dateMatch = lines[0].match(/^##\s+(.+)$/)
      if (!dateMatch) continue

      const dateTitle = dateMatch[1]
      const dateStr = parseDateFromTitle(dateTitle)
      if (!dateStr) continue

      const contentLines: string[] = []
      const photos: string[] = []
      const ecosLinks: EcosLink[] = []
      const meals: MealMap = {}
      let inLinks = false
      let inPhotos = false
      let inMeals = false

      for (let i = 1; i < lines.length; i++) {
        const line = lines[i]

        if (line.startsWith('### Vínculos')) {
          inLinks = true
          inPhotos = false
          inMeals = false
          continue
        }

        if (line.startsWith('### Comidas')) {
          inMeals = true
          inLinks = false
          inPhotos = false
          continue
        }

        if (inMeals) {
          const mealMatch = line.match(/^\s*-\s*(Desayuno|Almuerzo|Merienda|Cena)\s*:\s*(.+)$/i)
          if (mealMatch) {
            const mealKeyMap: Record<string, keyof MealMap> = {
              desayuno: 'breakfast',
              almuerzo: 'lunch',
              merienda: 'merienda',
              cena: 'dinner',
            }
            const key = mealKeyMap[mealMatch[1].toLowerCase()]
            if (key) meals[key] = mealMatch[2].trim()
            continue
          }
          if (line.trim() === '') continue
          inMeals = false
        }

        if (inLinks) {
          const linkMatch = line.match(/^\s*-\s+\S+\s+\*\*(.+?)\*\*\s+—\s+_(.+?)_/)
          if (linkMatch) {
            const typeMap: Record<string, string> = { libro: 'book', podcast: 'podcast', persona: 'person', proyecto: 'project', charla: 'talk' }
            ecosLinks.push({
              title: linkMatch[1],
              type: (typeMap[linkMatch[2].toLowerCase()] || linkMatch[2]) as EcosLink['type'],
              id: dateStr + '-' + i,
            })
            continue
          }
          if (line.trim() === '') continue
          inLinks = false
        }

        if (line.startsWith('![')) {
          const urlMatch = line.match(/!\[.*?\]\((.+?)\)/)
          if (urlMatch) photos.push(urlMatch[1])
          inPhotos = true
          continue
        }
        if (inPhotos && line.trim() === '') { inPhotos = false; continue }
        if (inPhotos) continue

        if (line.startsWith('---')) continue
        contentLines.push(line)
      }

      const content = contentLines.join('\n').trim()
      entries.push({
        date: dateStr,
        content,
        photos,
        ecosLinks,
        meals: Object.keys(meals).length > 0 ? meals : undefined,
        createdAt: dateStr + 'T12:00:00.000Z',
        updatedAt: dateStr + 'T12:00:00.000Z',
      })
    }

    const month = dateStrToMonth(entries[0]?.date || '')
    return { month, entries }
  } catch {
    return null
  }
}

export function parseLegacyMarkdownMonth(md: string): { month: string; entries: JournalEntry[] } | null {
  try {
    const body = md.trimStart()
    const dayHeaderRe = /^#\s+\*\*(.+?)\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\*\*\s*$/

    const entries: JournalEntry[] = []
    const lines = body.split('\n')
    let i = 0

    while (i < lines.length) {
      const line = lines[i]
      const dayMatch = line.match(dayHeaderRe)
      if (dayMatch) {
        const dateStr = parseDateFromTitle(dayMatch[2])
        if (dateStr) {
          i++
          const contentLines: string[] = []
          const photos: string[] = []
          const ecosLinks: EcosLink[] = []
          const meals: MealMap = {}
          let inLinks = false
          let inPhotos = false
          let inMeals = false

          while (i < lines.length) {
            const nextLine = lines[i]
            if (nextLine.match(dayHeaderRe)) break
            if (nextLine.startsWith('# Resumen del mes')) break

            if (nextLine.startsWith('### Vínculos')) {
              inLinks = true
              inPhotos = false
              inMeals = false
              i++
              continue
            }

            if (nextLine.startsWith('### Comidas')) {
              inMeals = true
              inLinks = false
              inPhotos = false
              i++
              continue
            }

            if (inMeals) {
              const mealMatch = nextLine.match(/^\s*-\s*(Desayuno|Almuerzo|Merienda|Cena)\s*:\s*(.+)$/i)
              if (mealMatch) {
                const mealKeyMap: Record<string, keyof MealMap> = {
                  desayuno: 'breakfast',
                  almuerzo: 'lunch',
                  merienda: 'merienda',
                  cena: 'dinner',
                }
                const key = mealKeyMap[mealMatch[1].toLowerCase()]
                if (key) meals[key] = mealMatch[2].trim()
                i++
                continue
              }
              if (nextLine.trim() === '') { i++; continue }
              inMeals = false
            }

            if (inLinks) {
              const linkMatch = nextLine.match(/^\s*-\s+\S+\s+\*\*(.+?)\*\*\s+—\s+_(.+?)_/)
              if (linkMatch) {
                const typeMap: Record<string, string> = { libro: 'book', podcast: 'podcast', persona: 'person', proyecto: 'project', charla: 'talk' }
                ecosLinks.push({
                  title: linkMatch[1],
                  type: (typeMap[linkMatch[2].toLowerCase()] || linkMatch[2]) as EcosLink['type'],
                  id: dateStr + '-' + i,
                })
                i++
                continue
              }
              if (nextLine.trim() === '') { i++; continue }
              inLinks = false
            }

            if (nextLine.startsWith('![')) {
              const urlMatch = nextLine.match(/!\[.*?\]\((.+?)\)/)
              if (urlMatch) photos.push(urlMatch[1])
              inPhotos = true
              i++
              continue
            }
            if (inPhotos && nextLine.trim() === '') { inPhotos = false; i++; continue }
            if (inPhotos) { i++; continue }

            if (nextLine.startsWith('---')) { i++; continue }
            contentLines.push(nextLine)
            i++
          }

          const content = contentLines.join('\n').trim()
          entries.push({
            date: dateStr,
            content,
            photos,
            ecosLinks,
            meals: Object.keys(meals).length > 0 ? meals : undefined,
            createdAt: dateStr + 'T12:00:00.000Z',
            updatedAt: dateStr + 'T12:00:00.000Z',
          })
        } else {
          i++
        }
      } else {
        i++
      }
    }

    if (entries.length === 0) return null
    const month = dateStrToMonth(entries[0].date)
    return { month, entries }
  } catch {
    return null
  }
}

function parseDateFromTitle(title: string): string | null {
  const meses: Record<string, string> = {
    enero: '01', febrero: '02', marzo: '03', abril: '04', mayo: '05', junio: '06',
    julio: '07', agosto: '08', septiembre: '09', octubre: '10', noviembre: '11', diciembre: '12',
  }
  // Try D/M/YY format first (e.g., 3/1/26 or Sábado 3/1/26)
  const dmyMatch = title.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/)
  if (dmyMatch) {
    const day = dmyMatch[1].padStart(2, '0')
    const month = dmyMatch[2].padStart(2, '0')
    let year = dmyMatch[3]
    if (year.length === 2) year = '20' + year // assume 20XX for 2-digit years
    return `${year}-${month}-${day}`
  }
  // Try original format: D de mes de YYYY
  const match = title.match(
    /^(\w+,\s*)?(\d+)\s+de\s+(\w+)\s+de\s+(\d{4})$/i
  )
  if (!match) return null
  const day = match[2].padStart(2, '0')
  const month = meses[match[3].toLowerCase()]
  const year = match[4]
  if (!month) return null
  return `${year}-${month}-${day}`
}

function dateStrToMonth(dateStr: string): string {
  return dateStr ? dateStr.slice(0, 7) : ''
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
