import type { Tracker, ReflectionPrompt } from '../../types/tracker'
import TrackersSettings from './TrackersSettings'

interface SettingsPageProps {
  trackers: Tracker[]
  ecosEnabled: boolean
  reflectionPrompts: ReflectionPrompt[]
  drinkKeywords: string[]
  extraStopWords: string[]
  onTrackersUpdate: (trackers: Tracker[]) => void
  onEcosToggle: (enabled: boolean) => void
  onReflectionPromptsUpdate: (prompts: ReflectionPrompt[]) => void
  onDrinkKeywordsUpdate: (keywords: string[]) => void
  onExtraStopWordsUpdate: (words: string[]) => void
}

export default function SettingsPage({
  trackers,
  ecosEnabled,
  reflectionPrompts,
  drinkKeywords,
  extraStopWords,
  onTrackersUpdate,
  onEcosToggle,
  onReflectionPromptsUpdate,
  onDrinkKeywordsUpdate,
  onExtraStopWordsUpdate,
}: SettingsPageProps) {
  const handlePromptLabelChange = (id: string, label: string) => {
    onReflectionPromptsUpdate(
      reflectionPrompts.map((p) => (p.id === id ? { ...p, label } : p))
    )
  }

  const handlePromptKeywordsChange = (id: string, value: string) => {
    const keywords = value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean)
    onReflectionPromptsUpdate(
      reflectionPrompts.map((p) => (p.id === id ? { ...p, keywords } : p))
    )
  }

  const addPrompt = () => {
    const id = `custom_${Date.now()}`
    const label = 'Nueva pregunta'
    onReflectionPromptsUpdate([...reflectionPrompts, { id, label, keywords: [] }])
  }

  const removePrompt = (id: string) => {
    if (reflectionPrompts.length <= 1) return
    onReflectionPromptsUpdate(reflectionPrompts.filter((p) => p.id !== id))
  }

  return (
    <div className="settings-page">
      <div className="settings-section">
        <h3>Integración con Ecos</h3>
        <p className="settings-desc">
          Vincula entradas del diario con elementos de Ecos (libros, personas, proyectos, charlas, podcast).
        </p>
        <label className="settings-toggle">
          <span>Vínculos con Ecos</span>
          <label className="switch">
            <input
              type="checkbox"
              checked={ecosEnabled}
              onChange={(e) => onEcosToggle(e.target.checked)}
            />
            <span className="switch-slider" />
          </label>
        </label>
      </div>

      <div className="settings-section">
        <h3>Preguntas de reflexión</h3>
        <p className="settings-desc">
          Se muestran al final del texto. Podés agregar, modificar o eliminar preguntas.
        </p>
        <div className="reflection-prompts-settings">
          {reflectionPrompts.map((p) => (
            <div key={p.id} className="reflection-prompt-setting">
              <input
                className="reflection-prompt-input"
                value={p.label}
                placeholder="Etiqueta"
                onChange={(e) => handlePromptLabelChange(p.id, e.target.value)}
              />
              <input
                className="reflection-prompt-input reflection-prompt-input--keywords"
                value={(p.keywords || []).join(', ')}
                placeholder="Palabras similares (separadas por coma)"
                onChange={(e) => handlePromptKeywordsChange(p.id, e.target.value)}
              />
              {p.onlySunday && (
                <span className="reflection-prompt-badge">Domingos</span>
              )}
              <button className="btn btn-icon" onClick={() => removePrompt(p.id)} title="Eliminar">
                ✕
              </button>
            </div>
          ))}
        </div>
        <button className="btn btn-ghost btn-sm" onClick={addPrompt} style={{ marginTop: 8 }}>
          + Agregar pregunta
        </button>
      </div>

      <div className="settings-section">
        <h3>Ranking de comidas</h3>
        <p className="settings-desc">
          En Hábitos se muestran las comidas más ingresadas. Acá definís qué cuenta como bebida
          (separada del resto de comidas).
        </p>
        <input
          className="reflection-prompt-input"
          value={drinkKeywords.join(', ')}
          placeholder="Bebidas (separadas por coma)"
          onChange={(e) =>
            onDrinkKeywordsUpdate(e.target.value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean))
          }
        />
      </div>

      <div className="settings-section">
        <h3>Palabras excluidas del ranking</h3>
        <p className="settings-desc">
          En Hábitos se muestra un ranking de las palabras más usadas. Acá podés agregar
          palabras que no querés que se contabilicen (además de las que ya se excluyen por defecto).
        </p>
        <input
          className="reflection-prompt-input"
          value={extraStopWords.join(', ')}
          placeholder="Palabras a excluir (separadas por coma)"
          onChange={(e) =>
            onExtraStopWordsUpdate(e.target.value.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean))
          }
        />
      </div>

      <TrackersSettings
        trackers={trackers}
        onUpdate={onTrackersUpdate}
      />
    </div>
  )
}
