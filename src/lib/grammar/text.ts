/*
  Small text helpers for the grammar screens: the **bold** / *italic* marks, search,
  and checking a typed answer in a lesson's quick practice.
*/
import type { RichText } from './types.ts'

export type RichPart = { type: 'text'; text: string } | { type: 'bold' | 'italic'; parts: RichPart[] }

/** **bold**, *italic* (no space just inside the stars), or \* for a star itself. A lone star stays. */
const MARK = /\\\*|\*\*(.+?)\*\*|\*(?![\s*])([^*]+?)(?<!\s)\*/g

export function parseRich(text: RichText): RichPart[] {
  const parts: RichPart[] = []
  let plain = ''
  let last = 0
  const flush = () => {
    if (plain) parts.push({ type: 'text', text: plain })
    plain = ''
  }
  for (const match of text.matchAll(MARK)) {
    plain += text.slice(last, match.index)
    last = match.index + match[0].length
    if (match[0] === '\\*') {
      plain += '*'
      continue
    }
    flush()
    parts.push(
      match[1] !== undefined ? { type: 'bold', parts: parseRich(match[1]) } : { type: 'italic', parts: parseRich(match[2]) },
    )
  }
  plain += text.slice(last)
  flush()
  return parts
}

/** The text without its marks, for the speaker button. */
export function plainText(text: RichText): string {
  const join = (parts: RichPart[]): string => parts.map((part) => (part.type === 'text' ? part.text : join(part.parts))).join('')
  return join(parseRich(text))
}

/** For searching: lower case, no accents, straight apostrophes. */
export function searchKey(text: string): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').replace(/[’ʼ]/g, "'").toLowerCase().trim()
}

/** True when the verb's infinitive or English meaning contains the query. */
export function matchesVerb(verb: { infinitive: string; meaning: string }, query: string): boolean {
  const wanted = searchKey(query)
  return searchKey(verb.infinitive).includes(wanted) || searchKey(verb.meaning).includes(wanted)
}

/** A typed answer, compared ignoring case, extra spaces (also after an apostrophe) and ’ against '. Accents count. */
export function sameAnswer(typed: string, accepted: readonly string[]): boolean {
  const tidy = (text: string) =>
    text.normalize('NFC').replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').replace(/' /g, "'").trim().toLowerCase()
  return accepted.some((answer) => tidy(answer) === tidy(typed))
}

/**
 * A whole typed sentence, ready to compare with an accepted one: lower case, ’ as ', œ as oe,
 * no quotation marks, commas or dialogue dashes ("Qui est-ce ? — C'est Paul.": a dash is hard
 * to type), no space before ? ! : ; or after an apostrophe, and no final . ! ? or ….
 * Accents still count.
 */
export function sentenceKey(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’ʼ]/g, "'")
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[«»“”"—–]/g, ' ')
    .replace(/(^|\s)-+/g, '$1')
    .replace(/,/g, ' ')
    .replace(/[\s\u00a0\u202f]+/g, ' ')
    .replace(/ ([?!:;])/g, '$1')
    .replace(/' /g, "'")
    .trim()
    .replace(/[\s.!?…]+$/u, '')
    .trim()
}
