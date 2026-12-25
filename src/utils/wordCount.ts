import { htmlToPlainText } from './search'

/** Palabras propias: sin etiquetas y sin lo que está en cursiva (citas). */
export function countOwnWords(html: string): number {
  if (!html) return 0
  const own = html.replace(/<(em|i)(\s[^>]*)?>[\s\S]*?<\/(\1)>/gi, '')
  return htmlToPlainText(own).split(/\s+/).filter(Boolean).length
}
