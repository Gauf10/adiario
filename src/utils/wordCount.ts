export function countOwnWords(text: string): number {
  if (!text) return 0
  let inItalic = false
  let clean = ''
  let i = 0

  while (i < text.length) {
    if (text[i] === '*' && text[i + 1] === '*' && text[i + 2] === '*') {
      inItalic = !inItalic; i += 3; continue
    }
    if (text[i] === '_' && text[i + 1] === '_' && text[i + 2] === '_') {
      inItalic = !inItalic; i += 3; continue
    }
    if (text[i] === '*' && text[i + 1] === '*') {
      i += 2; continue
    }
    if (text[i] === '_' && text[i + 1] === '_') {
      i += 2; continue
    }
    if (text[i] === '*') {
      inItalic = !inItalic; i += 1; continue
    }
    if (text[i] === '_') {
      inItalic = !inItalic; i += 1; continue
    }
    if (!inItalic) clean += text[i]
    i++
  }

  return clean.trim().split(/\s+/).filter(Boolean).length
}
