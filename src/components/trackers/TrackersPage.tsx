import { useState, useEffect, useMemo } from 'react'
import type { Tracker } from '../../types/tracker'
import type { MonthData } from '../../types/journal'
import { useAuth } from '../../hooks/useAuth'
import { matchTrackers } from '../../services/trackerService'
import { getMonthlyKms, setMonthlyKms } from '../../services/metricsService'
import { getYearData } from '../../services/journalService'
import { getDaysInMonth } from '../../utils/date'
import { wordFrequency } from '../../utils/wordFrequency'
import { userKey } from '../../lib/auth'

interface TrackersPageProps {
  trackers: Tracker[]
  monthData: MonthData | null
  year: number
  month: number
  selectedDate: string
  drinkKeywords: string[]
  extraStopWords: string[]
  onMonthChange: (year: number, month: number) => void
}

interface FoodRank {
  name: string
  count: number
}

const MONTH_ABBREV = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

function classifyFood(raw: string, drinkKeywords: string[]): { name: string; isDrink: boolean } | null {
  const clean = raw.trim().replace(/^[-•*]\s*/, '')
  if (!clean || clean.length < 2) return null
  const lower = clean.toLowerCase()
  const isDrink = drinkKeywords.some((k) => k && lower.includes(k))
  return { name: clean.charAt(0).toUpperCase() + clean.slice(1), isDrink }
}

function splitItems(raw: string): string[] {
  return raw
    .split(/[\n,;]| y /)
    .map((s) => s.trim())
    .filter(Boolean)
}

function buildRanking(
  monthData: MonthData | null,
  monthKey: string,
  drinkKeywords: string[]
): { foods: FoodRank[]; drinks: FoodRank[] } {
  const counts = new Map<string, number>()
  const drinkCounts = new Map<string, number>()
  const dayEntries = monthData?.[monthKey]
  if (dayEntries) {
    for (const entry of Object.values(dayEntries)) {
      const meals = entry.meals
      if (!meals) continue
      const all = [meals.breakfast, meals.lunch, meals.dinner, meals.merienda].filter(Boolean)
      for (const raw of all) {
        for (const item of splitItems(raw!)) {
          const classified = classifyFood(item, drinkKeywords)
          if (!classified) continue
          const map = classified.isDrink ? drinkCounts : counts
          map.set(classified.name, (map.get(classified.name) || 0) + 1)
        }
      }
    }
  }
  const top = (m: Map<string, number>): FoodRank[] =>
    [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count }))
  return { foods: top(counts), drinks: top(drinkCounts) }
}

function wordCount(html: string): number {
  let text = html.replace(/<(em|i)(\s[^>]*)?>[\s\S]*?<\/(\1)>/gi, '')
  text = text.replace(/<[^>]+>/g, '').trim()
  if (!text) return 0
  return text.split(/\s+/).filter(Boolean).length
}

function WordCountChart({ data }: { data: { day: number; words: number }[] }) {
  if (data.length === 0) return null
  const maxWords = Math.max(...data.map((d) => d.words), 1)
  const avgWords = data.reduce((s, d) => s + d.words, 0) / data.length
  const W = 500
  const H = 150
  const pad = { t: 8, r: 8, b: 20, l: 30 }
  const xScale = (W - pad.l - pad.r) / Math.max(data.length - 1, 1)
  const yScale = (H - pad.t - pad.b) / maxWords
  const avgY = H - pad.b - avgWords * yScale

  const pts = data.map((d, i) => {
    const x = pad.l + i * xScale
    const y = H - pad.b - d.words * yScale
    return `${x},${y}`
  })

  const area = pts.map((p, i) => {
    const x = pad.l + i * xScale
    return i === 0 ? `L${p}` : p
  })
  const areaPath = `M${pad.l},${H - pad.b} ${area.join(' ')} L${pad.l + (data.length - 1) * xScale},${H - pad.b}Z`

  const yTicks = [0, maxWords]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 180 }} preserveAspectRatio="xMidYMid meet">
      <path d={areaPath} fill="rgba(39,211,204,0.12)" />
      <line x1={pad.l} y1={avgY} x2={W - pad.r} y2={avgY} stroke="var(--text-muted)" strokeWidth="1" strokeDasharray="4 3" opacity="0.7" />
      <rect x={pad.l + 4} y={avgY - 9} width={34} height={14} rx={3} fill="rgba(18,18,18,0.85)" />
      <text x={pad.l + 8} y={avgY + 1} fill="var(--text-muted)" fontSize="9" fontWeight="600">{Math.round(avgWords)}</text>
      <polyline points={pts.join(' ')} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      {data.map((d, i) => (
        <circle key={i} cx={pad.l + i * xScale} cy={H - pad.b - d.words * yScale} r="3" fill="var(--accent)">
          <title>Día {d.day}: {d.words} palabras</title>
        </circle>
      ))}
      {data.filter((_, i) => i % Math.max(1, Math.floor(data.length / 8)) === 0).map((d, i) => {
        const idx = data.indexOf(d)
        return <text key={i} x={pad.l + idx * xScale} y={H - 4} textAnchor="middle" fill="var(--text-muted)" fontSize="9">{d.day}</text>
      })}
      {yTicks.map((v) => (
        <text key={v} x={pad.l - 6} y={H - pad.b - v * yScale + 3} textAnchor="end" fill="var(--text-muted)" fontSize="9">{v}</text>
      ))}
    </svg>
  )
}

