import { useState, useCallback } from 'react'
import type { User } from 'firebase/auth'
import type { JournalEntry, MonthData } from '../types/journal'
import { getMonthEntry, saveDayEntry, getAllData } from '../services/journalService'
import { saveToCache, getFromCache } from '../services/syncService'

export function useJournal(user: User) {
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
        const data = await getMonthEntry(user.uid, y, m)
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
    [user.uid]
  )

  const saveEntry = useCallback(
    async (date: string, entry: JournalEntry) => {
      await saveDayEntry(user.uid, date, entry)
      setMonthData((prev) => {
        const next = { ...(prev || {}) }
        const monthNum = String(Number(date.split('-')[1]))
        if (!next[monthNum]) next[monthNum] = {}
        next[monthNum][date] = entry
        return next
      })
    },
    [user.uid]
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
    return getAllData(user.uid)
  }, [user.uid])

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
