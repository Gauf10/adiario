import { useState, useEffect, useRef } from 'react'
import type { User } from 'firebase/auth'
import type { MonthData } from '../../types/journal'
import type { Tracker } from '../../types/tracker'
import { getMonthEntry, getAllMonths, importData } from '../../services/journalService'
import { exportMonthToMarkdown, exportAllToZip, exportBackup, parseBackup, downloadBlob } from '../../services/exportService'
import { getBackupSettings, restoreBackupSettings } from '../../services/trackerService'
import { getAllKms, restoreMissingKms } from '../../services/metricsService'
import { normalizeMonths } from '../../utils/monthData'
import { today } from '../../utils/date'
import { userKey } from '../../lib/auth'

interface ArchivePageProps {
  user: User
  trackers: Tracker[]
  exportAll: () => Promise<Record<string, MonthData>>
  onImported: () => void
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

export default function ArchivePage({ user, trackers, exportAll, onImported }: ArchivePageProps) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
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
    } finally {
      setLoading(false)
    }
  }

  const handleExportAll = async () => {
    setLoading(true)
    try {
      setMessage('Preparando exportación...')
      const allData = normalizeMonths(await exportAll())
      const blob = await exportAllToZip(allData)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `adiario-completo-${today()}.zip`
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
      const key = userKey(user)
      const [journal, settings, kms] = await Promise.all([exportAll(), getBackupSettings(key), getAllKms(key)])
      exportBackup({ journal, settings, kms })
      setMessage('Backup exportado.')
    } catch {
      setMessage('Error al exportar backup.')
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
      const key = userKey(user)
      if (!window.confirm('Se van a sumar los días que falten y los que sean más nuevos en el backup. El resto no se toca. ¿Seguir?')) return
      const { added, kept } = await importData(key, parsed.journal)
      await restoreMissingKms(key, parsed.kms)
      if (
        Object.keys(parsed.settings).length > 0 &&
        window.confirm('¿Reemplazar también tu configuración actual (hábitos, preguntas y listas) por la del backup?')
      ) {
        await restoreBackupSettings(key, parsed.settings)
      }
      window.alert(`Listo: ${added} días restaurados y ${kept} que quedaron como estaban.`)
      onImported()
    } catch {
      setMessage('Error al importar.')
    } finally {
      setLoading(false)
    }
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
          <p>Descargá un ZIP con un archivo de texto por mes, para leerlo donde quieras. Las fotos van como enlaces.</p>
          <button className="btn btn-primary" onClick={handleExportAll} disabled={loading}>
            Exportar todo
          </button>
        </div>

        <div className="archive-card">
          <h4>Backup completo</h4>
          <p>Todas las entradas, comidas, hábitos, preguntas, listas de palabras y km de bici (.json). Las fotos van como enlaces.</p>
          <button className="btn btn-primary" onClick={handleExportBackup} disabled={loading}>
            Descargar backup
          </button>
        </div>

        <div className="archive-card">
          <h4>Importar respaldo</h4>
          <p>Sumá los días de un backup (.json). Lo que tengas más nuevo no se pisa.</p>
          <input
            type="file"
            accept=".json"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) handleImport(file)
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
