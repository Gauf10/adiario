import { htmlToPlainText } from './search'

const DEFAULT_STOP_WORDS = new Set([
  'el', 'la', 'los', 'las', 'lo', 'un', 'una', 'unos', 'unas',
  'de', 'del', 'al', 'a', 'en', 'por', 'con', 'para', 'sin',
  'sobre', 'entre', 'hasta', 'desde', 'hacia', 'según', 'ante',
  'bajo', 'contra', 'tras', 'durante', 'mediante', 'vía',
  'y', 'o', 'ni', 'que', 'pero', 'sino', 'aunque', 'porque',
  'como', 'si', 'cuando', 'donde', 'mientras', 'aunque', 'e',
  'yo', 'tú', 'él', 'ella', 'nosotros', 'ustedes', 'ellos',
  'ellas', 'me', 'te', 'le', 'nos', 'les', 'se', 'mi', 'tu',
  'su', 'sus', 'mí', 'ti', 'sí',
  'es', 'son', 'está', 'están', 'era', 'eran', 'fue', 'fuera',
  'hay', 'había', 'ha', 'han', 'haber', 'ser', 'estar', 'ir',
  'tener', 'hacer', 'poder', 'decir', 'ver', 'dar', 'saber',
  'querer', 'llegar', 'pasar', 'deber', 'poner', 'parecer',
  'quedar', 'creer', 'hablar', 'llevar', 'dejar', 'seguir',
  'encontrar', 'volver', 'tomar', 'conocer', 'vivir', 'sentir',
  'tratar', 'mirar', 'contar', 'empezar', 'esperar', 'buscar',
  'existir', 'entrar', 'salir', 'perder', 'caer', 'creer',
  'abrir', 'llamar', 'ceder', 'pedir', 'recibir', 'recordar',
  'comenzar', 'entender', 'volver', 'caer', 'nacer', 'morir',
  'muy', 'mucho', 'poco', 'nada', 'todo', 'algo', 'cada',
  'otro', 'otra', 'otros', 'otras', 'mismo', 'misma', 'mismos',
  'mismas', 'tal', 'tan', 'tanto', 'tanta', 'tantos', 'tantas',
  'este', 'esta', 'estos', 'estas', 'ese', 'esa', 'esos', 'esas',
  'aquel', 'aquella', 'aquellos', 'aquellas',
  'aquí', 'ahí', 'allí', 'acá', 'allá', 'así', 'además',
  'entonces', 'después', 'antes', 'luego', 'pronto', 'tarde',
  'temprano', 'hoy', 'ayer', 'mañana', 'siempre', 'nunca',
  'ahora', 'aquí', 'allí', 'dentro', 'fuera', 'arriba', 'abajo',
  'bien', 'mal', 'mejor', 'peor', 'gran', 'great', 'más',
  'menos', 'igual', 'solo', 'sólo', 'también', 'aún', 'aun',
  'solo', 'casi', 'apenas', 'bastante', 'demasiado', 'realmente',
  'creo', 'digo', 'siento', 'pienso', 'veo', 'hago', 'doy',
  'pongo', 'tengo', 'voy', 'vengo', 'puedo', 'sé', 'debo',
  'uno', 'dos', 'tres', 'cuatro', 'cinco', 'diez', 'ciento',
  'mil', 'millón', 'primero', 'segundo', 'tercer', 'nuevo',
  'nueva', 'buen', 'bueno', 'buena', 'mal', 'mala',
  'día', 'días', 'año', 'años', 'momento', 'tiempo', 'cosa',
  'cosas', 'manera', 'parte', 'forma', 'caso', 'lado', 'vez',
  'veces', 'punto', 'lugar', 'nivel', 'tipo', 'modo',
  'después', 'cuando', 'donde', 'como', 'porque', 'para',
  'siempre', 'nunca', 'antes', 'luego', 'mientras',
  'puedo', 'tenemos', 'podemos', 'hemos', 'somos',
  'todos', 'toda', 'todore', 'mucha', 'muchas', 'poca', 'pocas',
  'poco', 'nada', 'algo', 'nada', 'nadie', 'alguien',
  'todo', 'cada', 'cual', 'cuales', 'quién', 'qué',
  'cuánto', 'cuántos', 'cuánta', 'cuántas', 'dónde',
  'cómo', 'porqué', 'para', 'cuanto', 'ansi',
  'the', 'and', 'of', 'to', 'in', 'is', 'it', 'that', 'was',
  'for', 'on', 'are', 'with', 'they', 'be', 'at', 'this', 'have',
  'from', 'not', 'but', 'what', 'all', 'were', 'when', 'we',
  'there', 'been', 'has', 'had', 'her', 'she', 'him', 'his',
  'their', 'them', 'than', 'its', 'can', 'did', 'get', 'would',
  'make', 'like', 'just', 'over', 'such', 'take', 'year', 'also',
  'into', 'some', 'very', 'much', 'well', 'even', 'way', 'back',
  'still', 'only', 'then', 'here', 'how', 'our', 'out', 'one',
  'two', 'see', 'know', 'come', 'go', 'want', 'give', 'use',
  'find', 'tell', 'ask', 'work', 'seem', 'feel', 'try', 'leave',
  'call', 'need', 'become', 'keep', 'let', 'begin', 'show',
  'hear', 'play', 'run', 'move', 'live', 'believe', 'hold',
  'bring', 'happen', 'write', 'provide', 'sit', 'stand', 'lose',
  'pay', 'meet', 'include', 'continue', 'set', 'learn', 'change',
  'lead', 'understand', 'watch', 'follow', 'stop', 'create',
  'speak', 'read', 'spend', 'grow', 'open', 'walk', 'win',
  'teach', 'offer', 'remember', 'love', 'consider', 'appear',
  'buy', 'wait', 'serve', 'die', 'send', 'expect', 'build',
  'stay', 'fall', 'cut', 'reach', 'kill', 'remain',
])

export interface WordCount {
  word: string
  count: number
}

export function stripHtml(html: string): string {
  const text = html.replace(/<(em|i)(\s[^>]*)?>[\s\S]*?<\/(\1)>/gi, '')
  return htmlToPlainText(text)
}

export function wordFrequency(
  htmlContents: string[],
  extraStopWords: string[] = [],
  topN: number = 10
): WordCount[] {
  const stopWords = new Set(DEFAULT_STOP_WORDS)
  for (const w of extraStopWords) {
    stopWords.add(w.toLowerCase().trim())
  }

  const counts = new Map<string, number>()
  for (const html of htmlContents) {
    if (!html) continue
    const text = stripHtml(html).toLowerCase()
    const words = text.split(/[^a-záéíóúñü]+/).filter((w) => w.length > 2)
    for (const word of words) {
      if (stopWords.has(word)) continue
      counts.set(word, (counts.get(word) || 0) + 1)
    }
  }

  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([word, count]) => ({ word, count }))
}
