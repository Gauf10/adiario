import JournalEditor from './JournalEditor'
import type { JournalEntry, SaveStatus } from '../../types/journal'
import type { Tracker, ReflectionPrompt } from '../../types/tracker'

interface DayViewProps {
  selectedDate: string
  entry: JournalEntry | null
  saveStatus: SaveStatus
  trackers: Tracker[]
  reflectionPrompts: ReflectionPrompt[]
  onContentChange: (content: string) => void
  onSave: () => void
  onDateChange: (delta: number) => void
  meals: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }
  onMealsChange: (meals: { breakfast?: string; lunch?: string; dinner?: string; merienda?: string }) => void
  onTrackersChange: (ignored: string[]) => void
}

export default function DayView({
  selectedDate,
  entry,
  saveStatus,
  trackers,
  reflectionPrompts,
  onContentChange,
  onSave,
  onDateChange,
  meals,
  onMealsChange,
  onTrackersChange,
}: DayViewProps) {
  return (
    <div className="day-view">
      <JournalEditor
        date={selectedDate}
        entry={entry}
        saveStatus={saveStatus}
        trackers={trackers}
        reflectionPrompts={reflectionPrompts}
        onContentChange={onContentChange}
        onSave={onSave}
        onDateChange={onDateChange}
        meals={meals}
        onMealsChange={onMealsChange}
        onTrackersChange={onTrackersChange}
      />
    </div>
  )
}
