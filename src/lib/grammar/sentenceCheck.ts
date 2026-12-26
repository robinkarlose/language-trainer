/*
  Checking a whole typed sentence against the accepted answers of an exercise. In order:

    the same as an accepted answer (sentenceKey)        correct
    the sentence the learner was given, unchanged       wrong (a fix item's mistake is still there)
    the same once accents are ignored                   accent: right, mind the accents (unless an
                                                        accent there is grammar: a / à, parle / parlé)
    the same but for a word's gender (la / le, celle)   correct, with a note naming the word
    both of the last two                                accent, with the note
    anything else                                       compare: shown next to the closest answer,
                                                        word by word; the learner decides

  The learner picks up genders by feel and must never lose a point for one, so the language's
  gender swaps (SentenceRules: determiners, and pronouns that stand for a noun) are forgiven.
  Everything else, adjective endings included, is up to the learner.
*/
import { stripAccents, type AnswerResult } from '../answers.ts'
import { closestAnswer, sentenceTokens, wordDiff, type Token } from '../wordDiff.ts'
import { sentenceKey } from './text.ts'
import type { SentenceRules } from './types.ts'

type Fold = (text: string) => string
const keep: Fold = (text) => text

type Word = { text: string; key: string }

/** A swap's form as words are compared: "de l'" gives ["de", "l'"]. */
const formKeys = (form: string, fold: Fold) => sentenceTokens(form).map((token) => fold(token.key))

/** The words of a sentence, with the swaps' forms of several words ("de la") joined into one. */
function words(sentence: string, rules: SentenceRules, fold: Fold): Word[] {
  const tokens = sentenceTokens(sentence).filter((token) => token.key)
  const joined = rules.genderSwaps
    .flatMap((swap) => swap.forms.map((form) => formKeys(form, fold)))
    .filter((keys) => keys.length > 1)
    .sort((a, b) => b.length - a.length)
  const result: Word[] = []
  for (let index = 0; index < tokens.length; ) {
    const keys = joined.find((form) => form.every((key, offset) => tokens[index + offset] && fold(tokens[index + offset].key) === key))
    const taken: Token[] = tokens.slice(index, index + (keys?.length ?? 1))
    result.push({
      text: taken.map((token, offset) => (offset === 0 ? token.text : `${token.space}${token.text}`)).join(''),
      key: taken.map((token) => fold(token.key)).join(' '),
    })
    index += taken.length
  }
  return result
}

/** The model's words where a gender swap happened, for the note: "la table", "l'hôtel", a pronoun alone ("celle"). */
function slipPhrase(model: readonly Word[], index: number, alone: boolean): string {
  const word = model[index].text
  const next = alone ? undefined : model[index + 1]?.text
  const phrase = next === undefined ? word : `${word}${/['’]$/.test(word) ? '' : ' '}${next}`
  const plain = phrase.replace(/[«»“”„"‘,.!?;:…()]/g, '').replace(/\s+/g, ' ').trim()
  return plain.charAt(0).toLowerCase() + plain.slice(1)
}

/**
 * The model's words that `typed` has with the other gender, when that is the only difference.
 * [] for the same sentence; undefined when anything else differs.
 */
export function genderSlips(typed: string, model: string, rules: SentenceRules, fold: Fold = keep): string[] | undefined {
  const a = words(typed, rules, fold)
  const b = words(model, rules, fold)
  if (a.length !== b.length) return undefined
  // Each swap with its forms as the words are compared
  const swaps = rules.genderSwaps.map((swap) => ({ swap, keys: swap.forms.map((form) => formKeys(form, fold).join(' ')) }))
  const slips: string[] = []
  for (let index = 0; index < b.length; index++) {
    if (a[index].key === b[index].key) continue
    const swap = swaps.find(({ keys }) => keys.includes(b[index].key) && keys.includes(a[index].key))?.swap
    if (!swap) return undefined
    // After je, il, ne... French le and la are object pronouns: "je la vois" is not "je le vois".
    const before = b[index - 1]?.key
    if (before !== undefined && swap.notAfter?.some((word) => fold(word) === before)) return undefined
    slips.push(slipPhrase(b, index, swap.pronoun === true))
  }
  return slips
}

export type SentenceCheck = {
  rules: SentenceRules
  /** The sentence the learner was given (a fix item's wrong sentence): sent back unchanged, it is simply wrong */
  given?: string
}

/** The words of two sentences paired by a longest common subsequence of their accent-free forms. */
function pairedWords(typed: string, model: string): [string, string][] {
  const a = sentenceTokens(typed).map((token) => token.key).filter(Boolean)
  const b = sentenceTokens(model).map((token) => token.key).filter(Boolean)
  const plainA = a.map(stripAccents)
  const plainB = b.map(stripAccents)
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i]![j] = plainA[i] === plainB[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
    }
  }
  const pairs: [string, string][] = []
  for (let i = 0, j = 0; i < a.length && j < b.length; ) {
    if (plainA[i] === plainB[j]) {
      pairs.push([a[i]!, b[j]!])
      i++
      j++
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++
    else j++
  }
  return pairs
}

/** True when the sentences have a word that differs only in an accent that is grammar (SentenceRules.accentMatters). */
function accentIsGrammar(typed: string, model: string, rules: SentenceRules): boolean {
  const matters = rules.accentMatters
  if (!matters) return false
  return pairedWords(typed, model).some(([a, b]) => a !== b && matters(a.toLowerCase(), b.toLowerCase()))
}

/** `accepted`: the model answer first, then the others that are just as right. */
export function checkSentence(typed: string, accepted: readonly string[], { rules, given }: SentenceCheck): AnswerResult {
  const model = accepted[0]
  const key = sentenceKey(typed)
  if (key === '') return { kind: 'wrong', expected: model }

  const exact = accepted.find((answer) => sentenceKey(answer) === key)
  if (exact !== undefined) return { kind: 'correct', expected: exact }
  if (given !== undefined && sentenceKey(given) === key) {
    return { kind: 'wrong', expected: model, unchanged: true, diff: wordDiff(typed, model) }
  }

  const plain = stripAccents(key)
  const accents = accepted.find((answer) => stripAccents(sentenceKey(answer)) === plain && !accentIsGrammar(typed, answer, rules))
  if (accents !== undefined) return { kind: 'accent', expected: accents, diff: wordDiff(typed, accents) }

  for (const fold of [keep, stripAccents]) {
    for (const answer of accepted) {
      const slips = genderSlips(typed, answer, rules, fold)
      if (!slips || slips.length === 0) continue
      if (fold !== keep && accentIsGrammar(typed, answer, rules)) continue
      return fold === keep
        ? { kind: 'correct', expected: answer, genderSlips: slips }
        : { kind: 'accent', expected: answer, genderSlips: slips, diff: wordDiff(typed, answer) }
    }
  }

  const closest = closestAnswer(typed, accepted)
  return { kind: 'compare', expected: closest, diff: wordDiff(typed, closest) }
}
