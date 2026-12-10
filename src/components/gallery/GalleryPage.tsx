import { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { useAuth } from '../../hooks/useAuth'
import { getAllPhotos, monthLabel, type PhotoItem } from '../../services/galleryService'
import { userKey } from '../../lib/auth'

interface GalleryPageProps {
  onDeletePhoto: (date: string, url: string) => Promise<boolean>
  onReplacePhoto: (date: string, url: string, file: File) => Promise<boolean>
}

function GalleryImg({
  url,
  index,
  date,
  onDeletePhoto,
  onReplacePhoto,
  onChanged,
}: {
  url: string
  index: number
  date: string
  onDeletePhoto: (date: string, url: string) => Promise<boolean>
  onReplacePhoto: (date: string, url: string, file: File) => Promise<boolean>
  onChanged: () => void
}) {
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const handleError = useCallback(() => setFailed(true), [])

  const handleDelete = useCallback(async () => {
    if (!window.confirm(`¿Eliminar esta foto del día ${date}?`)) return
    setBusy(true)
    try {
      const ok = await onDeletePhoto(date, url)
      if (ok) onChanged()
    } finally {
      setBusy(false)
    }
  }, [date, url, onDeletePhoto, onChanged])

  const handleReplace = useCallback(
    async (file: File) => {
      setBusy(true)
      try {
        const ok = await onReplacePhoto(date, url, file)
        if (ok) onChanged()
      } finally {
        setBusy(false)
      }
    },
    [date, url, onReplacePhoto, onChanged]
  )

  return (
    <div className={`gallery-item${failed ? ' gallery-item--broken' : ''}`}>
      <a href={url} target="_blank" rel="noopener noreferrer" className="gallery-img-link" title="Abrir original">
        {!failed && (
          <img src={url} alt={`Foto ${index + 1}`} loading="lazy" onError={handleError} />
        )}
        {failed && <span className="gallery-broken-icon">✕</span>}
      </a>
      <div className="gallery-item-overlay">
        <span className="gallery-item-date">{date}</span>
        <div className="gallery-item-actions">
          <button
            className="btn btn-icon btn-xs"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            title="Reemplazar foto"
          >
            🔄
          </button>
          <button
            className="btn btn-icon btn-xs"
            onClick={handleDelete}
            disabled={busy}
            title="Eliminar foto"
          >
            🗑️
          </button>
        </div>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="file-input-hidden"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) handleReplace(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}

export default function GalleryPage({ onDeletePhoto, onReplacePhoto }: GalleryPageProps) {
  const { user } = useAuth()
  const [photos, setPhotos] = useState<PhotoItem[]>([])
  const [loading, setLoading] = useState(true)

  const loadPhotos = useCallback(async () => {
    if (!user) return
    setLoading(true)
    try {
      const items = await getAllPhotos(userKey(user))
      setPhotos(items)
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    loadPhotos()
  }, [loadPhotos])

  const grouped = useMemo(() => {
    const map = new Map<string, PhotoItem[]>()
    for (const p of photos) {
      const key = p.date.slice(0, 7)
      if (!map.has(key)) map.set(key, [])
      map.get(key)!.push(p)
    }
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
  }, [photos])

  if (loading) return <div className="page-loading">Cargando fotos...</div>

  return (
    <div className="gallery-page">
      <h2 className="gallery-title">📷 Fotos</h2>
      {photos.length === 0 ? (
        <p className="gallery-empty">Aún no hay fotos</p>
      ) : (
        <div className="gallery-groups">
          {grouped.map(([key, items]) => (
            <div key={key} className="gallery-group">
              <p className="gallery-group-title">{monthLabel(key + '-01')}</p>
              <div className="gallery-grid">
                {items.map((p, i) => (
                  <GalleryImg
                    key={`${p.url}-${i}`}
                    url={p.url}
                    index={i}
                    date={p.date}
                    onDeletePhoto={onDeletePhoto}
                    onReplacePhoto={onReplacePhoto}
                    onChanged={loadPhotos}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
