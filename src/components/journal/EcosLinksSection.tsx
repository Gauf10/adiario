import { useState } from 'react'
import type { EcosLink } from '../../types/journal'
import { ECOS_LINK_TYPES } from '../../types/journal'

interface EcosLinksSectionProps {
  links: EcosLink[]
  onChange: (links: EcosLink[]) => void
}

export default function EcosLinksSection({ links, onChange }: EcosLinksSectionProps) {
  const [showForm, setShowForm] = useState(false)
  const [linkType, setLinkType] = useState<EcosLink['type']>('book')
  const [linkTitle, setLinkTitle] = useState('')

  const handleAdd = () => {
    if (!linkTitle.trim()) return
    const newLink: EcosLink = {
      type: linkType,
      id: `${linkType}_${Date.now()}`,
      title: linkTitle.trim(),
    }
    onChange([...links, newLink])
    setLinkTitle('')
    setShowForm(false)
  }

  const handleRemove = (index: number) => {
    onChange(links.filter((_, i) => i !== index))
  }

  const typeIcon = (t: EcosLink['type']) => {
    const found = ECOS_LINK_TYPES.find((e) => e.value === t)
    return found ? found.icon : '🔗'
  }

  return (
    <div className="ecos-links-section">
      <div className="ecos-links-header">
        <span className="ecos-links-label">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
            <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
          </svg>
          Vínculos con Ecos
        </span>
        <button className="btn btn-ghost btn-sm" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancelar' : '+ Agregar'}
        </button>
      </div>

      {showForm && (
        <div className="ecos-links-form">
          <div className="ecos-links-type-select">
            {ECOS_LINK_TYPES.map((t) => (
              <button
                key={t.value}
                className={`btn btn-sm ${linkType === t.value ? 'btn-primary' : 'btn-ghost'}`}
                onClick={() => setLinkType(t.value)}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </div>
          <div className="ecos-links-input-row">
            <input
              type="text"
              placeholder="Título del elemento en Ecos"
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleAdd()}
              autoFocus
            />
            <button className="btn btn-primary btn-sm" onClick={handleAdd}>
              Vincular
            </button>
          </div>
        </div>
      )}

      {links.length > 0 && (
        <div className="ecos-links-list">
          {links.map((link, i) => (
            <div key={link.id} className="ecos-links-item">
              <span className="ecos-links-item-icon">{typeIcon(link.type)}</span>
              <span className="ecos-links-item-title">{link.title}</span>
              <span className="ecos-links-item-type">{link.type}</span>
              <button
                className="btn btn-icon btn-sm"
                onClick={() => handleRemove(i)}
                title="Eliminar vínculo"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
