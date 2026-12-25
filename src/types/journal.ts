export interface Meals {
  breakfast?: string
  lunch?: string
  dinner?: string
  merienda?: string
}

export interface JournalEntry {
  date: string
  content: string
  photos: string[]
  createdAt: string
  updatedAt: string
  meals?: Meals
  ignoredTrackers?: string[]
}

export interface DayEntries {
  [date: string]: JournalEntry
}

export interface MonthData {
  [monthNum: string]: DayEntries
}

export type SaveStatus = 'saved' | 'saved-local' | 'saving' | 'error' | 'unsaved'
