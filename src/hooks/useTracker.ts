import { useState, useEffect, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { Tracker, ReflectionPrompt } from '../types/tracker'
import { getTrackers, saveTrackers, getReflectionPrompts, saveReflectionPrompts, matchTrackers, getDrinkKeywords, setDrinkKeywords, defaultDrinkKeywords, getExtraStopWords, setExtraStopWords } from '../services/trackerService'
import { defaultTrackers } from '../defaultTrackers'
import { defaultReflectionPrompts } from '../types/tracker'
import { userKey } from '../lib/auth'

export function useTracker(user: User) {
  const key = userKey(user)
  const [trackers, setTrackers] = useState<Tracker[]>([])
  const [reflectionPrompts, setReflectionPrompts] = useState<ReflectionPrompt[]>([])
  const [drinkKeywords, setDrinkKeywordsState] = useState<string[]>([])
  const [extraStopWords, setExtraStopWordsState] = useState<string[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false
    Promise.all([
      getTrackers(key).catch(() => defaultTrackers),
      getReflectionPrompts(key).catch(() => defaultReflectionPrompts),
      getDrinkKeywords(key).catch(() => defaultDrinkKeywords),
      getExtraStopWords(key).catch(() => []),
    ]).then(([t, r, d, s]) => {
      if (cancelled) return
      setTrackers(t)
      setReflectionPrompts(r)
      setDrinkKeywordsState(d)
      setExtraStopWordsState(s)
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [key])

  const updateTrackers = useCallback(
    async (newTrackers: Tracker[]) => {
      setTrackers(newTrackers)
      await saveTrackers(key, newTrackers)
    },
    [key]
  )

  const updateReflectionPrompts = useCallback(
    async (prompts: ReflectionPrompt[]) => {
      setReflectionPrompts(prompts)
      await saveReflectionPrompts(key, prompts)
    },
    [key]
  )

  const match = useCallback(
    (content: string): string[] => {
      if (!content) return []
      return matchTrackers(content, trackers)
    },
    [trackers]
  )

  const updateDrinkKeywords = useCallback(
    async (keywords: string[]) => {
      setDrinkKeywordsState(keywords)
      await setDrinkKeywords(key, keywords)
    },
    [key]
  )

  const updateExtraStopWords = useCallback(
    async (words: string[]) => {
      setExtraStopWordsState(words)
      await setExtraStopWords(key, words)
    },
    [key]
  )

  return { trackers, reflectionPrompts, drinkKeywords, extraStopWords, loading, updateTrackers, updateReflectionPrompts, updateDrinkKeywords, updateExtraStopWords, match }
}
