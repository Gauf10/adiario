import { useState, useEffect, useRef } from 'react'
import type { User } from 'firebase/auth'
import type { MonthData, JournalEntry } from '../../types/journal'
import type { Tracker } from '../../types/tracker'
import { getMonthEntry, getAllMonths, importData, saveDayEntry } from '../../services/journalService'
import { exportMonthToMarkdown, exportAllToZip, exportBackup, parseBackup, parseMarkdownMonth, parseLegacyMarkdownMonth, downloadBlob } from '../../services/exportService'
import { userKey } from '../../lib/auth'

interface ArchivePageProps {
  user: User
  trackers: Tracker[]
  exportAll: () => Promise<Record<string, MonthData>>
}

function recentMonths(count: number): string[] {
  const out: string[] = []
  const now = new Date()
  for (let i = 0; i < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    out.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`)
  }
  return out
}

function monthLabel(m: string): string {
  const [y, mo] = m.split('-')
  return new Date(Number(y), Number(mo) - 1, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })
}

function MonthPicker({ months, value, onChange }: { months: string[]; value: string; onChange: (m: string) => void }) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  return (
    <div className="month-picker" ref={rootRef}>
      <button
        type="button"
        className="month-picker-btn"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{monthLabel(value)}</span>
        <span className="month-picker-arrow">▾</span>
      </button>
      {open && (
        <div className="month-picker-menu" role="listbox">
          {months.map((m) => (
            <button
              key={m}
              type="button"
              role="option"
              aria-selected={m === value}
              className={`month-picker-option${m === value ? ' month-picker-option--active' : ''}`}
              onClick={() => {
                onChange(m)
                setOpen(false)
              }}
            >
              {monthLabel(m)}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function ArchivePage({ user, trackers, exportAll }: ArchivePageProps) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [importFile, setImportFile] = useState<File | null>(null)
  const [availableMonths, setAvailableMonths] = useState<string[]>([])
  const [exportMonth, setExportMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })

  useEffect(() => {
    const now = new Date()
    const current = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    setExportMonth(current)
    getAllMonths(userKey(user))
      .then((months) => {
        const base = months.length > 0 ? months : recentMonths(12)
        const all = [...new Set([...base, current])].sort((a, b) => b.localeCompare(a))
        setAvailableMonths(all)
      })
      .catch(() => setAvailableMonths(recentMonths(12)))
  }, [user])

  const handleExportMonth = async () => {
    setLoading(true)
    try {
      const [y, m] = exportMonth.split('-')
      const data = await getMonthEntry(userKey(user), y, m)
      if (!data || Object.keys(data).length === 0) {
        setMessage('No hay entradas en ese mes.')
        return
      }
      const md = exportMonthToMarkdown(exportMonth, data, trackers)
      downloadBlob(md, `adiario-${exportMonth}.md`)
      setMessage('Exportado correctamente.')
    } catch {
      setMessage('Error al exportar.')
    }
    setLoading(false)
  }

  const handleExportAll = async () => {
    setLoading(true)
    try {
      setMessage('Preparando exportación...')
      const allData = await exportAll()
      const blob = await exportAllToZip(allData)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `adiario-completo-${new Date().toISOString().slice(0, 10)}.zip`
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      URL.revokeObjectURL(url)
      setMessage('Exportación completada.')
    } catch {
      setMessage('Error al exportar.')
    }
    setLoading(false)
  }

  const handleExportBackup = async () => {
    setLoading(true)
    try {
      const allData = await exportAll()
      exportBackup(allData, trackers)
      setMessage('Backup exportado.')
    } catch {
      setMessage('Error al exportar backup.')
    }
    setLoading(false)
  }

  const handleImportMarkdown = async (file: File) => {
    setLoading(true)
    try {
      const text = await file.text()
      let parsed = parseMarkdownMonth(text)
      if (!parsed || parsed.entries.length === 0) {
        parsed = parseLegacyMarkdownMonth(text)
      }
      if (!parsed || parsed.entries.length === 0) {
        setMessage('Archivo Markdown no válido. Debe ser un archivo exportado de A diario.')
        return
      }
      const byMonth: Record<string, JournalEntry[]> = {}
      for (const entry of parsed.entries) {
        const monthKey = entry.date.slice(0, 7)
        if (!byMonth[monthKey]) byMonth[monthKey] = []
        byMonth[monthKey].push(entry)
      }
      let totalImported = 0
      for (const [monthKey, entries] of Object.entries(byMonth)) {
        const [y, m] = monthKey.split('-')
        const monthNum = String(Number(m))
        const existing = await getMonthEntry(userKey(user), y, m) || {}
        for (const entry of entries) {
          if (!existing[monthNum]) existing[monthNum] = {}
          existing[monthNum][entry.date] = entry
        }
        await importData(userKey(user), { [monthKey]: existing })
        totalImported += entries.length
      }
      const monthCount = Object.keys(byMonth).length
      setMessage(`${totalImported} entradas importadas en ${monthCount} mes${monthCount > 1 ? 'es' : ''}.`)
    } catch (err) {
      console.error('Import error:', err)
      setMessage('Error al importar.')
    }
    setLoading(false)
  }

  const handleImport = async (file: File) => {
    setLoading(true)
    try {
      const text = await file.text()
      const parsed = parseBackup(text)
      if (!parsed) {
        setMessage('Archivo no válido. Debe ser un backup de A diario.')
        return
      }
      await importData(userKey(user), parsed.journal as Record<string, MonthData>)
      setMessage('Datos importados correctamente.')
    } catch {
      setMessage('Error al importar.')
    }
    setLoading(false)
  }

  return (
    <div className="archive-page">
      <h3>Archivo</h3>
      <p className="archive-desc">
        Exportá tu información para tener siempre una copia de seguridad.
        Tus datos son tuyos, nunca dependés de una plataforma.
      </p>

      <div className="archive-actions">
        <div className="archive-card">
          <h4>Exportar mes a Markdown</h4>
          <p>Elegí el mes y descargalo en formato Markdown para leerlo en cualquier editor.</p>
          <div className="archive-month-select">
            <MonthPicker months={availableMonths} value={exportMonth} onChange={setExportMonth} />
          </div>
          <button className="btn btn-primary" onClick={handleExportMonth} disabled={loading}>
            Exportar mes
          </button>
        </div>

        <div className="archive-card">
          <h4>Exportar todo</h4>
          <p>Descargá todos tus datos en un archivo JSON.</p>
          <button className="btn btn-primary" onClick={handleExportAll} disabled={loading}>
            Exportar todo
          </button>
        </div>

        <div className="archive-card">
          <h4>Backup completo</h4>
          <p>Descargá un backup completo con todas las entradas y configuración.</p>
          <button className="btn btn-primary" onClick={handleExportBackup} disabled={loading}>
            Descargar backup
          </button>
        </div>

        <div className="archive-card">
          <h4>Importar respaldo</h4>
          <p>Restaurá un backup previamente exportado (.json).</p>
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleImport(file)
            }}
            className="file-input"
          />
        </div>

        <div className="archive-card">
          <h4>Importar Markdown</h4>
          <p>Importá entradas desde un archivo Markdown exportado de A diario (.md).</p>
          <input
            type="file"
            accept=".md,.markdown"
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) handleImportMarkdown(file)
            }}
            className="file-input"
          />
        </div>
      </div>

      {message && (
        <div className="archive-message">
          {message}
          <button className="btn btn-ghost btn-sm" onClick={() => setMessage(null)}>
            Cerrar
          </button>
        </div>
      )}
    </div>
  )
}
