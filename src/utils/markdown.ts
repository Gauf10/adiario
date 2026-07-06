import type { EcosLink } from '../types/journal'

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
  ecosLinks: EcosLink[] = []
): string {
  const d = new Date(date + 'T12:00:00')
  const title = d.toLocaleDateString('es-AR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  let md = `# ${title}\n\n`
  md += content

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

export function monthToMarkdown(
  month: string,
  entries: { date: string; content: string; photos: string[]; ecosLinks?: EcosLink[] }[]
): string {
  const [y, m] = month.split('-')
  const d = new Date(Number(y), Number(m) - 1, 1)
  const title = d.toLocaleDateString('es-AR', {
    month: 'long',
    year: 'numeric',
  })

  let md = `# ${title}\n\n`

  for (const entry of entries) {
    if (!entry.content && entry.photos.length === 0 && (!entry.ecosLinks || entry.ecosLinks.length === 0)) continue
    md += entryToMarkdown(entry.date, entry.content, entry.photos, entry.ecosLinks)
    md += '\n---\n\n'
  }

  return md
}
