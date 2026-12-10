import { useState, useCallback, useRef, useEffect } from 'react'
import type { JournalEntry, SaveStatus, EcosLink } from '../../types/journal'
import type { Tracker, ReflectionPrompt } from '../../types/tracker'
import SaveIndicator from '../common/SaveIndicator'
import TrackerBadge from '../trackers/TrackerBadge'
import EcosLinksSection from './EcosLinksSection'
import ReflectionPrompts from './ReflectionPrompts'
import MealsSection from './MealsSection'
import RichEditor, { type RichEditorHandle } from './RichEditor'
import PhotoCropper from '../common/PhotoCropper'
import { matchTrackers } from '../../services/trackerService'
import { uploadPhoto } from '../../lib/storage'
import { ensureHtml } from '../../utils/contentFormat'

interface JournalEditorProps {
  date: string
  entry: JournalEntry | null
  saveStatus: SaveStatus
  trackers: Tracker[]
  ecosEnabled: boolean
  reflectionPrompts: ReflectionPrompt[]
  onContentChange: (content: string) => void
  onSave: () => void
  onDateChange: (delta: number) => void
  onEcosLinksChange: (links: EcosLink[]) => void
  meals: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }
  onMealsChange: (meals: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }) => void
  onTrackersChange: (ignored: string[]) => void
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  const dayName = d.toLocaleDateString('es-AR', { weekday: 'long' })
  const monthName = d.toLocaleDateString('es-AR', { month: 'long' })
  const day = d.getDate()
  const year = d.getFullYear()
  return `${dayName.charAt(0).toUpperCase() + dayName.slice(1)} ${day} de ${monthName} de ${year}`
}

