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
  ecosEnabled?: boolean
}

export interface ReflectionPrompt {
  id: string
  label: string
  onlySunday?: boolean
  keywords?: string[]
}

export interface AppSettings {
  ecosEnabled: boolean
  reflectionPrompts: ReflectionPrompt[]
}

export const defaultReflectionPrompts: ReflectionPrompt[] = [
  {
    id: 'energy',
    label: 'Energía',
    keywords: ['energ', 'cansanci', 'cansad', 'dorm', 'sueñ', 'descans', 'vitalidad', 'fuerz', 'activ'],
  },
  {
    id: 'time',
    label: 'Tiempo',
    keywords: ['tiemp', 'agenda', 'horari', 'minut', 'organiz', 'jornada', 'planif'],
  },
  {
    id: 'mood',
    label: 'Ánimo',
    keywords: ['anim', 'content', 'feliz', 'trist', 'humor', 'emoci', 'baj'],
  },
  {
    id: 'gratitude',
    label: 'Agradezco',
    keywords: ['graci', 'agradec'],
  },
  {
    id: 'learned',
    label: 'Aprendo',
    keywords: ['aprend', 'enseñ', 'leccion', 'lección', 'reflex'],
  },
  {
    id: 'challenge',
    label: 'Desafío',
    keywords: ['desafi', 'reto', 'problem', 'dific', 'obstacul'],
  },
  {
    id: 'sunday_phrase',
    label: 'Frase de domingo',
    onlySunday: true,
    keywords: ['frase', 'cita', 'pensamient', 'filosof'],
  },
]
