import { useState } from 'react'

interface Meals {
  breakfast?: string
  lunch?: string
  dinner?: string
  merienda?: string
}

interface MealsSectionProps {
  meals: Meals
  onChange: (meals: Meals) => void
}

const defaultMeals: Meals = { breakfast: '', lunch: '', dinner: '', merienda: '' }

export default function MealsSection({ meals, onChange }: MealsSectionProps) {
  const [open, setOpen] = useState(false)
  const current = meals?.breakfast !== undefined ? meals : defaultMeals
  const hasAny = current.breakfast || current.lunch || current.dinner || current.merienda

  const update = (key: keyof Meals, value: string) => {
    onChange({ ...current, [key]: value })
  }

  return (
    <div className="meals-section">
      <button className="meals-toggle" onClick={() => setOpen(!open)}>
        <span>🍽️ Comidas</span>
        <span className="meals-toggle-icon">{open ? '▼' : '▶'}</span>
        {!open && hasAny && <span className="meals-dot" />}
      </button>
      {open && (
        <div className="meals-fields">
          <div className="meals-field">
            <label className="meals-label">Desayuno</label>
            <textarea
              className="meals-input"
              value={current.breakfast || ''}
              onChange={(e) => update('breakfast', e.target.value)}
              placeholder="¿Qué desayunaste?"
              rows={2}
            />
          </div>
          <div className="meals-field">
            <label className="meals-label">Almuerzo</label>
            <textarea
              className="meals-input"
              value={current.lunch || ''}
              onChange={(e) => update('lunch', e.target.value)}
              placeholder="¿Qué almorzaste?"
              rows={2}
            />
          </div>
          <div className="meals-field">
            <label className="meals-label">Merienda</label>
            <textarea
              className="meals-input"
              value={current.merienda || ''}
              onChange={(e) => update('merienda', e.target.value)}
              placeholder="¿Qué merendaste?"
              rows={2}
            />
          </div>
          <div className="meals-field">
            <label className="meals-label">Cena</label>
            <textarea
              className="meals-input"
              value={current.dinner || ''}
              onChange={(e) => update('dinner', e.target.value)}
              placeholder="¿Qué cenaste?"
              rows={2}
            />
          </div>
        </div>
      )}
    </div>
  )
}
