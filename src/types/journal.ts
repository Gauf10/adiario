export interface EcosLink {
  type: 'book' | 'podcast' | 'person' | 'project' | 'talk'
  id: string
  title: string
}

export interface JournalEntry {
  date: string
  content: string
  photos: string[]
  ecosLinks: EcosLink[]
  createdAt: string
  updatedAt: string
}

export interface DayEntries {
  [date: string]: JournalEntry
}

export interface MonthData {
  [monthNum: string]: DayEntries
}

export type SaveStatus = 'saved' | 'saving' | 'error' | 'unsaved'

export const ECOS_LINK_TYPES = [
  { value: 'book', label: 'Libro', icon: '📖' },
  { value: 'podcast', label: 'Podcast', icon: '🎙️' },
  { value: 'person', label: 'Persona', icon: '👤' },
  { value: 'project', label: 'Proyecto', icon: '🚀' },
  { value: 'talk', label: 'Charla', icon: '🎤' },
] as const
