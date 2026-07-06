import type { Tracker } from '../../types/tracker'

const trackerIcons: Record<string, string> = {
  diary: '✍️',
  yoga: '🧘',
  bike: '🚲',
  guitar: '🎸',
  sport: '🏃',
  reading: '📚',
  talks: '🎤',
  mentoring: '🤝',
  arts: '🎭',
  relationships: '❤️',
  work: '💼',
  travel: '✈️',
  nature: '🌿',
}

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
