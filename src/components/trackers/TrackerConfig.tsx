import type { Tracker } from '../../types/tracker'

interface TrackerConfigProps {
  tracker: Tracker
  onUpdate: (updates: Partial<Tracker>) => void
  onDelete: () => void
}

export default function TrackerConfigItem({
  tracker,
  onUpdate,
  onDelete,
}: TrackerConfigProps) {
  if (tracker.special === 'diary') {
    return (
      <div className="tracker-config-item disabled">
        <div className="tracker-config-header">
          <span className="tracker-config-icon">{tracker.icon}</span>
          <span className="tracker-config-name">{tracker.name}</span>
          <span className="tracker-config-badge">Fijo</span>
        </div>
        <p className="tracker-config-desc">
          Se marca automáticamente cuando existe una entrada.
          No puede eliminarse.
        </p>
      </div>
    )
  }

  return (
    <div className="tracker-config-item">
      <div className="tracker-config-header">
        <span className="tracker-config-icon">{tracker.icon}</span>
        <span className="tracker-config-name">{tracker.name}</span>
        <label className="switch">
          <input
            type="checkbox"
            checked={tracker.enabled}
            onChange={(e) => onUpdate({ enabled: e.target.checked })}
          />
          <span className="switch-slider" />
        </label>
      </div>

      <input
        className="tracker-config-icon-input"
        value={tracker.icon}
        onChange={(e) => onUpdate({ icon: e.target.value })}
        placeholder="Ícono"
        maxLength={2}
      />

      <input
        className="tracker-config-name-input"
        value={tracker.name}
        onChange={(e) => onUpdate({ name: e.target.value })}
        placeholder="Nombre del tracker"
      />

      <div className="tracker-config-words">
        <label className="tracker-config-label">Palabras clave:</label>
        <textarea
          className="tracker-config-textarea"
          value={tracker.words.join('\n')}
          onChange={(e) =>
            onUpdate({
              words: e.target.value
                .split('\n')
                .map((w) => w.trim().toLowerCase())
                .filter(Boolean),
            })
          }
          placeholder="Una palabra por línea"
          rows={4}
        />
      </div>

      <button className="btn btn-danger btn-sm" onClick={onDelete}>
        Eliminar tracker
      </button>
    </div>
  )
}
