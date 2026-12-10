import { marked } from 'marked'

export function isHtml(text: string): boolean {
  return /^\s*<[a-z][\s\S]*>/i.test(text.trim())
}

export function markdownToHtml(md: string): string {
  return marked.parse(md, { async: false }) as string
}

export function ensureHtml(content: string): string {
  if (!content) return ''
  const html = isHtml(content) ? content : markdownToHtml(content)
  // Los <img> con src blob: (pegados desde otra pestaña/origen, p. ej. WhatsApp)
  // no pueden cargarse ni persisten entre sesiones: se descartan para no dejar
  // iconos rotos en el contenido.
  return html.replace(/<img\b[^>]*src=["']blob:[^"']*["'][^>]*>/gi, '')
}
