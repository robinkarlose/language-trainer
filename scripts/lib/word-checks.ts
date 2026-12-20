/*
  Checks for the finished word data (spec section 3.3, the validation script).
  Used by scripts/validate-words.ts for the whole list, and by scripts/fr/enrich.ts batch by batch.
  Blanks are checked with the app's own blankOut, so whatever passes here works in the quizzes.
*/
import type { LanguagePack } from '../../src/languages/types.ts'
import { blankOut } from '../../src/lib/quiz/blank.ts'
import { LEVELS } from '../../src/lib/sections.ts'
import type { Topic, Word } from '../../src/lib/types.ts'

export const TOPICS: readonly Topic[] = ['medieval', 'renaissance', 'baroque', '19th-century', 'modern', 'art', 'everyday']
const PARTS_OF_SPEECH = ['noun', 'verb', 'adj', 'adv', 'pron', 'prep', 'conj', 'det', 'other']
const GENDERS = ['m', 'f', 'm/f']
/** Parts of speech that should always have at least one common phrase */
const CONTENT_WORDS = ['noun', 'verb', 'adj', 'adv']
/** Share of example sentences that should be on the history, art and architecture theme */
export const THEMED_TARGET = 0.7

export type Problem = { id: string; severity: 'error' | 'warning'; message: string }

const LETTER = /\p{L}/u
const straight = (text: string) => text.replace(/[’ʼ]/g, "'").toLowerCase()

/** How many times `form` appears in `text` as a whole word, ignoring case (’ counts as '). */
export function countWholeWord(text: string, form: string): number {
  const haystack = straight(text)
  const needle = straight(form.trim())
  if (!needle) return 0
  let count = 0
  let index = haystack.indexOf(needle)
  while (index !== -1) {
    const before = haystack[index - 1]
    const after = haystack[index + needle.length]
    if ((before === undefined || !LETTER.test(before)) && (after === undefined || !LETTER.test(after))) count++
    index = haystack.indexOf(needle, index + 1)
  }
  return count
}

