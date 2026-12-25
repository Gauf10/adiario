import { useState, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { JournalEntry, MonthData } from '../types/journal'
import { getMonthEntry, saveDayEntry, getAllData } from '../services/journalService'
import { saveToCache, getFromCache } from '../services/syncService'
import { newestEntry } from '../utils/monthData'
import { userKey } from '../lib/auth'

export function useJournal(user: User) {
  const key = userKey(user)
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [monthData, setMonthData] = useState<MonthData | null>(null)
  const [loading, setLoading] = useState(true)

  const loadMonth = useCallback(
    async (month: string) => {
      setLoading(true)
      setCurrentMonth(month)
      const [y, m] = month.split('-')
      try {
        const data = await getMonthEntry(key, y, m)
        setMonthData(data)
        if (data) {
          await saveToCache(`month_${month}`, data)
        }
      } catch {
        const cached = await getFromCache<MonthData>(`month_${month}`)
        setMonthData(cached)
      }
      setLoading(false)
    },
    [key]
  )

  const saveEntry = useCallback(
    async (date: string, entry: JournalEntry): Promise<boolean> => {
      let ok = false
      try {
        await saveDayEntry(key, date, entry)
        ok = true
      } catch (err) {
        // Firestore write failed (e.g. blocked, offline). Draft is safe in IndexedDB.
        console.error('[guardado:error]', date, (err as { code?: string })?.code, (err as { message?: string })?.message)
      }
      setMonthData((prev) => {
        const next = { ...(prev || {}) }
        const monthNum = String(Number(date.split('-')[1]))
        if (!next[monthNum]) next[monthNum] = {}
        const cur = next[monthNum][date]
        next[monthNum] = { ...next[monthNum], [date]: cur ? newestEntry(cur, entry) : entry }
        return next
      })
      return ok
    },
    [key]
  )

  const getEntry = useCallback(
    (date: string): JournalEntry | null => {
      if (!monthData) return null
      const monthNum = date.split('-')[1]
      const monthKey = String(Number(monthNum))
      return monthData[monthKey]?.[date] || null
    },
    [monthData]
  )

  const exportAll = useCallback(async () => {
    return getAllData(key)
  }, [key])

  return {
    currentMonth,
    monthData,
    loading,
    loadMonth,
    saveEntry,
    getEntry,
    exportAll,
  }
}
