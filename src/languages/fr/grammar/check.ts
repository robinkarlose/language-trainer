/*
  Checking a typed conjugation (GRAMMAR SPEC.md 9.3). Stricter than the word checker: in
  conjugation a missing accent or one wrong letter is usually the mistake itself, so there
  is no "almost".

    correct  any accepted spelling, with or without the pronoun, ignoring case, extra
             spaces and œ/oe
    accent   only accents differ, and no mistyped word is itself a real form
             ("j'ai prefere"; but "j'ai parle" and "il eut fini" for "il eût fini" are wrong)
    wrong    anything else

  Agreement with être is already in the engine's forms: je, tu, nous and vous list every
  agreement the person can have, il, elle, ils and elles only the right one.
*/
import { normalise, stripAccents, type AnswerResult } from '../../../lib/answers.ts'
import { french } from '../../fr.ts'
import { TENSE_SLUGS, conjugate, withPronoun, type Conjugation, type Person, type TenseSlug } from './conjugate.ts'
import type { VerbData } from './verbs.ts'

export type ConjugationTarget = {
  verb: VerbData
  tense: TenseSlug
  /** null for the tenses with one form (participles, infinitives, gérondif) */
  person: Person | null
}

const conjugations = new Map<string, Conjugation>()

/** conjugate(), kept: building one question looks at the same forms many times. */
export function formsOf(verb: VerbData, tense: TenseSlug): Conjugation {
  const key = `${verb.id}:${tense}`
  let result = conjugations.get(key)
  if (!result) conjugations.set(key, (result = conjugate(verb, tense)))
  return result
}

/** Every accepted spelling of the form asked for, without pronoun, the one to show first. */
export function acceptedForms({ verb, tense, person }: ConjugationTarget): string[] {
  const result = formsOf(verb, tense)
  if (result.kind === 'single') return result.forms ?? []
  return (person && result.forms[person]) || []
}

/** The form to show as the answer, with its pronoun: "que j'aie reçu". */
export function shownForm(target: ConjugationTarget): string {
  const [first = ''] = acceptedForms(target)
  return target.person ? withPronoun(target.person, first, target.tense, target.verb) : first
}

const comparable = (text: string) => french.foldSpelling(normalise(text))
const wordsOf = (text: string) => text.split(/[\s'-]+/).filter(Boolean)

/** What may be typed: each form alone, with its pronoun, and a subjunctive also without "que". */
function candidates(target: ConjugationTarget): string[] {
  const forms = acceptedForms(target)
  const { person, tense, verb } = target
  if (!person) return forms.map(comparable)
  return forms.flatMap((form) => {
    const full = withPronoun(person, form, tense, verb)
    return [form, full, full.replace(/^(que |qu')/, '')].map(comparable)
  })
}

const knownWords = new Map<string, Set<string>>()

/** Every word that appears in some form of the verb. */
function wordsOfVerb(verb: VerbData | string): Set<string> {
  const key = typeof verb === 'string' ? verb : verb.id
  let words = knownWords.get(key)
  if (!words) {
    words = new Set()
    for (const tense of TENSE_SLUGS) {
      const result = conjugate(verb, tense)
      const lists = result.kind === 'single' ? [result.forms] : Object.values(result.forms)
      for (const forms of lists) {
        for (const form of forms ?? []) for (const word of wordsOf(comparable(form))) words.add(word)
      }
    }
    knownWords.set(key, words)
  }
  return words
}

/** The verbs that build compound tenses and constructions: their forms are real words too. */
const HELPERS = ['avoir', 'être', 'aller', 'venir']

export function checkConjugation(typed: string, target: ConjugationTarget): AnswerResult {
  const expected = shownForm(target)
  const text = comparable(typed)
  const accepted = candidates(target)
  if (accepted.includes(text)) return { kind: 'correct', expected }

  const isRealWord = (word: string) =>
    wordsOfVerb(target.verb).has(word) || HELPERS.some((helper) => wordsOfVerb(helper).has(word))
  const typedWords = wordsOf(text)
  const onlyAccents = accepted.some((candidate) => {
    if (stripAccents(candidate) !== stripAccents(text)) return false
    const rightWords = wordsOf(candidate)
    return typedWords.every((word, index) => word === rightWords[index] || !isRealWord(word))
  })
  return { kind: onlyAccents ? 'accent' : 'wrong', expected }
}
