import { useEffect, useState } from 'react'
import type { SaveStatus } from '../../types/journal'

interface DaySaveInfo {
  serverAt?: number
  localAt?: number
}

interface SaveIndicatorProps {
  status: SaveStatus
  daySave?: DaySaveInfo
}

function formatWhen(ts: number): string {
  const d = new Date(ts)
  const sameDay = d.toDateString() === new Date().toDateString()
  return sameDay
    ? d.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })
    : d.toLocaleString('es-AR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
}

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const on = () => setOnline(true)
    const off = () => setOnline(false)
    window.addEventListener('online', on)
    window.addEventListener('offline', off)
    return () => {
      window.removeEventListener('online', on)
      window.removeEventListener('offline', off)
    }
  }, [])
  return online
}

export default function SaveIndicator({ status, daySave }: SaveIndicatorProps) {
  const online = useOnline()
  const serverAt = daySave?.serverAt
  const localAt = daySave?.localAt
  const latest = Math.max(serverAt || 0, localAt || 0)

  if (status === 'saving') {
    return (
      <div className="save-indicator save-saving">
        <span className="save-spinner" />
        Guardando…
      </div>
    )
  }

  if (status === 'unsaved') {
    return <div className="save-indicator save-unsaved">Escribiendo…</div>
  }

  if (status === 'error') {
    return (
      <div className="save-indicator save-error" title="El texto está a salvo en este teléfono; se vuelve a intentar subirlo">
        ⚠ No se pudo subir · reintentando
      </div>
    )
  }

  if (!latest) return null

  // "Solo en el teléfono" cuando el último guardado local no llegó al servidor.
  const onlyLocal = (localAt || 0) > (serverAt || 0)

  if (onlyLocal) {
    return (
      <div className="save-indicator save-local" title="Guardado en este teléfono. Se sube solo cuando vuelva la conexión.">
        ⚠ {online ? 'Solo en el teléfono' : 'Sin conexión · en el teléfono'} · {formatWhen(localAt || latest)}
      </div>
    )
  }

  return (
    <div className="save-indicator save-saved" title="Guardado en la nube">
      ✓ En la nube · {formatWhen(latest)}
    </div>
  )
}
