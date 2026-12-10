import type { EcosLink } from '../types/journal'

export interface MealMap {
  breakfast?: string
  lunch?: string
  dinner?: string
  merienda?: string
}

export function hasMeals(meals?: MealMap): boolean {
  if (!meals) return false
  return !!(meals.breakfast || meals.lunch || meals.dinner || meals.merienda)
}

export function mealsToMarkdown(meals?: MealMap): string {
  if (!hasMeals(meals)) return ''
  const labels: { key: keyof MealMap; label: string }[] = [
    { key: 'breakfast', label: 'Desayuno' },
    { key: 'lunch', label: 'Almuerzo' },
    { key: 'merienda', label: 'Merienda' },
    { key: 'dinner', label: 'Cena' },
  ]
  const lines: string[] = []
  for (const { key, label } of labels) {
    const v = (meals![key] || '').trim()
    if (v) lines.push(`- ${label}: ${v}`)
  }
  if (lines.length === 0) return ''
  return `\n\n### Comidas\n\n${lines.join('\n')}\n`
}

function linksToMarkdown(links: EcosLink[]): string {
  if (!links || links.length === 0) return ''
  const lines = links.map((l) => {
    const icons: Record<string, string> = {
      book: '📖', podcast: '🎙️', person: '👤', project: '🚀', talk: '🎤',
    }
    return `- ${icons[l.type] || '🔗'} **${l.title}** — _${l.type}_ ([ver en Ecos](https://ecos.app/links/${l.type}/${l.id}))`
  })
  return `\n\n### Vínculos\n\n${lines.join('\n')}\n`
}

export function entryToMarkdown(
  date: string,
  content: string,
  photos: string[],
  ecosLinks: EcosLink[] = [],
  meals?: MealMap
): string {
  const d = new Date(date + 'T12:00:00')
  const title = d.toLocaleDateString('es-AR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  let md = `## ${title}\n\n`
  md += content

  const mealsMd = mealsToMarkdown(meals)
  if (mealsMd) md += mealsMd

  const extra = linksToMarkdown(ecosLinks)
  if (extra) md += extra

  if (photos.length > 0) {
    md += '\n---\n\n'
    for (const photo of photos) {
      md += `![Foto](${photo})\n\n`
    }
  }

  return md
}

interface MonthFrontMatter {
  month: string
  daysWritten: number
  totalPhotos: number
  totalWords: number
  trackerCounts?: Record<string, number>
}

export function monthToMarkdown(
  month: string,
  entries: { date: string; content: string; photos: string[]; ecosLinks?: EcosLink[]; meals?: MealMap }[],
  frontMatter?: MonthFrontMatter
): string {
  const [y, m] = month.split('-')
  const d = new Date(Number(y), Number(m) - 1, 1)
  const title = d.toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
  })

  let md = ''

  if (frontMatter) {
    md += '---\n'
    md += `month: ${frontMatter.month}\n`
    md += `days_written: ${frontMatter.daysWritten}\n`
    md += `total_photos: ${frontMatter.totalPhotos}\n`
    md += `total_words: ${frontMatter.totalWords}\n`
    if (frontMatter.trackerCounts && Object.keys(frontMatter.trackerCounts).length > 0) {
      md += `trackers:\n`
      for (const [id, count] of Object.entries(frontMatter.trackerCounts)) {
        md += `  ${id}: ${count}\n`
      }
    }
    md += '---\n\n'
  }

  md += `# ${title}\n\n`

  for (const entry of entries) {
    if (!entry.content && entry.photos.length === 0 && (!entry.ecosLinks || entry.ecosLinks.length === 0) && !hasMeals(entry.meals)) continue
    md += entryToMarkdown(entry.date, entry.content, entry.photos, entry.ecosLinks, entry.meals)
    md += '\n---\n\n'
  }

  if (frontMatter) {
    md += '# Resumen del mes\n\n'
    md += `- Días escritos: ${frontMatter.daysWritten}\n`
    md += `- Fotografías: ${frontMatter.totalPhotos}\n`
    md += `- Palabras: ${frontMatter.totalWords}\n`
    if (frontMatter.trackerCounts && Object.keys(frontMatter.trackerCounts).length > 0) {
      md += `- Trackers:\n`
      for (const [id, count] of Object.entries(frontMatter.trackerCounts)) {
        md += `    - ${id}: ${count} días\n`
      }
    }
    md += '\n'
  }

  return md
}
