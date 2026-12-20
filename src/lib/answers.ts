/*
  Checking typed answers (spec section 6, "Forgiving typing").

  checkAnswer() compares what the learner typed with the right answer and
  returns a result the UI can render directly. Look at `result.kind`:

    correct  fully right
    accent   right, but the accents differ ("ecole" for "école"): count it correct and show a warning
    almost   one letter off: show the right answer and let the learner pick "I was right" or "Count it wrong"
    gender   the word is right but the article has the wrong gender ("le maison")
    wrong    anything else
*/
import type { Gender } from './types.ts'

export type AnswerResult =
  | { kind: 'correct'; expected: string }
  | { kind: 'accent'; expected: string }
  | { kind: 'almost'; expected: string }
  | { kind: 'gender'; expected: string; typedArticle: string; correctArticle: string }
  | { kind: 'wrong'; expected: string }

export type CheckOptions = {
  /**
   * Pass the noun's gender when checking a noun in "type the word".
   * `expected` must then be the bare noun without an article ("maison").
   * An article is optional, but if one is typed it must fit the gender.
   */
  gender?: Gender
}

/** True when the result should count as a right answer (an "almost" is up to the learner). */
export function isCorrect(result: AnswerResult): boolean {
  return result.kind === 'correct' || result.kind === 'accent'
}

/**
 * Makes two spellings comparable: lower case, one kind of apostrophe,
 * "oe" instead of "œ", single spaces and no spaces around the edges.
 */
export function normalise(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/\s+/g, ' ')
    .replace(/' /g, "'")
    .trim()
}

/** Removes accents: "école" becomes "ecole", "ça" becomes "ca". */
export function stripAccents(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC')
}

/** True when a and b differ by one wrong, missing or extra letter, or two swapped neighbours. */
export function isOneLetterOff(a: string, b: string): boolean {
  if (a === b) return false
  if (Math.abs(a.length - b.length) > 1) return false

  if (a.length === b.length) {
    const wrongPlaces: number[] = []
    for (let i = 0; i < a.length; i++) {
      if (a[i] !== b[i]) wrongPlaces.push(i)
      if (wrongPlaces.length > 2) return false
    }
    if (wrongPlaces.length === 1) return true
    // Two neighbouring letters swapped, like "frnace"
    const [first, second] = wrongPlaces
    return second === first + 1 && a[first] === b[second] && a[second] === b[first]
  }

  // One string is one letter longer: removing one letter from it must give the other.
  const [longer, shorter] = a.length > b.length ? [a, b] : [b, a]
  let i = 0
  while (i < shorter.length && longer[i] === shorter[i]) i++
  return longer.slice(i + 1) === shorter.slice(i)
}

/** Compares two words (no articles). Returns how close the typed one is. */
function compareWords(typed: string, expected: string): 'correct' | 'accent' | 'almost' | 'wrong' {
  if (typed === expected) return 'correct'
  const typedPlain = stripAccents(typed)
  const expectedPlain = stripAccents(expected)
  if (typedPlain === expectedPlain) return 'accent'
  // Very short words are too easy to hit by accident, so only longer words get "almost".
  if (expectedPlain.length >= 4 && isOneLetterOff(typedPlain, expectedPlain)) return 'almost'
  return 'wrong'
}

const VOWEL_START = /^[aeiouyàâäéèêëîïôöùûü]|^h/

/** The article that goes with a noun: "le", "la", "l'" (before a vowel or h), or "le/la" for m/f nouns. */
export function articleFor(noun: string, gender: Gender): string {
  const word = normalise(noun)
  if (gender === 'm/f') return VOWEL_START.test(word) ? "l'" : 'le/la'
  if (VOWEL_START.test(word)) return "l'"
  return gender === 'm' ? 'le' : 'la'
}

/** "la" + "maison" becomes "la maison"; "l'" + "arbre" becomes "l'arbre". */
export function withArticle(noun: string, gender: Gender): string {
  const article = articleFor(noun, gender)
  return article.endsWith("'") ? `${article}${noun}` : `${article} ${noun}`
}

/** Splits "la maison" into { article: "la", rest: "maison" }. No article gives article: null. */
function splitArticle(text: string): { article: string | null; rest: string } {
  const elided = /^l'(.+)$/.exec(text)
  if (elided) return { article: "l'", rest: elided[1] }
  const spaced = /^(le|la|les|un|une) (.+)$/.exec(text)
  if (spaced) return { article: spaced[1], rest: spaced[2] }
  return { article: null, rest: text }
}

/** Which gender an article belongs to. null means it fits any noun (l', les). */
function articleGender(article: string): 'm' | 'f' | null {
  if (article === 'le' || article === 'un') return 'm'
  if (article === 'la' || article === 'une') return 'f'
  return null
}

export function checkAnswer(typed: string, expected: string, options: CheckOptions = {}): AnswerResult {
  const { gender } = options
  const shownAnswer = gender ? withArticle(expected, gender) : expected
  const wrong: AnswerResult = { kind: 'wrong', expected: shownAnswer }

  const typedNorm = normalise(typed)
  const expectedNorm = normalise(expected)
  if (typedNorm === '') return wrong

  // Plain answers (verbs, cloze words, phrase words): just compare the text.
  if (!gender) {
    const kind = compareWords(typedNorm, expectedNorm)
    return { kind, expected: shownAnswer }
  }

  // Nouns: the article is optional, but must match the gender when typed.
  const { article, rest } = splitArticle(typedNorm)
  const wordResult = compareWords(rest, expectedNorm)
  if (wordResult === 'wrong' || wordResult === 'almost') {
    return { kind: wordResult, expected: shownAnswer }
  }
  if (article === null) return { kind: wordResult, expected: shownAnswer }

  // "l'" only goes before a vowel or h
  if (article === "l'" && !VOWEL_START.test(expectedNorm)) return wrong

  const typedGender = articleGender(article)
  if (typedGender !== null && gender !== 'm/f' && typedGender !== gender) {
    return { kind: 'gender', expected: shownAnswer, typedArticle: article, correctArticle: articleFor(expected, gender) }
  }
  return { kind: wordResult, expected: shownAnswer }
}
