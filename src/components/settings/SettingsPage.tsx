import type { Tracker } from '../../types/tracker'
import TrackersSettings from './TrackersSettings'

interface SettingsPageProps {
  trackers: Tracker[]
  onTrackersUpdate: (trackers: Tracker[]) => void
}

export default function SettingsPage({
  trackers,
  onTrackersUpdate,
}: SettingsPageProps) {
  return (
    <div className="settings-page">
      <TrackersSettings
        trackers={trackers}
        onUpdate={onTrackersUpdate}
      />
    </div>
  )
}
