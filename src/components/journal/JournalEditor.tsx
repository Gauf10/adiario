import { useState, useCallback, useRef, useEffect } from 'react'
import type { JournalEntry, SaveStatus, EcosLink } from '../../types/journal'
import type { Tracker } from '../../types/tracker'
import PhotoUpload from '../common/PhotoUpload'
import SaveIndicator from '../common/SaveIndicator'
import TrackerBadge from '../trackers/TrackerBadge'
import EcosLinksSection from './EcosLinksSection'
import { matchTrackers } from '../../services/trackerService'

interface JournalEditorProps {
  date: string
  entry: JournalEntry | null
  saveStatus: SaveStatus
  trackers: Tracker[]
  onContentChange: (content: string) => void
  onSave: () => void
  onPhotosUpload: (files: FileList) => void
  onDateChange: (delta: number) => void
  onEcosLinksChange: (links: EcosLink[]) => void
}

export default function JournalEditor({
  date,
  entry,
  saveStatus,
  trackers,
  onContentChange,
  onSave,
  onPhotosUpload,
  onDateChange,
  onEcosLinksChange,
}: JournalEditorProps) {
  const [content, setContent] = useState(entry?.content || '')
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [showLinkInput, setShowLinkInput] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')
  const [linkText, setLinkText] = useState('')

  useEffect(() => {
    setContent(entry?.content || '')
  }, [date, entry])

  const handleChange = useCallback(
    (value: string) => {
      setContent(value)
      onContentChange(value)
    },
    [onContentChange]
  )

  const handlePaste = useCallback(
    (e: React.ClipboardEvent) => {
      const text = e.clipboardData.getData('text/plain')
      const html = e.clipboardData.getData('text/html')
      if (html) {
        const parser = new DOMParser()
        const doc = parser.parseFromString(html, 'text/html')
        const links = doc.querySelectorAll('a[href]')
        if (links.length > 0) {
          e.preventDefault()
          let mdText = text
          links.forEach((link) => {
            const href = link.getAttribute('href') || ''
            const linkText = link.textContent || href
            mdText = mdText.replace(linkText, `[${linkText}](${href})`)
          })
          handleChange(content + mdText)
          return
        }
      }
      if (isUrl(text)) {
        e.preventDefault()
        handleChange(content + `[${text}](${text})`)
      }
    },
    [content, handleChange]
  )

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault()
        onSave()
      }
      if (e.key === 'ArrowLeft' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onDateChange(-1)
      }
      if (e.key === 'ArrowRight' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        onDateChange(1)
      }
    },
    [onSave, onDateChange]
  )

  const insertLink = useCallback(() => {
    if (!linkUrl) return
    const md = linkText ? `[${linkText}](${linkUrl})` : `<${linkUrl}>`
    const textarea = textareaRef.current
    if (textarea) {
      const start = textarea.selectionStart
      const before = content.slice(0, start)
      const after = content.slice(textarea.selectionEnd)
      handleChange(before + md + after)
    } else {
      handleChange(content + '\n' + md)
    }
    setShowLinkInput(false)
    setLinkUrl('')
    setLinkText('')
  }, [linkUrl, linkText, content, handleChange])

  const matchedTrackers = matchTrackers(content, trackers)
  const dayName = new Date(date + 'T12:00:00').toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="journal-editor">
      <div className="journal-editor-header">
        <button className="btn btn-icon" onClick={() => onDateChange(-1)} title="Día anterior">
          ←
        </button>
        <h2 className="journal-editor-date">{dayName}</h2>
        <button className="btn btn-icon" onClick={() => onDateChange(1)} title="Día siguiente">
          →
        </button>
      </div>

      <div className="journal-editor-toolbar">
        <button
          className="btn btn-icon"
          onClick={() => {
            const textarea = textareaRef.current
            if (!textarea) return
            const start = textarea.selectionStart
            const before = content.slice(0, start)
            const after = content.slice(textarea.selectionEnd)
            handleChange(before + '**' + after)
          }}
          title="Negrita"
        >
          <strong>B</strong>
        </button>
        <button
          className="btn btn-icon"
          onClick={() => {
            const textarea = textareaRef.current
            if (!textarea) return
            const start = textarea.selectionStart
            const before = content.slice(0, start)
            const after = content.slice(textarea.selectionEnd)
            handleChange(before + '*' + after)
          }}
          title="Cursiva"
        >
          <em>I</em>
        </button>
        <button
          className="btn btn-icon"
          onClick={() => {
            const textarea = textareaRef.current
            if (!textarea) return
            const start = textarea.selectionStart
            const before = content.slice(0, start)
            const after = content.slice(textarea.selectionEnd)
            handleChange(before + '\n- ' + after.trimStart())
          }}
          title="Lista"
        >
          •
        </button>
        <button
          className="btn btn-icon"
          onClick={() => setShowLinkInput(!showLinkInput)}
          title="Enlace"
        >
          🔗
        </button>
        <div className="toolbar-spacer" />
        <PhotoUpload onUpload={onPhotosUpload} />
        <SaveIndicator status={saveStatus} />
      </div>

      {showLinkInput && (
        <div className="link-input">
          <input
            type="text"
            placeholder="URL del enlace"
            value={linkUrl}
            onChange={(e) => setLinkUrl(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && insertLink()}
            autoFocus
          />
          <input
            type="text"
            placeholder="Texto del enlace (opcional)"
            value={linkText}
            onChange={(e) => setLinkText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && insertLink()}
          />
          <button className="btn btn-primary btn-sm" onClick={insertLink}>
            Insertar
          </button>
        </div>
      )}

      <EcosLinksSection
        links={entry?.ecosLinks || []}
        onChange={onEcosLinksChange}
      />

      <textarea
        ref={textareaRef}
        className="journal-editor-textarea"
        value={content}
        onChange={(e) => handleChange(e.target.value)}
        onPaste={handlePaste}
        onKeyDown={handleKeyDown}
        placeholder="¿Qué pasó hoy?"
      />

      <div className="journal-editor-trackers">
        {matchedTrackers.map((id) => (
          <TrackerBadge key={id} trackerId={id} trackers={trackers} />
        ))}
      </div>
    </div>
  )
}

function isUrl(text: string): boolean {
  try {
    new URL(text)
    return true
  } catch {
    return false
  }
}
