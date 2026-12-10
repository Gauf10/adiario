import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { EcosLink } from '../../types/journal'

interface MarkdownPreviewProps {
  content: string
  ecosLinks: EcosLink[]
  onEdit: () => void
  onDeleteImage?: (url: string) => void
}

interface ContentSegment {
  text: string
  align: string
}

function splitContentByAlignment(content: string): ContentSegment[] {
  const segments: ContentSegment[] = []
  const re = /<div\s+class="align-(\w+)">\n*([\s\S]*?)\n*<\/div>/g
  let lastIndex = 0

  for (const match of content.matchAll(re)) {
    const before = content.slice(lastIndex, match.index)
    if (before.trim()) {
      segments.push({ text: before, align: 'left' })
    }
    segments.push({ text: match[2], align: match[1] })
    lastIndex = (match.index || 0) + match[0].length
  }

  const after = content.slice(lastIndex)
  if (after.trim()) {
    segments.push({ text: after, align: 'left' })
  }

  return segments.length > 0 ? segments : [{ text: content, align: 'left' }]
}

export default function MarkdownPreview({ content, ecosLinks, onEdit, onDeleteImage }: MarkdownPreviewProps) {
  if (!content && ecosLinks.length === 0) {
    return (
      <div className="preview-empty">
        <p>No hay contenido todavía.</p>
        <button className="btn btn-ghost" onClick={onEdit}>Escribir</button>
      </div>
    )
  }

  const segments = splitContentByAlignment(content)

  return (
    <div className="preview-content">
      {content ? (
        segments.map((seg, i) => (
          <div key={i} className={`align-${seg.align}`}>
            <Markdown
              remarkPlugins={[remarkGfm]}
              components={{
                a: ({ href, children }) => (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                ),
                img: ({ src }) => (
                  <span className="preview-image-wrap">
                    <img src={src} alt="Foto" />
                    {onDeleteImage && src && (
                      <button
                        className="preview-image-delete"
                        onClick={(e) => { e.stopPropagation(); onDeleteImage(src) }}
                        title="Eliminar foto"
                      >
                        ✕
                      </button>
                    )}
                  </span>
                ),
              }}
            >
              {seg.text}
            </Markdown>
          </div>
        ))
      ) : (
        <p className="preview-empty-text">Sin contenido</p>
      )}
      {ecosLinks.length > 0 && <EcosLinksList links={ecosLinks} />}
    </div>
  )
}

function EcosLinksList({ links }: { links: EcosLink[] }) {
  const icons: Record<string, string> = {
    book: '📖', podcast: '🎙️', person: '👤', project: '🚀', talk: '🎤',
  }
  return (
    <div className="preview-ecos-links">
      <h4>Vínculos</h4>
      {links.map((l) => (
        <div key={l.id} className="preview-ecos-item">
          <span>{icons[l.type] || '🔗'} <strong>{l.title}</strong></span>
          <span className="preview-ecos-type">{l.type}</span>
        </div>
      ))}
    </div>
  )
}
