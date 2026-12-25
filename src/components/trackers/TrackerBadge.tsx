import type { Tracker } from '../../types/tracker'

interface TrackerBadgeProps {
  trackerId: string
  trackers: Tracker[]
}

export default function TrackerBadge({ trackerId, trackers }: TrackerBadgeProps) {
  const tracker = trackers.find((t) => t.id === trackerId)
  if (!tracker) return null

  return (
    <span className="tracker-badge" title={tracker.name}>
      {tracker.icon} {tracker.name}
    </span>
  )
}
