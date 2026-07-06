import type { Tracker } from '../../types/tracker'
import TrackerConfigItem from '../trackers/TrackerConfig'

interface TrackersSettingsProps {
  trackers: Tracker[]
  onUpdate: (trackers: Tracker[]) => void
}

export default function TrackersSettings({
  trackers,
  onUpdate,
}: TrackersSettingsProps) {
  const handleUpdate = (id: string, updates: Partial<Tracker>) => {
    onUpdate(
      trackers.map((t) => (t.id === id ? { ...t, ...updates } : t))
    )
  }

  const handleDelete = (id: string) => {
    onUpdate(trackers.filter((t) => t.id !== id))
  }

  const handleAdd = () => {
    const newTracker: Tracker = {
      id: `custom_${Date.now()}`,
      name: '',
      icon: '📌',
      words: [],
      enabled: true,
    }
    onUpdate([...trackers, newTracker])
  }

  return (
    <div className="trackers-settings">
      <div className="trackers-settings-header">
        <h3>Trackers</h3>
        <button className="btn btn-primary btn-sm" onClick={handleAdd}>
          + Nuevo tracker
        </button>
      </div>

      <p className="trackers-settings-desc">
        Los trackers detectan automáticamente palabras clave en tus entradas.
        Podés activar, desactivar, editar o eliminar cada uno.
      </p>

      <div className="trackers-list">
        {trackers.map((tracker) => (
          <TrackerConfigItem
            key={tracker.id}
            tracker={tracker}
            onUpdate={(updates) => handleUpdate(tracker.id, updates)}
            onDelete={() => handleDelete(tracker.id)}
          />
        ))}
      </div>
    </div>
  )
}
