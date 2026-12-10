import { useState, useEffect, useMemo, useCallback } from 'react'
import type { MonthData } from '../../types/journal'
import { decodeHtml } from '../../lib/htmlEdit'

interface DiaryLink {
  url: string
  text: string
  date: string
}

interface LinksPageProps {
  getAllEntries: () => Promise<Record<string, MonthData>>
  onOpenDay: (date: string) => void
  onEditLink: (date: string, oldUrl: string, oldText: string, newUrl: string, newText: string) => Promise<boolean>
}

function monthLabel(date: string): string {
  const d = new Date(date + 'T12:00:00')
  const s = d.toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
  return s.charAt(0).toUpperCase() + s.slice(1)
}

function extractLinks(content: string): { url: string; text: string }[] {
  if (!content) return []
  const links: { url: string; text: string }[] = []

  const markdownLinkRe = /\[([^\]]*)\]\(([^)]+)\)/g
  for (let mm = markdownLinkRe.exec(content); mm !== null; mm = markdownLinkRe.exec(content)) {
    links.push({ text: mm[1] || mm[2], url: mm[2] })
  }

  const htmlLinkRe = /<a\s+[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi
  for (let hh = htmlLinkRe.exec(content); hh !== null; hh = htmlLinkRe.exec(content)) {
    const innerText = hh[2].replace(/<[^>]+>/g, '').trim()
    const href = decodeHtml(hh[1])
    if (innerText && !links.some((l) => l.url === href)) {
      links.push({ text: innerText, url: href })
    }
  }

  return links
}

export default function LinksPage({ getAllEntries, onOpenDay, onEditLink }: LinksPageProps) {
  const [links, setLinks] = useState<DiaryLink[]>([])
  const [loading, setLoading] = useState(true)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [editUrl, setEditUrl] = useState('')
  const [editText, setEditText] = useState('')
  const [saving, setSaving] = useState(false)

  const loadLinks = useCallback(async () => {
    try {
      const all = await getAllEntries()
      const found: DiaryLink[] = []
      for (const monthKey of Object.keys(all).sort()) {
        const monthData = all[monthKey]
        for (const dayKey of Object.keys(monthData).sort((a, b) => Number(a) - Number(b))) {
          const day = monthData[dayKey]
          for (const [date, entry] of Object.entries(day).sort()) {
            const extracted = extractLinks(entry.content)
            for (const link of extracted) {
              found.push({ ...link, date })
            }
          }
        }
      }
      found.sort((a, b) => b.date.localeCompare(a.date))
      setLinks(found)
      setLoading(false)
    } catch {
      setLinks([])
      setLoading(false)
    }
  }, [getAllEntries])

  useEffect(() => {
    loadLinks()
  }, [loadLinks])

  const grouped = useMemo(() => {
    const map = new Map<string, DiaryLink[]>()
    for (const l of links) {
      const key = l.date.slice(0, 7)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(l)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [links])

  const startEdit = (i: number) => {
    setEditingIndex(i)
    setEditUrl(links[i].url)
    setEditText(links[i].text)
  }

  const cancelEdit = () => setEditingIndex(null)

  const saveEdit = async (i: number) => {
    const link = links[i]
    if (!editUrl.trim() && !editText.trim()) {
      cancelEdit()
      return
    }
    setSaving(true)
    try {
      await onEditLink(link.date, link.url, link.text, editUrl.trim(), editText.trim())
      setEditingIndex(null)
      await loadLinks()
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="links-page"><div className="loading-spinner" /></div>
  }

  if (links.length === 0) {
    return (
      <div className="links-page">
        <h2 className="links-page-title">Enlaces</h2>
        <p className="links-empty">Aún no hay enlaces en el diario.</p>
      </div>
    )
  }

  return (
    <div className="links-page">
      <div className="links-page-header">
        <h2 className="links-page-title">Enlaces</h2>
        <span className="links-count">{links.length} enlaces</span>
      </div>
      <div className="links-groups">
        {grouped.map(([key, monthLinks]) => (
            <div key={key} className="links-group">
              <p className="gallery-group-title">{monthLabel(key + '-01')}</p>
              <div className="links-list">
                {monthLinks.map((link, i) => {
                  const flatIndex = links.indexOf(link)
                  return (
                    <div
                      key={`${link.date}-${i}`}
                      className={`links-item${editingIndex === flatIndex ? ' links-item--editing' : ''}`}
                    >
                      <div className="links-item-info">
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="links-item-url"
                        >
                          {link.text || link.url}
                        </a>
                        <span className="links-item-date">{link.date}</span>
                      </div>
                      <div className="links-item-actions">
                        {editingIndex === flatIndex ? (
                          <div className="links-edit-form">
                            <div className="links-edit-field">
                              <label className="links-edit-label" htmlFor={`link-title-${flatIndex}`}>Título</label>
                              <input
                                id={`link-title-${flatIndex}`}
                                className="links-edit-input"
                                value={editText}
                                onChange={(e) => setEditText(e.target.value)}
                                placeholder="Texto visible del enlace"
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                              />
                            </div>
                            <div className="links-edit-field">
                              <label className="links-edit-label" htmlFor={`link-url-${flatIndex}`}>URL</label>
                              <input
                                id={`link-url-${flatIndex}`}
                                className="links-edit-input"
                                value={editUrl}
                                onChange={(e) => setEditUrl(e.target.value)}
                                placeholder="https://..."
                                autoComplete="off"
                                autoCorrect="off"
                                spellCheck={false}
                              />
                            </div>
                            <div className="links-edit-actions">
                              <button
                                className="btn btn-sm"
                                onClick={() => saveEdit(flatIndex)}
                                disabled={saving}
                              >
                                Guardar
                              </button>
                              <button className="btn btn-ghost btn-sm" onClick={cancelEdit} disabled={saving}>
                                Cancelar
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <button
                              className="btn btn-icon btn-xs"
                              onClick={() => startEdit(flatIndex)}
                              title="Editar enlace"
                            >
                              ✏️
                            </button>
                            <button
                              className="btn btn-icon btn-xs"
                              onClick={() => onOpenDay(link.date)}
                              title="Abrir día"
                            >
                              📅
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
        ))}
      </div>
    </div>
  )
}
