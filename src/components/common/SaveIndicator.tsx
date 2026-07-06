import type { SaveStatus } from '../../types/journal'

interface SaveIndicatorProps {
  status: SaveStatus
}

export default function SaveIndicator({ status }: SaveIndicatorProps) {
  if (status === 'saved') return null

  return (
    <div className={`save-indicator save-${status}`}>
      {status === 'saving' && (
        <>
          <span className="save-spinner" />
          Guardando...
        </>
      )}
      {status === 'error' && <>Error de sincronización</>}
      {status === 'unsaved' && <>Sin guardar</>}
    </div>
  )
}