export default function JournalEditor({
  date,
  entry,
  saveStatus,
  trackers,
  ecosEnabled,
  reflectionPrompts,
  onContentChange,
  onSave,
  onDateChange,
  onEcosLinksChange,
  meals,
  onMealsChange,
  onTrackersChange,
}: JournalEditorProps) {
  const initialContent = ensureHtml(entry?.content || '')
  const [content, setContent] = useState(initialContent)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [pendingCropFile, setPendingCropFile] = useState<File | null>(null)
  const [uploadError, setUploadError] = useState('')
  const [copied, setCopied] = useState(false)
  const [ignoredTrackers, setIgnoredTrackers] = useState<string[]>(entry?.ignoredTrackers || [])
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [searchIndex, setSearchIndex] = useState(0)
  const [searchCount, setSearchCount] = useState(0)
  const editorRef = useRef<RichEditorHandle>(null)
  const initialSyncedRef = useRef(false)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout>>()

  useEffect(() => {
    setContent(ensureHtml(entry?.content || ''))
    initialSyncedRef.current = false
    setSearchQuery('')
    setSearchIndex(0)
    setSearchCount(0)
    setSearchOpen(false)
  }, [date])

  const activeSearchIndex = searchCount ? searchIndex % searchCount : 0

  const stepSearch = useCallback(
    (delta: number) => {
      if (!searchCount) return
      setSearchIndex((activeSearchIndex + delta + searchCount) % searchCount)
    },
    [searchCount, activeSearchIndex]
  )

  const closeSearch = useCallback(() => {
    setSearchOpen(false)
    setSearchQuery('')
    setSearchIndex(0)
    setSearchCount(0)
  }, [])

  useEffect(() => {
    if (!initialSyncedRef.current && entry) {
      setContent(ensureHtml(entry.content || ''))
      initialSyncedRef.current = true
    }
  }, [entry])

  useEffect(() => {
    setIgnoredTrackers(entry?.ignoredTrackers || [])
  }, [entry, date])

  const toggleTrackerIgnored = useCallback(
    (id: string) => {
      setIgnoredTrackers((prev) => {
        const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
        onTrackersChange(next)
        return next
      })
    },
    [onTrackersChange]
  )

  const handleChange = useCallback(
    (value: string) => {
      setContent(value)
      onContentChange(value)
    },
    [onContentChange]
  )

  const uploadCroppedAndInsert = useCallback(
    async (blob: Blob) => {
      setUploadingPhoto(true)
      setPendingCropFile(null)
      setUploadError('')
      try {
        const file = new File([blob], 'photo.jpg', { type: 'image/jpeg' })
        const url = await uploadPhoto(file, date, Date.now())
        const imgHtml = `<img src="${url}" alt="Foto" />`
        editorRef.current?.insertHtml(imgHtml)
      } catch (err) {
        console.error('Upload photo error:', err)
        const code = (err as { code?: string })?.code || ''
        const detail = code.includes('storage/') ? code.replace('storage/', '') : ''
        setUploadError(
          `No se pudo subir la foto${detail ? ` (${detail})` : ''}. Revisá la conexión y probá de nuevo.`
        )
      } finally {
        setUploadingPhoto(false)
      }
    },
    [date]
  )

  const handlePhotoUpload = useCallback(
    (files: FileList) => {
      const file = files[0]
      if (file) setPendingCropFile(file)
    },
    []
  )

  const handlePasteImage = useCallback(
    (file: File) => setPendingCropFile(file),
    []
  )

  const handleCopy = useCallback(() => {
    const text = content.replace(/<[^>]+>/g, '').trim()
    if (!text) return
    const done = () => {
      setCopied(true)
      clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopied(false), 2000)
    }
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => done())
    } else {
      const ta = document.createElement('textarea')
      ta.value = text
      ta.style.position = 'fixed'
      ta.style.opacity = '0'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      document.body.removeChild(ta)
      done()
    }
  }, [content])

  const allMatchedTrackers = matchTrackers(content, trackers)
  const matchedTrackers = allMatchedTrackers.filter((id) => !ignoredTrackers.includes(id))
  const ignoredActive = allMatchedTrackers.filter((id) => ignoredTrackers.includes(id))
  const dayName = formatDate(date)

  const wordCount = content ? (() => {
    let t = content.replace(/<(em|i)(\s[^>]*)?>[\s\S]*?<\/(\1)>/gi, '')
    t = t.replace(/<[^>]+>/g, '').trim()
    return t ? t.split(/\s+/).filter(Boolean).length : 0
  })() : 0
  const photoCount = (content.match(/<img\b/gi) || []).length
  const trackerIcons = matchedTrackers
    .map((id) => trackers.find((t) => t.id === id))
    .filter(Boolean)
    .map((t) => t!.icon)
  const daySummary = [
    photoCount > 0 && `📷 ${photoCount} ${photoCount === 1 ? 'foto' : 'fotos'}`,
    wordCount > 0 && `📝 ${wordCount} ${wordCount === 1 ? 'palabra' : 'palabras'}`,
    trackerIcons.length > 0 && trackerIcons.join(' '),
  ]
    .filter(Boolean)
    .join('   ')

  const DayHeader = () => (
    <div className="journal-editor-header">
      <button className="btn btn-icon" onClick={() => onDateChange(-1)} title="Día anterior">
        ←
      </button>
      <div className="journal-editor-header-center">
        <h2 className="journal-editor-date">{dayName}</h2>
        {daySummary && <p className="journal-editor-summary">{daySummary}</p>}
      </div>
      <button className="btn btn-icon" onClick={() => onDateChange(1)} title="Día siguiente">
        →
      </button>
    </div>
  )

  return (
    <div className="journal-editor">
      {pendingCropFile && (
        <PhotoCropper
          file={pendingCropFile}
          onConfirm={uploadCroppedAndInsert}
          onCancel={() => setPendingCropFile(null)}
        />
      )}

      <DayHeader />

      {searchOpen && (
        <div className="day-search">
          <input
            type="search"
            className="day-search-input"
            placeholder="Buscar en este día"
            value={searchQuery}
            autoFocus
            onChange={(e) => {
              setSearchQuery(e.target.value)
              setSearchIndex(0)
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                stepSearch(e.shiftKey ? -1 : 1)
              } else if (e.key === 'Escape') {
                closeSearch()
              }
            }}
          />
          <span className="day-search-count">
            {!searchQuery.trim()
              ? ''
              : searchCount
                ? `${activeSearchIndex + 1} de ${searchCount}`
                : 'Sin resultados'}
          </span>
          <button type="button" className="btn btn-icon btn-sm" onClick={() => stepSearch(-1)} disabled={!searchCount} title="Anterior">
            ↑
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={() => stepSearch(1)} disabled={!searchCount} title="Siguiente">
            ↓
          </button>
          <button type="button" className="btn btn-icon btn-sm" onClick={closeSearch} title="Cerrar búsqueda">
            ✕
          </button>
        </div>
      )}

      {uploadError && (
        <div className="editor-error-banner" onClick={() => setUploadError('')}>
          {uploadError}
        </div>
      )}

      <div className="rich-editor-wrap">
        <button className="btn btn-icon btn-copy" onClick={handleCopy} title="Copiar todo el texto">
          {copied ? '✓' : '⧉'}
        </button>
        <RichEditor
          ref={editorRef}
          content={content}
          onChange={handleChange}
          placeholder="¿Qué pasó hoy?"
          onPhotoUpload={handlePhotoUpload}
          onPasteImage={handlePasteImage}
          uploadingPhoto={uploadingPhoto}
          searchQuery={searchQuery}
          searchIndex={activeSearchIndex}
          onSearchCount={setSearchCount}
          searchOpen={searchOpen}
          onToggleSearch={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
        />
      </div>

      <ReflectionPrompts content={content} prompts={reflectionPrompts} date={date} onInsert={(text) => editorRef.current?.insertText(text)} />

      <MealsSection meals={meals} onChange={onMealsChange} />

      {ecosEnabled && (
        <EcosLinksSection
          links={entry?.ecosLinks || []}
          onChange={onEcosLinksChange}
        />
      )}

      <div className="journal-editor-trackers">
        {matchedTrackers.length > 0 && (
          <>
            <p className="journal-editor-trackers-label">✓ Trackers detectados hoy</p>
            <div className="journal-editor-trackers-list">
              {matchedTrackers.map((id) => (
                <span key={id} className="tracker-badge-wrap">
                  <TrackerBadge trackerId={id} trackers={trackers} />
                  <button
                    type="button"
                    className="tracker-badge-remove"
                    title="Quitar este hábito hoy (no contarlo)"
                    onClick={() => toggleTrackerIgnored(id)}
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          </>
        )}
        {ignoredActive.length > 0 && (
          <>
            <p className="journal-editor-trackers-label journal-editor-trackers-label--ignored">Quitados hoy</p>
            <div className="journal-editor-trackers-list">
              {ignoredActive.map((id) => (
                <span key={id} className="tracker-badge-wrap tracker-badge-wrap--ignored">
                  <TrackerBadge trackerId={id} trackers={trackers} />
                  <button
                    type="button"
                    className="tracker-badge-restore"
                    title="Volver a contar"
                    onClick={() => toggleTrackerIgnored(id)}
                  >
                    +
                  </button>
                </span>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
