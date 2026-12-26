/*
  Whole sentences as words: for comparing a typed sentence with a model answer word by word
  (the exercises' "compare" feedback) and for cutting a sentence into word tiles.

  A token is a word as written, with any punctuation that stands next to it ("viens ?",
  "« Bonjour", "— C'est"), so French spacing before ? ! : ; never makes a word of its own. Its
  key is what is compared: case, commas, quotation marks, dialogue dashes and a final full stop
  do not count, as in sentenceKey (grammar/text.ts). Accents count.
*/

export type Token = {
  /** As written, with the punctuation next to it */
  text: string
  /** The space before it as written: "" at the start and after an apostrophe that was split off */
  space: string
  /** What is compared. "" for punctuation alone (a lone dash), which is never a difference. */
  key: string
}

export type TokenOptions = {
  /** Split after an apostrophe, "l'hôtel" into "l'" and "hôtel", so l' and le line up. Default true. */
  splitElision?: boolean
}

const HAS_WORD = /[\p{L}\p{N}]/u
/** Marks that open (a dialogue dash opens a reply): they join the word after them. Other punctuation joins the word before it. */
const OPENING = /^[«“‘„(¿¡[—–-]+$/u

function keyOf(text: string, last: boolean): string {
  const key = text
    .toLowerCase()
    .replace(/[’ʼ]/g, "'")
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[«»“”„"—–]/g, '')
    .replace(/^-+/, '')
    .replace(/,/g, '')
    .replace(/\s+/g, '')
  return last ? key.replace(/[.!?…]+$/u, '') : key
}

export function sentenceTokens(text: string, { splitElision = true }: TokenOptions = {}): Token[] {
  const chunks: { text: string; space: string }[] = []
  for (const [, space, word] of text.normalize('NFC').matchAll(/(\s*)(\S+)/gu)) {
    const pieces = splitElision ? word.split(/(?<=['’ʼ])(?=[\p{L}\p{N}])/u) : [word]
    pieces.forEach((piece, index) => chunks.push({ text: piece, space: index === 0 ? space : '' }))
  }

  const tokens: { text: string; space: string }[] = []
  // Opening marks (and punctuation before any word) waiting for the next word
  let waiting: { text: string; space: string } | null = null
  for (const chunk of chunks) {
    if (HAS_WORD.test(chunk.text)) {
      tokens.push(waiting ? { text: `${waiting.text}${chunk.space}${chunk.text}`, space: waiting.space } : chunk)
      waiting = null
    } else if (!waiting && !OPENING.test(chunk.text) && tokens.length > 0) {
      const previous = tokens[tokens.length - 1]
      previous.text = `${previous.text}${chunk.space}${chunk.text}`
    } else {
      waiting = waiting ? { text: `${waiting.text}${chunk.space}${chunk.text}`, space: waiting.space } : chunk
    }
  }
  if (waiting) {
    const previous = tokens[tokens.length - 1]
    if (previous) previous.text = `${previous.text}${waiting.space}${waiting.text}`
    else tokens.push(waiting)
  }

  const lastWord = tokens.findLastIndex((token) => HAS_WORD.test(token.text))
  return tokens.map((token, index) => ({
    text: token.text,
    space: index === 0 ? '' : token.space,
    key: HAS_WORD.test(token.text) ? keyOf(token.text, index === lastWord) : '',
  }))
}

export type DiffPart = {
  text: string
  /** The space before it, as written */
  space: string
  /** Not in the other sentence */
  changed: boolean
}

/** Two sentences word by word: the words of each that the other does not have are marked. */
export type WordDiff = { typed: DiffPart[]; model: DiffPart[] }

/** For each token, whether it is part of the longest common run of words (by key). */
function matched(a: readonly Token[], b: readonly Token[]): { inA: boolean[]; inB: boolean[]; common: number } {
  const x = a.flatMap((token, index) => (token.key ? [index] : []))
  const y = b.flatMap((token, index) => (token.key ? [index] : []))
  // Longest common subsequence of the words' keys
  const table = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0))
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      table[i][j] = a[x[i]].key === b[y[j]].key ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1])
    }
  }
  const inA = a.map((token) => !token.key)
  const inB = b.map((token) => !token.key)
  let i = 0
  let j = 0
  while (i < x.length && j < y.length) {
    if (a[x[i]].key === b[y[j]].key) {
      inA[x[i++]] = true
      inB[y[j++]] = true
    } else if (table[i + 1][j] >= table[i][j + 1]) i++
    else j++
  }
  return { inA, inB, common: table[0][0] }
}

export function wordDiff(typed: string, model: string): WordDiff {
  const a = sentenceTokens(typed)
  const b = sentenceTokens(model)
  const { inA, inB } = matched(a, b)
  const parts = (tokens: Token[], kept: boolean[]) =>
    tokens.map((token, index) => ({ text: token.text, space: token.space, changed: !kept[index] }))
  return { typed: parts(a, inA), model: parts(b, inB) }
}

/** How many words differ: each word one of them has and the other lacks counts once. */
export function wordDistance(a: string, b: string): number {
  const x = sentenceTokens(a)
  const y = sentenceTokens(b)
  const words = (tokens: Token[]) => tokens.filter((token) => token.key).length
  return words(x) + words(y) - 2 * matched(x, y).common
}

/** The answer with the fewest words different from `typed` (the first of equals). */
export function closestAnswer(typed: string, answers: readonly string[]): string {
  let best = answers[0]
  let distance = Infinity
  for (const answer of answers) {
    const value = wordDistance(typed, answer)
    if (value < distance) {
      best = answer
      distance = value
    }
  }
  return best
}
