import type { SaveStatus } from '../../types/journal'

interface DaySaveInfo {
  serverAt?: number
  localAt?: number
}

interface SaveIndicatorProps {
  status: SaveStatus
  daySave?: DaySaveInfo
}

function formatDateTime(ts: number): string {
  return new Date(ts).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export default function SaveIndicator({ status, daySave }: SaveIndicatorProps) {
  const serverAt = daySave?.serverAt
  const localAt = daySave?.localAt
  const latest = Math.max(serverAt || 0, localAt || 0)

  if (status === 'saving') {
    return (
      <div className="save-indicator save-saving">
        <span className="save-spinner" />
        Guardando...
      </div>
    )
  }

  if (status === 'unsaved') {
    return <div className="save-indicator save-unsaved">Sin guardar</div>
  }

  if (status === 'error') {
    return <div className="save-indicator save-error">Error de sincronización</div>
  }

  if (!latest) {
    return <div className="save-indicator save-unsaved">Sin guardar</div>
  }

  // Si el guardado llegó al server, serverAt === localAt (mismo instante).
  // "Solo local" solo cuando localAt es MÁS nuevo que serverAt (write no ack).
  const onlyLocal = (localAt || 0) > (serverAt || 0)

  if (onlyLocal) {
    return (
      <div className="save-indicator save-local" title="Cambios guardados solo en este dispositivo, aún no se subieron">
        Solo local · {formatDateTime(latest)}
      </div>
    )
  }

  return (
    <div className="save-indicator save-saved" title="Guardado en la nube">
      ✓ Guardado · {formatDateTime(latest)}
    </div>
  )
}
