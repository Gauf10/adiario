import { getDaysInMonth, getFirstDayOfMonth, monthName } from '../../utils/date'
import type { MonthData, JournalEntry } from '../../types/journal'

interface CalendarProps {
  year: number
  month: number
  monthData: MonthData | null
  onSelectDate: (date: string) => void
  onPrevMonth: () => void
  onNextMonth: () => void
}

export default function Calendar({
  year,
  month,
  monthData,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
}: CalendarProps) {
  const daysInMonth = getDaysInMonth(year, month)
  const firstDay = getFirstDayOfMonth(year, month)
  const monthStr = `${year}-${String(month).padStart(2, '0')}`
  const today = new Date().toISOString().slice(0, 10)

  const hasEntry = (date: string): boolean => {
    if (!monthData) return false
    const monthKey = String(month)
    const days = monthData[monthKey] as Record<string, JournalEntry> | undefined
    return !!days?.[date]
  }

  const days: (number | null)[] = []
  for (let i = 0; i < firstDay; i++) days.push(null)
  for (let d = 1; d <= daysInMonth; d++) days.push(d)

  const dayNames = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']

  return (
    <div className="calendar">
      <div className="calendar-header">
        <button className="btn btn-icon" onClick={onPrevMonth}>←</button>
        <h3 className="calendar-title">{monthName(monthStr)}</h3>
        <button className="btn btn-icon" onClick={onNextMonth}>→</button>
      </div>

      <div className="calendar-grid">
        {dayNames.map((name) => (
          <div key={name} className="calendar-day-header">
            {name}
          </div>
        ))}
        {days.map((day, i) => {
          if (day === null) return <div key={`empty-${i}`} className="calendar-day empty" />
          const dateStr = `${monthStr}-${String(day).padStart(2, '0')}`
          const isToday = dateStr === today
          const written = hasEntry(dateStr)

          return (
            <button
              key={dateStr}
              className={`calendar-day ${isToday ? 'today' : ''} ${written ? 'written' : ''}`}
              onClick={() => onSelectDate(dateStr)}
            >
              {day}
              {written && <span className="calendar-dot" />}
            </button>
          )
        })}
      </div>
    </div>
  )
}
