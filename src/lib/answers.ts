/*
  Checking typed answers (spec section 6, "Forgiving typing").

  checkAnswer() compares what the learner typed with the right answer and
  returns a result the UI can render directly. Look at `result.kind`:

    correct  fully right
    accent   right, but the accents differ ("ecole" for "école"): count it correct and show a warning
    almost   one letter off: show the right answer and let the learner pick "I was right" or "Count it wrong"
    gender   the word is right but the article has the wrong gender ("le maison")
    compare  a whole sentence that is not one of the accepted answers: show it next to the
             closest one, word by word, and let the learner pick "Mine was right too" or
             "Count it wrong" (exercises, see grammar/sentenceCheck.ts)
    wrong    anything else

  The checking itself is the same for every language. Articles and spelling
  variants (French "œ" = "oe") come from the language pack.
*/
import type { LanguagePack } from '../languages/types.ts'
import type { Gender } from './types.ts'
import type { WordDiff } from './wordDiff.ts'

export type AnswerResult =
  /** `genderSlips`: a sentence that differs only by a determiner's gender still counts; these are the model's words ("la table") */
  | { kind: 'correct'; expected: string; genderSlips?: string[] }
  /** `diff`: for a sentence, the words whose accents differ */
  | { kind: 'accent'; expected: string; diff?: WordDiff; genderSlips?: string[] }
  | { kind: 'almost'; expected: string }
  | { kind: 'gender'; expected: string; typedArticle: string; correctArticle: string }
  | { kind: 'compare'; expected: string; diff: WordDiff }
  /** `unchanged`: the sentence the learner was given, sent back as it was */
  | { kind: 'wrong'; expected: string; diff?: WordDiff; unchanged?: boolean }

export type CheckOptions = {
  /**
   * Pass the noun's gender when checking a noun in "type the word".
   * `expected` must then be the bare noun without an article ("maison").
   * An article is optional, but if one is typed it must fit the gender.
   */
  gender?: Gender
}

/** True when the result should count as a right answer (an "almost" or a "compare" is up to the learner). */
export function isCorrect(result: AnswerResult): boolean {
  return result.kind === 'correct' || result.kind === 'accent'
}

/**
 * Makes two spellings comparable in any language: lower case, one kind of
 * apostrophe, single spaces and no spaces around the edges.
 */
export function normalise(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[’‘ʼ`´]/g, "'")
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

/** Checks a typed answer against the right one, using `language` for articles and spelling variants. */
export function checkAnswer(
  typed: string,
  expected: string,
  language: LanguagePack,
  options: CheckOptions = {},
): AnswerResult {
  const { gender } = options
  const shownAnswer = gender ? language.withArticle(expected, gender) : expected
  const wrong: AnswerResult = { kind: 'wrong', expected: shownAnswer }

  const comparable = (text: string) => language.foldSpelling(normalise(text))
  const typedNorm = comparable(typed)
  const expectedNorm = comparable(expected)
  if (typedNorm === '') return wrong

  // Plain answers (verbs, cloze words, phrase words): just compare the text.
  if (!gender) {
    const kind = compareWords(typedNorm, expectedNorm)
    return { kind, expected: shownAnswer }
  }

  // Nouns: the article is optional, but must match the gender when typed.
  const { article, rest } = language.splitArticle(typedNorm)
  const wordResult = compareWords(rest, expectedNorm)
  if (wordResult === 'wrong' || wordResult === 'almost') {
    return { kind: wordResult, expected: shownAnswer }
  }
  if (article === null) return { kind: wordResult, expected: shownAnswer }

  const fit = language.checkArticle(article, expected, gender)
  if (fit === 'invalid') return wrong
  if (fit === 'wrong-gender') {
    return { kind: 'gender', expected: shownAnswer, typedArticle: article, correctArticle: language.articleFor(expected, gender) }
  }
  return { kind: wordResult, expected: shownAnswer }
}

/** Best result first. */
const RESULT_ORDER: AnswerResult['kind'][] = ['correct', 'accent', 'almost', 'compare', 'gender', 'wrong']

/**
 * Like checkAnswer, when more than one spelling is accepted ("vacance" and "vacances",
 * "souvenir" and "se souvenir"): the best result wins. `shown` is the answer to show the learner.
 */
export function checkAnswerForms(
  typed: string,
  forms: readonly string[],
  shown: string,
  language: LanguagePack,
  options: CheckOptions = {},
): AnswerResult {
  const results = forms.map((form) => checkAnswer(typed, form, language, options))
  const best = results.sort((x, y) => RESULT_ORDER.indexOf(x.kind) - RESULT_ORDER.indexOf(y.kind))[0]
  return best ? { ...best, expected: shown } : { kind: 'wrong', expected: shown }
}
