import { useMemo, useState } from 'react'
import type { MonthData } from '../../types/journal'
import { searchMonths } from '../../utils/search'

interface SearchPageProps {
  getAllEntries: () => Promise<Record<string, MonthData>>
  onOpenDay: (date: string) => void
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr + 'T12:00:00')
  return d.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
}

export default function SearchPage({ getAllEntries, onOpenDay }: SearchPageProps) {
  const [query, setQuery] = useState('')
  const [data, setData] = useState<Record<string, MonthData> | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const hits = useMemo(() => (data ? searchMonths(data, query) : []), [data, query])

  const handleChange = (value: string) => {
    setQuery(value)
    if (!value.trim() || data || loading) return
    setLoading(true)
    setError('')
    getAllEntries()
      .then(setData)
      .catch((err) => {
        console.error('Search load error:', err)
        setError('No se pudo cargar el diario. Probá de nuevo.')
      })
      .finally(() => setLoading(false))
  }

  return (
    <div className="search-page">
      <h2 className="search-page-title">Buscar en el diario</h2>
      <input
        type="search"
        className="search-page-input"
        placeholder="Escribí una palabra o frase"
        value={query}
        autoFocus
        onChange={(e) => handleChange(e.target.value)}
      />

      {loading && <p className="search-page-status">Cargando el diario...</p>}
      {error && <p className="search-page-status search-page-status--error">{error}</p>}

      {!loading && !error && query.trim() && data && (
        <p className="search-page-status">
          {hits.length === 0
            ? 'Sin resultados'
            : `${hits.length} ${hits.length === 1 ? 'día' : 'días'} con coincidencias`}
        </p>
      )}

      {hits.length > 0 && (
        <ul className="search-results">
          {hits.map((hit) => (
            <li key={hit.date}>
              <button type="button" className="search-result" onClick={() => onOpenDay(hit.date)}>
                <span className="search-result-date">{formatDate(hit.date)}</span>
                <span className="search-result-snippet">{hit.snippet}</span>
                <span className="search-result-count">
                  {hit.matches} {hit.matches === 1 ? 'coincidencia' : 'coincidencias'}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
