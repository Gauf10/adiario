import JournalEditor from './JournalEditor'
import Calendar from './Calendar'
import type { JournalEntry, SaveStatus, EcosLink } from '../../types/journal'
import type { MonthData } from '../../types/journal'
import type { Tracker } from '../../types/tracker'

interface DayViewProps {
  selectedDate: string
  entry: JournalEntry | null
  saveStatus: SaveStatus
  trackers: Tracker[]
  year: number
  month: number
  monthData: MonthData | null
  onContentChange: (content: string) => void
  onSave: () => void
  onPhotosUpload: (files: FileList) => void
  onDateChange: (delta: number) => void
  onSelectDate: (date: string) => void
  onPrevMonth: () => void
  onNextMonth: () => void
  view: 'editor' | 'calendar'
  onViewChange: (view: 'editor' | 'calendar') => void
  onEcosLinksChange: (links: EcosLink[]) => void
}

export default function DayView({
  selectedDate,
  entry,
  saveStatus,
  trackers,
  year,
  month,
  monthData,
  onContentChange,
  onSave,
  onPhotosUpload,
  onDateChange,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  view,
  onViewChange,
  onEcosLinksChange,
}: DayViewProps) {
  if (view === 'calendar') {
    return (
      <div className="day-view">
        <Calendar
          year={year}
          month={month}
          monthData={monthData}
          onSelectDate={onSelectDate}
          onPrevMonth={onPrevMonth}
          onNextMonth={onNextMonth}
        />
        <button className="btn btn-ghost" onClick={() => onViewChange('editor')}>
          Volver al editor
        </button>
      </div>
    )
  }

  return (
    <div className="day-view">
      <JournalEditor
        date={selectedDate}
        entry={entry}
        saveStatus={saveStatus}
        trackers={trackers}
        onContentChange={onContentChange}
        onSave={onSave}
        onPhotosUpload={onPhotosUpload}
        onDateChange={onDateChange}
        onEcosLinksChange={onEcosLinksChange}
      />
    </div>
  )
}
