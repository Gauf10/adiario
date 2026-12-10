import type { ReflectionPrompt } from '../../types/tracker'

interface ReflectionPromptsProps {
  content: string
  prompts: ReflectionPrompt[]
  date: string
  onInsert?: (marker: string) => void
}

const PROMPT_KEYWORDS: Record<string, string[]> = {
  energy: ['energ', 'cansanci', 'cansad', 'dorm', 'sueñ', 'descans', 'vitalidad', 'fuerz', 'activ'],
  time: ['tiemp', 'agenda', 'horari', 'minut', 'organiz', 'jornada', 'planif'],
  mood: ['anim', 'content', 'feliz', 'trist', 'humor', 'emoci', 'baj'],
  gratitude: ['graci', 'agradec'],
  learned: ['aprend', 'enseñ', 'leccion', 'lección', 'reflex'],
  challenge: ['desafi', 'reto', 'problem', 'dific', 'obstacul'],
  sunday_phrase: ['frase', 'cita', 'pensamient', 'filosof'],
}

function htmlToPlainText(html: string): string {
  return html
    .replace(/<\/(p|div|h[1-6]|li|br)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
}

function promptUsed(p: ReflectionPrompt, plainText: string): boolean {
  const lower = plainText.toLowerCase()
  const keywords =
    (p.keywords && p.keywords.length > 0) ? p.keywords : (PROMPT_KEYWORDS[p.id] || [p.label])
  return keywords.some((kw) => {
    if (!kw) return false
    const escaped = kw.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(^|[^a-záéíóúñ])${escaped}[a-záéíóúñ]*`, 'i').test(lower)
  })
}

export default function ReflectionPrompts({ content, prompts, date, onInsert }: ReflectionPromptsProps) {
  if (!content) return null

  const day = new Date(date + 'T12:00:00').getDay()
  const isSunday = day === 0

  const active = prompts.filter((p) => !p.onlySunday || isSunday)

  const plainText = htmlToPlainText(content)

  return (
    <div className="reflection-prompts">
      <a href="https://gaufgang.com/preguntas/" target="_blank" rel="noopener noreferrer" className="reflection-preguntas-link" title="Preguntas de reflexión">❓</a>
      {active.map((p) => {
        const used = promptUsed(p, plainText)
        return (
          <div key={p.id} className="reflection-prompt">
            <button
              className={`reflection-marker${used ? '' : ' reflection-marker--unanswered'}`}
              onClick={() => onInsert?.(p.label + ' ')}
              title={onInsert ? 'Insertar y seguir escribiendo' : undefined}
            >
              {p.label}
            </button>
            {used && <span className="reflection-check">✓</span>}
          </div>
        )
      })}
    </div>
  )
}
