import { useState, useEffect, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { Tracker } from '../types/tracker'
import { getTrackers, saveTrackers, matchTrackers } from '../services/trackerService'

export function useTracker(user: User) {
  const [trackers, setTrackers] = useState<Tracker[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    getTrackers(user.uid)
      .then(setTrackers)
      .finally(() => setLoading(false))
  }, [user.uid])

  const updateTrackers = useCallback(
    async (newTrackers: Tracker[]) => {
      setTrackers(newTrackers)
      await saveTrackers(user.uid, newTrackers)
    },
    [user.uid]
  )

  const match = useCallback(
    (content: string): string[] => {
      if (!content) return []
      return matchTrackers(content, trackers)
    },
    [trackers]
  )

  return { trackers, loading, updateTrackers, match }
}
