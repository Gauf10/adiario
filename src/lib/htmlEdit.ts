export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

export function escapeAttr(s: string): string {
  return escapeHtml(s).replace(/"/g, '&quot;')
}

export function decodeHtml(s: string): string {
  const el = document.createElement('textarea')
  el.innerHTML = s
  return el.value
}

const hrefRe = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
const imgRe = /<img\s+[^>]*src="([^"]+)"[^>]*>/gi

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function replaceAnchor(
  content: string,
  oldUrl: string,
  _oldText: string,
  newUrl: string,
  newText: string
): string {
  if (!content) return content
  const target = oldUrl.trim()
  let changed = false
  let out = content

  // Markdown: [text](url)
  const mdRe = new RegExp(`\\[([^\\]]*)\\]\\(${escapeRegex(target)}\\)`)
  out = out.replace(mdRe, (m, mdText: string) => {
    if (changed) return m
    changed = true
    if (!newUrl.trim()) return mdText
    return `[${newText.trim() ? newText.trim() : mdText}](${newUrl.trim()})`
  })
  if (changed) return out

  // HTML: <a href="url">text</a>
  out = out.replace(hrefRe, (m, href: string, inner: string) => {
    if (changed) return m
    if (decodeHtml(href) !== target && href !== target) return m
    changed = true
    if (!newUrl.trim()) return inner
    const newInner = newText.trim() ? escapeHtml(newText.trim()) : inner
    const attrs = m
      .slice(2, m.indexOf('>'))
      .replace(/\shref="[^"]*"/i, '')
      .trim()
    const newAttrs = attrs ? ` ${attrs}` : ''
    return `<a${newAttrs} href="${escapeAttr(newUrl.trim())}">${newInner}</a>`
  })
  return changed ? out : content
}

export function removeImage(content: string, url: string): string {
  if (!content) return content
  const target = url.trim()
  let changed = false
  const out = content.replace(imgRe, (m, src: string) => {
    if (decodeHtml(src) === target) {
      changed = true
      return ''
    }
    return m
  })
  return changed ? out : content
}

export function replaceImageSrc(content: string, oldUrl: string, newUrl: string): string {
  if (!content) return content
  const target = oldUrl.trim()
  let changed = false
  const out = content.replace(imgRe, (m, src: string) => {
    if (decodeHtml(src) === target) {
      changed = true
      return m.replace(/src="[^"]*"/, `src="${escapeAttr(newUrl)}"`)
    }
    return m
  })
  return changed ? out : content
}

export function storagePathFromUrl(url: string): string | null {
  try {
    const u = new URL(url)
    if (!u.pathname.startsWith('/v0/b/')) return null
    const idx = u.pathname.indexOf('/o/')
    if (idx === -1) return null
    return decodeURIComponent(u.pathname.slice(idx + 3))
  } catch {
    return null
  }
}