const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const endsWithApostrophe = (text: string) => /['’ʼ]$/.test(text.trim())
const wordCount = (text: string) => text.trim().split(/\s+/).length
/** Lower case without accents, for loose comparisons */
const loose = (text: string) => straight(text).normalize('NFD').replace(/\p{M}/gu, '')

/** Checks that a word form can be blanked out of `text` exactly once. Returns a message, or undefined if fine. */
function blankProblem(text: string, form: string, what: string): string | undefined {
  if (endsWithApostrophe(form)) return `${what}: "${form}" ends with an apostrophe (use a sentence where the word is not elided)`
  const count = countWholeWord(text, form)
  if (count === 0 || blankOut(text, form) === null) return `${what}: "${form}" is not in "${text}" as a whole word`
  if (count > 1) return `${what}: "${form}" appears ${count} times in "${text}" (it must appear once)`
  return undefined
}

/** Checks one finished word. */
export function checkWord(word: Word, language: LanguagePack): Problem[] {
  const problems: Problem[] = []
  const id = typeof word.id === 'string' ? word.id : '(no id)'
  const error = (message: string) => problems.push({ id, severity: 'error', message })
  const warn = (message: string) => problems.push({ id, severity: 'warning', message })

  if (!isText(word.id) || !word.id.startsWith(`${language.code}:`)) error(`id must start with "${language.code}:"`)
  if (!Number.isInteger(word.rank) || word.rank < 1) error('rank must be a whole number from 1')
  if (!isText(word.lemma)) error('lemma is missing')
  if (!PARTS_OF_SPEECH.includes(word.pos)) error(`unknown part of speech "${word.pos}"`)
  if (!(LEVELS as readonly string[]).includes(word.level)) error(`unknown level "${word.level}"`)
  if (typeof word.levelEstimated !== 'boolean') error('levelEstimated must be true or false')
  if (!isText(word.display)) error('display is missing')
  else if (isText(word.lemma) && !loose(word.display).includes(loose(word.lemma).slice(0, Math.max(3, word.lemma.length - 2)))) {
    warn(`display "${word.display}" does not look like the word "${word.lemma}"`)
  }

  // gender: nouns only
  if (word.pos === 'noun') {
    if (!word.gender || !GENDERS.includes(word.gender)) error('nouns need a gender: "m", "f" or "m/f"')
  } else if (word.gender !== undefined) {
    error('only nouns have a gender')
  }

  // meanings
  if (!Array.isArray(word.meanings) || word.meanings.length === 0) error('needs at least one meaning')
  else {
    if (word.meanings.length > 3) error('at most 3 meanings')
    if (!word.meanings.every(isText)) error('every meaning must be some text')
    else {
      const unique = new Set(word.meanings.map((meaning) => meaning.trim().toLowerCase()))
      if (unique.size < word.meanings.length) error('the same meaning is listed twice')
      if (word.meanings[0].length > 40) warn(`the first meaning is long (${word.meanings[0].length} characters): it is used as a multiple-choice option`)
    }
  }

  // example sentence and its cloze form
  if (!isText(word.example)) error('example is missing')
  if (!isText(word.exampleEn)) error('exampleEn is missing')
  if (!isText(word.exampleClozeForm)) error('the cloze form is missing')
  if (isText(word.example) && isText(word.exampleClozeForm)) {
    const problem = blankProblem(word.example, word.exampleClozeForm, 'example')
    if (problem) error(problem)
    const words = wordCount(word.example)
    if (words < 5 || words > 25) warn(`the example has ${words} words (aim for 8 to 20)`)
    if (!/[.!?…»)"]$/.test(word.example.trim())) warn('the example does not end with punctuation')
  }

  // common phrases
  if (!Array.isArray(word.collocations)) error('collocations must be a list')
  else {
    if (word.collocations.length > 3) error('at most 3 phrases')
    if (word.collocations.length === 0 && CONTENT_WORDS.includes(word.pos)) warn('no common phrases (only basic grammar words may have none)')
    const seen = new Set<string>()
    for (const collocation of word.collocations) {
      if (!collocation || !isText(collocation.phrase) || !isText(collocation.en) || !isText(collocation.blank)) {
        error('every phrase needs the phrase, its English and the blank')
        continue
      }
      const problem = blankProblem(collocation.phrase, collocation.blank, 'phrase')
      if (problem) error(problem)
      if (loose(collocation.phrase) === loose(collocation.blank)) warn(`the phrase "${collocation.phrase}" is just the word itself`)
      const key = loose(collocation.phrase)
      if (seen.has(key)) error(`the phrase "${collocation.phrase}" is listed twice`)
      seen.add(key)
    }
  }

  if (word.topic !== undefined && !TOPICS.includes(word.topic)) error(`unknown topic "${word.topic}" (use one of: ${TOPICS.join(', ')})`)
  if (word.notes !== undefined && !isText(word.notes)) error('notes, when given, must be some text')
  if (isText(word.notes) && word.notes.length > 160) warn(`the note is long (${word.notes.length} characters)`)

  return problems
}

/** Share of words whose example is on the history, art and architecture theme (any topic but "everyday"). */
export function themedShare(words: readonly Word[]): number {
  if (words.length === 0) return 1
  return words.filter((word) => word.topic && word.topic !== 'everyday').length / words.length
}

/** Checks a whole word list: every word, plus ids, ranks, repeated sentences and the theme share. */
export function checkWordList(words: readonly Word[], language: LanguagePack, expectedCount = language.wordCount): Problem[] {
  const problems = words.flatMap((word) => checkWord(word, language))
  const list = (message: string, severity: Problem['severity'] = 'error') => problems.push({ id: '(list)', severity, message })

  if (words.length !== expectedCount) list(`${words.length} words, expected ${expectedCount}`)
  const ids = new Map<string, number>()
  const ranks = new Map<number, number>()
  const examples = new Map<string, string>()
  for (const word of words) {
    ids.set(word.id, (ids.get(word.id) ?? 0) + 1)
    ranks.set(word.rank, (ranks.get(word.rank) ?? 0) + 1)
    if (isText(word.example)) {
      const key = loose(word.example)
      const other = examples.get(key)
      if (other) problems.push({ id: word.id, severity: 'warning', message: `same example sentence as ${other}` })
      else examples.set(key, word.id)
    }
  }
  for (const [id, count] of ids) if (count > 1) list(`the id ${id} is used ${count} times`)
  for (const [rank, count] of ranks) if (count > 1) list(`rank ${rank} is used ${count} times`)
  const missingRanks: number[] = []
  for (let rank = 1; rank <= expectedCount; rank++) if (!ranks.has(rank)) missingRanks.push(rank)
  if (missingRanks.length) {
    const shown = missingRanks.slice(0, 10).join(', ')
    list(`${missingRanks.length} ranks have no word: ${shown}${missingRanks.length > 10 ? ', ...' : ''}`)
  }

  const share = themedShare(words)
  if (share < THEMED_TARGET) {
    list(`${Math.round(share * 100)}% of the examples are on the history and art theme (the aim is at least ${THEMED_TARGET * 100}%)`, 'warning')
  }
  return problems
}

/** Prints problems grouped by word, errors first. Returns the number of errors. */
export function printProblems(problems: readonly Problem[], { showWarnings = true } = {}): number {
  const errors = problems.filter((problem) => problem.severity === 'error')
  const warnings = problems.filter((problem) => problem.severity === 'warning')
  for (const problem of errors) console.log(`  ERROR    ${problem.id}: ${problem.message}`)
  if (showWarnings) for (const problem of warnings) console.log(`  warning  ${problem.id}: ${problem.message}`)
  return errors.length
}