function BarChart({ data }: { data: { label: string; value: number }[] }) {
  const max = Math.max(...data.map((d) => d.value), 1)
  const W = 500
  const H = 140
  const pad = { t: 8, r: 8, b: 18, l: 26 }
  const slot = (W - pad.l - pad.r) / data.length
  const bw = slot * 0.6
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width: '100%', maxHeight: 160 }} preserveAspectRatio="xMidYMid meet">
      {data.map((d, i) => {
        const x = pad.l + i * slot
        const bh = (H - pad.t - pad.b) * (d.value / max)
        const y = H - pad.b - bh
        return (
          <g key={i}>
            <rect x={x} y={y} width={bw} height={Math.max(bh, d.value > 0 ? 2 : 1)} fill="var(--accent)" rx="2" opacity="0.85">
              <title>{d.label}: {d.value}</title>
            </rect>
            {d.value > 0 && (
              <text x={x + bw / 2} y={y - 3} textAnchor="middle" fill="var(--text-muted)" fontSize="8">{d.value}</text>
            )}
            <text x={x + bw / 2} y={H - 5} textAnchor="middle" fill="var(--text-muted)" fontSize="8">{d.label}</text>
          </g>
        )
      })}
    </svg>
  )
}

export default function TrackersPage({
  trackers,
  monthData,
  year,
  month,
  drinkKeywords,
  extraStopWords,
  onMonthChange,
}: TrackersPageProps) {
  const { user } = useAuth()
  const key = user ? userKey(user) : ''
  const [monthlyKms, setMonthlyKmsState] = useState<number>(0)
  const [kmsText, setKmsText] = useState('')
  const [kmsLoaded, setKmsLoaded] = useState(false)
  const [kmsError, setKmsError] = useState(false)
  const [kmsVersion, setKmsVersion] = useState(0)
  const monthStr = `${year}-${String(month).padStart(2, '0')}`

  const [annualYear, setAnnualYear] = useState(() => year)
  const [yearData, setYearData] = useState<Record<string, MonthData | null>>({})
  const [yearKms, setYearKms] = useState<Record<string, number>>({})

  useEffect(() => {
    if (!key) return
    setKmsLoaded(false)
    getMonthlyKms(key, monthStr)
      .then((k) => {
        setMonthlyKmsState(k)
        setKmsText(k ? String(k) : '')
      })
      .catch(() => {
        setMonthlyKmsState(0)
        setKmsText('')
      })
      .finally(() => setKmsLoaded(true))
  }, [key, monthStr])

  useEffect(() => {
    if (!key) return
    let cancelled = false
    getYearData(key, String(annualYear))
      .then((d) => {
        if (!cancelled) setYearData(d)
      })
      .catch(() => {
        if (!cancelled) setYearData({})
      })
    Promise.all(
      Array.from({ length: 12 }, (_, i) => String(i + 1).padStart(2, '0')).map((m) =>
        getMonthlyKms(key, `${annualYear}-${m}`)
          .then((k) => ({ m, k }))
          .catch(() => ({ m, k: 0 }))
      )
    ).then((arr) => {
      if (cancelled) return
      const map: Record<string, number> = {}
      for (const { m, k } of arr) map[m] = k
      setYearKms(map)
    })
    return () => {
      cancelled = true
    }
  }, [key, annualYear, kmsVersion])

  const active = trackers.filter((t) => t.enabled && t.special !== 'diary')
  const daysInMonth = getDaysInMonth(year, month)
  const monthKey = String(month)

  const goPrev = () => {
    if (month === 1) onMonthChange(year - 1, 12)
    else onMonthChange(year, month - 1)
  }

  const goNext = () => {
    if (month === 12) onMonthChange(year + 1, 1)
    else onMonthChange(year, month + 1)
  }

  const monthName = new Date(year, month - 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' })

  const presence: Record<string, Set<number>> = {}
  for (const t of active) presence[t.id] = new Set()

  const wordData: { day: number; words: number }[] = []

  if (monthData) {
    const dayEntries = monthData[monthKey]
    if (dayEntries) {
      for (const [dateStr, entry] of Object.entries(dayEntries)) {
        if (!entry.content) continue
        const day = Number(dateStr.split('-')[2])
        const ignored = entry.ignoredTrackers || []
        const ids = matchTrackers(entry.content, trackers).filter((id) => !ignored.includes(id))
        for (const id of ids) {
          presence[id]?.add(day)
        }
        wordData.push({ day, words: wordCount(entry.content) })
      }
    }
  }

  wordData.sort((a, b) => a.day - b.day)

  const totalWords = wordData.reduce((s, d) => s + d.words, 0)
  const daysWithContent = wordData.length
  const avgWords = daysWithContent > 0 ? Math.round(totalWords / daysWithContent) : 0

  const ranking = buildRanking(monthData, monthKey, drinkKeywords)

  const wordsByMonth = MONTH_ABBREV.map((label, i) => {
    // getYearData guarda con clave "01".."12" (con cero): usar la misma clave
    const m = String(i + 1).padStart(2, '0')
    const md = yearData[m]
    let words = 0
    if (md) {
      for (const dayEntries of Object.values(md)) {
        for (const entry of Object.values(dayEntries)) {
          if (!entry.content) continue
          words += wordCount(entry.content)
        }
      }
    }
    return { label, value: words }
  })

  const kmsByMonth = MONTH_ABBREV.map((label, i) => {
    const m = String(i + 1).padStart(2, '0')
    return { label, value: yearKms[m] || 0 }
  })

  const yearRanking = useMemo(() => {
    const counts = new Map<string, number>()
    const drinkCounts = new Map<string, number>()
    for (const md of Object.values(yearData)) {
      if (!md) continue
      for (const dayEntries of Object.values(md)) {
        for (const entry of Object.values(dayEntries)) {
          const meals = entry.meals
          if (!meals) continue
          const all = [meals.breakfast, meals.lunch, meals.dinner, meals.merienda].filter(Boolean)
          for (const raw of all) {
            for (const item of splitItems(raw!)) {
              const classified = classifyFood(item, drinkKeywords)
              if (!classified) continue
              const map = classified.isDrink ? drinkCounts : counts
              map.set(classified.name, (map.get(classified.name) || 0) + 1)
            }
          }
        }
      }
    }
    const top = (m: Map<string, number>): FoodRank[] =>
      [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }))
    return { foods: top(counts), drinks: top(drinkCounts) }
  }, [yearData, drinkKeywords])

  const yearWordRanking = useMemo(() => {
    const contents: string[] = []
    for (const md of Object.values(yearData)) {
      if (!md) continue
      for (const dayEntries of Object.values(md)) {
        for (const entry of Object.values(dayEntries)) {
          if (entry.content) contents.push(entry.content)
        }
      }
    }
    return wordFrequency(contents, extraStopWords, 10)
  }, [yearData, extraStopWords])

  const handleKmsChange = async (raw: string) => {
    setKmsText(raw)
    setKmsError(false)
    if (!key) return
    try {
      if (raw === '') {
        setMonthlyKmsState(0)
        await setMonthlyKms(key, monthStr, 0)
        setKmsVersion((v) => v + 1)
        return
      }
      const v = parseFloat(raw)
      if (!isNaN(v) && v >= 0) {
        setMonthlyKmsState(v)
        await setMonthlyKms(key, monthStr, v)
        setKmsVersion((v2) => v2 + 1)
      }
    } catch (err) {
      // Si falla el guardado de KM, se queda el valor local
      setKmsError(true)
      console.error('[guardado:kms]', monthStr, (err as { code?: string })?.code, (err as { message?: string })?.message)
    }
  }

  return (
    <div className="trackers-page">
      <div className="trackers-page-header">
        <button className="btn btn-icon" onClick={goPrev}>←</button>
        <h2 className="trackers-page-title">{monthName}</h2>
        <button className="btn btn-icon" onClick={goNext}>→</button>
      </div>

      <div className="trackers-chart-card">
        <p className="trackers-chart-title">Hábitos por día</p>
        {active.length === 0 ? (
          <p className="trackers-page-empty">No hay hábitos activos</p>
        ) : (
          <div className="trackers-table-wrap">
            <table className="trackers-table">
              <thead>
                <tr>
                  <th className="trackers-th-name"></th>
                  {Array.from({ length: daysInMonth }, (_, i) => (
                    <th key={i + 1} className="trackers-th-day">
                      {i + 1}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {active.map((t) => (
                  <tr key={t.id}>
                    <td className="trackers-td-name">
                      {t.icon} {t.name}
                      <span className="trackers-name-count">{presence[t.id]?.size || 0}</span>
                    </td>
                    {Array.from({ length: daysInMonth }, (_, i) => (
                      <td key={i + 1} className="trackers-td-cell">
                        {presence[t.id]?.has(i + 1) ? '•' : ''}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="trackers-page-footnote" style={{ marginTop: 8 }}>
          {monthData
            ? Object.values(monthData[monthKey] || {}).filter((e) => e.content)
                .length
            : 0}{' '}
          / {daysInMonth} días con contenido
        </p>
      </div>

      {wordData.length > 0 && (
        <div className="trackers-chart-card">
          <p className="trackers-chart-title">Palabras escritas por día</p>
          <WordCountChart data={wordData} />
          <p className="trackers-chart-stats">
            {totalWords} palabras en {daysWithContent} días · promedio {avgWords}/día
          </p>
        </div>
      )}

      {(ranking.foods.length > 0 || ranking.drinks.length > 0) && (
        <div className="trackers-chart-card">
          {ranking.foods.length > 0 && (
            <>
              <p className="trackers-chart-title">Comidas</p>
              <ol className="food-ranking">
                {ranking.foods.map((f) => (
                  <li key={f.name}>
                    <span className="food-ranking-name">{f.name}</span>
                    <span className="trackers-total-dots"></span>
                    <span className="food-ranking-count">{f.count}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
          {ranking.drinks.length > 0 && (
            <>
              <p className="trackers-chart-title" style={{ marginTop: 12 }}>Bebidas</p>
              <ol className="food-ranking">
                {ranking.drinks.map((f) => (
                  <li key={f.name}>
                    <span className="food-ranking-name">{f.name}</span>
                    <span className="trackers-total-dots"></span>
                    <span className="food-ranking-count">{f.count}</span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </div>
      )}

      <div className="monthly-kms">
        <label className="monthly-kms-label">🚴 KM de bici del mes</label>
        {kmsLoaded && (
          <input
            type="number"
            inputMode="decimal"
            className="monthly-kms-input"
            value={kmsText}
            onChange={(e) => handleKmsChange(e.target.value)}
            onBlur={() => {
              if (kmsText === '' || isNaN(parseFloat(kmsText))) {
                setKmsText(monthlyKms ? String(monthlyKms) : '')
              }
            }}
            placeholder="0"
            min={0}
            step={0.1}
          />
        )}
        {kmsError && (
          <p className="trackers-page-error">No se pudo guardar. Revisá tu conexión y volvé a escribir el valor.</p>
        )}
      </div>

      <div className="trackers-separator" />

      <div className="trackers-chart-card">
        <div className="trackers-page-header trackers-page-header--compact">
          <button className="btn btn-icon" onClick={() => setAnnualYear((y) => y - 1)}>←</button>
          <p className="trackers-chart-title">Resumen anual {annualYear}</p>
          <button className="btn btn-icon" onClick={() => setAnnualYear((y) => y + 1)}>→</button>
        </div>
        <p className="trackers-chart-subtitle">Palabras por mes</p>
        <BarChart data={wordsByMonth} />
        <p className="trackers-chart-subtitle">🚴 KM de bici por mes</p>
        <BarChart data={kmsByMonth} />
        {(yearRanking.foods.length > 0 || yearRanking.drinks.length > 0) && (
          <div className="annual-food-wrap">
            {yearRanking.foods.length > 0 && (
              <>
                <p className="trackers-chart-subtitle">Comidas</p>
                <ol className="food-ranking">
                  {yearRanking.foods.map((f) => (
                    <li key={f.name}>
                      <span className="food-ranking-name">{f.name}</span>
                      <span className="trackers-total-dots"></span>
                      <span className="food-ranking-count">{f.count}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
            {yearRanking.drinks.length > 0 && (
              <>
                <p className="trackers-chart-subtitle">Bebidas</p>
                <ol className="food-ranking">
                  {yearRanking.drinks.map((f) => (
                    <li key={f.name}>
                      <span className="food-ranking-name">{f.name}</span>
                      <span className="trackers-total-dots"></span>
                      <span className="food-ranking-count">{f.count}</span>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </div>
        )}
        {yearWordRanking.length > 0 && (
          <div className="annual-food-wrap">
            <p className="trackers-chart-subtitle">Palabras más usadas</p>
            <ol className="food-ranking">
              {yearWordRanking.map((w) => (
                <li key={w.word}>
                  <span className="food-ranking-name">{w.word}</span>
                  <span className="trackers-total-dots"></span>
                  <span className="food-ranking-count">{w.count}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  )
}
