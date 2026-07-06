export interface Tracker {
  id: string
  name: string
  icon: string
  words: string[]
  enabled: boolean
  special?: 'diary'
}

export interface TrackerMatch {
  trackerId: string
  word: string
}

export interface TrackersData {
  list: Tracker[]
}
