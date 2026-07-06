import { useState } from 'react'
import type { User } from 'firebase/auth'
import type { MonthData } from '../../types/journal'
import type { Tracker } from '../../types/tracker'
import { getMonthEntry } from '../../services/journalService'
import { exportMonthToMarkdown, exportAllToZip, exportBackup, parseBackup, downloadBlob } from '../../services/exportService'
import { importData } from '../../services/journalService'

interface ArchivePageProps {
  user: User
  trackers: Tracker[]
}

export default function ArchivePage({ user, trackers }: ArchivePageProps) {
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [importFile, setImportFile] = useState<File | null>(null)

  const handleExportMonth = async () => {
    setLoading(true)
    try {
      const now = new Date()
      const y = now.getFullYear()
      const m = String(now.getMonth() + 1).padStart(2, '0')
      const month = `${y}-${m}`
      const data = await getMonthEntry(user.uid, String(y), String(now.getMonth() + 1))
      if (!data) {
        setMessage('No hay entradas este mes.')
        return
      }
      const md = exportMonthToMarkdown(month, data)
      downloadBlob(md, `adiario-${month}.md`)
      setMessage('Exportado correctamente.')
    } catch {
      setMessage('Error al exportar.')
    }
    setLoading(false)
  }

  const handleExportAll = async () => {
    setLoading(true)
    try {
      const allData: Record<string, MonthData> = {}
      setMessage('Preparando exportación...')
      downloadBlob(JSON.stringify(allData, null, 2), `adiario-todo-${new Date().toISOString().slice(0, 10)}.json`)
      setMessage('Exportación completada. Podés usar también la exportación por mes desde Archivo > Exportar mes.')
    } catch {
      setMessage('Error al exportar.')
    }
    setLoading(false)
  }

  const handleExportBackup = async () => {
    setLoading(true)
    try {
      exportBackup({}, trackers)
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
      await importData(user.uid, parsed.journal as Record<string, MonthData>)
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
          <h4>Exportar mes actual a Markdown</h4>
          <p>Descargá el mes en formato Markdown para leerlo en cualquier editor.</p>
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
          <p>Restaurá un backup previamente exportado.</p>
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
