/*
  French conjugation practice (GRAMMAR SPEC.md 9): which verbs and tenses can be practised,
  and the three question types built from the engine.
*/
import type { AnswerResult } from '../../../lib/answers.ts'
import type { ConjugationItem, PracticeInfo, PracticeKind, PracticeQuestion } from '../../../lib/grammar/types.ts'
import { BLANK } from '../../../lib/quiz/blank.ts'
import { pickOne, shuffle, type Rng } from '../../../lib/quiz/random.ts'
import type { Question, QuestionPrompt } from '../../../lib/quiz/types.ts'
import { conjugationId } from '../../codes.ts'
import { french } from '../../fr.ts'
import { acceptedForms, checkConjugation, formsOf, shownForm, type ConjugationTarget } from './check.ts'
import { PERSONS, TENSE_SLUGS, isTenseSlug, type Person, type TenseSlug } from './conjugate.ts'
import { TENSES } from './tenses.ts'
import { TOP_50, VERBS, findVerb, type VerbData } from './verbs.ts'

const OPTION_COUNT = 4
const PREFIX = 'fr:conj:'

const tenseInfo = new Map(TENSES.map((tense) => [tense.slug, tense]))
const tenseName = (slug: TenseSlug) => tenseInfo.get(slug)?.name ?? slug

/** Formal and literary tenses are only recognised. So is the infinitive: it is the verb itself. */
export function isScheduled(tense: string): boolean {
  return tenseInfo.get(tense)?.tag === 'everyday' && tense !== 'infinitif-present'
}

const comparable = (text: string) => french.foldSpelling(text.toLowerCase())

/** The persons that exist for the verb in this tense; [null] for a tense with one form. */
function targets(verb: VerbData, tense: TenseSlug): ConjugationTarget[] {
  const result = formsOf(verb, tense)
  if (result.kind === 'single') return result.forms ? [{ verb, tense, person: null }] : []
  return PERSONS.filter((person) => result.forms[person]).map((person) => ({ verb, tense, person }))
}

/** A random person, il/elle and ils/elles counting once each pair. */
function pickTarget(all: ConjugationTarget[], rng: Rng): ConjugationTarget {
  const slot = (person: Person | null) => (person === 'elle' ? 'il' : person === 'elles' ? 'ils' : person)
  const chosen = pickOne([...new Set(all.map((target) => slot(target.person)))], rng)
  return pickOne(all.filter((target) => slot(target.person) === chosen), rng)
}

const isImperative = (tense: TenseSlug) => tense === 'imperatif-present' || tense === 'imperatif-passe'

/** What goes before the form in the sentence: "nous ", "j'", "qu'il ", "". */
function prefixOf(target: ConjugationTarget): string {
  const [form = ''] = acceptedForms(target)
  const full = shownForm(target)
  return full.slice(0, full.length - form.length)
}

/**
 * Four forms, all spelled differently: the answer, the same person in other tenses and
 * other persons of the same tense. Forms that would fit another pronoun in front of the
 * blank ("j'" or "je ") are used only when there are not enough that fit this one.
 */
function formOptions(target: ConjugationTarget, rng: Rng): string[] {
  const { verb, tense, person } = target
  const [answer] = acceptedForms(target)
  const taken = new Set(acceptedForms(target).map(comparable))
  const elided = (form: string) => /^[aàâeéèêiîoôuûh]/i.test(form)
  const fits = (form: string) => person !== 'je' || tense.startsWith('subjonctif') || elided(form) === elided(answer)

  const otherTenses = TENSE_SLUGS.filter((slug) => slug !== tense && isScheduled(slug)).flatMap((slug) => {
    const result = formsOf(verb, slug)
    // A one-form tense is compared with the other one-form tenses and everyday persons.
    if (result.kind === 'single') return person ? [] : (result.forms?.slice(0, 1) ?? [])
    // Impersonal verbs only have "il".
    const forms = result.forms[person ?? pickOne(PERSONS, rng)] ?? result.forms.il
    return forms ? [forms[0]] : []
  })
  const otherPersons = targets(verb, tense)
    .filter((other) => other.person !== person)
    .map((other) => acceptedForms(other)[0])

  const options: string[] = []
  const take = (pool: string[], count: number) => {
    for (const form of shuffle(pool, rng)) {
      if (options.length >= count) return
      if (taken.has(comparable(form))) continue
      taken.add(comparable(form))
      options.push(form)
    }
  }
  take(otherTenses.filter(fits), 2)
  take(otherPersons.filter(fits), OPTION_COUNT - 1)
  take(otherTenses.filter(fits), OPTION_COUNT - 1)
  take([...otherTenses, ...otherPersons], OPTION_COUNT - 1)
  // A one-form tense of a verb with few forms (falloir).
  take([verb.infinitive], OPTION_COUNT - 1)
  return shuffle([answer, ...options], rng)
}

/**
 * True when `shown` can also be read as this tense. "je parle" is présent and subjonctif
 * ("que" is ignored). A form shown without a pronoun is compared with the bare forms.
 */
function reads(verb: VerbData, tense: TenseSlug, shown: string, bare: boolean): boolean {
  const noQue = (text: string) => comparable(text).replace(/^(que |qu')/, '')
  return targets(verb, tense).some((other) =>
    acceptedForms(other).some((form) => {
      const full = other.person && !bare ? shownForm(other).slice(0, -acceptedForms(other)[0].length) + form : form
      return noQue(full) === noQue(shown)
    }),
  )
}

/** The names of the right tense and three that the form cannot be. */
function tenseOptions(target: ConjugationTarget, shown: string, rng: Rng): string[] {
  const { verb, tense } = target
  const bare = target.person === null || isImperative(tense)
  const subjunctive = tense.startsWith('subjonctif')
  const others = shuffle(
    TENSE_SLUGS.filter((slug) => slug !== tense && !reads(verb, slug, shown, bare)),
    rng,
  )
  // Near ones first: a subjunctive among subjunctives (they all show "que"), the rest apart.
  const rank = (slug: TenseSlug) =>
    (slug.startsWith('subjonctif') === subjunctive ? 0 : 2) + (isScheduled(slug) ? 0 : 1)
  const chosen = others.sort((a, b) => rank(a) - rank(b)).slice(0, OPTION_COUNT + 2)
  return shuffle([tenseName(tense), ...shuffle(chosen, rng).slice(0, OPTION_COUNT - 1).map(tenseName)], rng)
}

const checkChoice = (answer: string) => (response: string): AnswerResult => ({
  kind: response === answer ? 'correct' : 'wrong',
  expected: answer,
})

function buildQuestion(item: ConjugationItem, kind: PracticeKind, rng: Rng): PracticeQuestion | undefined {
  const verb = findVerb(item.verbId)
  if (!verb || !isTenseSlug(item.tense)) return undefined
  const all = targets(verb, item.tense)
  if (all.length === 0) return undefined
  const target = pickTarget(all, rng)
  const { tense, person } = target
  const id = conjugationId('fr', verb.id, tense)
  const shown = shownForm(target)
  const about = `${verb.infinitive} · ${verb.meaning}`

  const base = { id: `conj:${verb.id}:${tense}:${person ?? ''}`, wordId: id }
  const missed = { verb: verb.infinitive, tense: tenseName(tense), form: shown, to: `/grammar/verbs/${verb.id}` }
  const wrap = (question: Question): PracticeQuestion => ({ question, missed })

  if (kind === 'tense') {
    const answer = tenseName(tense)
    const text = isImperative(tense) ? `${shown} !` : shown
    return wrap({
      ...base,
      type: 'conj-tense',
      prompt: { instruction: 'Which tense is this?', text, hint: about },
      input: 'choice',
      options: tenseOptions(target, shown, rng),
      answer,
      check: checkChoice(answer),
    })
  }

  const [answer] = acceptedForms(target)
  const imperative = isImperative(tense)
  const hint = [about, tenseName(tense).toLowerCase(), imperative ? person : undefined].filter(Boolean).join(' · ')
  const prompt: QuestionPrompt = {
    instruction: kind === 'choice' ? 'Pick the form' : 'Type the form',
    text: `${prefixOf(target)}${BLANK}${imperative ? ' !' : ''}`,
    hint,
  }
  if (kind === 'choice') {
    return wrap({
      ...base,
      type: 'conj-choice',
      prompt,
      input: 'choice',
      options: formOptions(target, rng),
      answer,
      check: checkChoice(answer),
    })
  }
  return wrap({
    ...base,
    type: 'conj-type',
    prompt,
    input: 'text',
    options: [],
    answer,
    // The learner may type the pronoun too; show the bare form, as the sentence has it.
    check: (typed) => ({ ...checkConjugation(typed, target), expected: answer }),
  })
}

const groupVerbs = (group: 1 | 2) => VERBS.filter((verb) => verb.group === group).map((verb) => verb.id)

export const practice: PracticeInfo = {
  defaultTenses: TENSES.filter((tense) => tense.top4).map((tense) => tense.slug),
  verbSets: [
    { id: 'top50', label: 'Top 50', verbIds: TOP_50 },
    { id: 'group-1', label: 'Group 1', verbIds: groupVerbs(1) },
    { id: 'group-2', label: 'Group 2', verbIds: groupVerbs(2) },
    // Group 3's regular -re verbs: the ones with no forms of their own.
    { id: 'group-3', label: 'Group 3 regular -re', verbIds: VERBS.filter((verb) => verb.group === 3 && !verb.parts).map((verb) => verb.id) },
  ],
  itemId: (verbId, tense) => conjugationId('fr', verbId, tense),
  parseItem(id) {
    if (!id.startsWith(PREFIX)) return undefined
    const [verbId, tense, ...rest] = id.slice(PREFIX.length).split(':')
    if (rest.length > 0 || !tense || !isTenseSlug(tense) || !findVerb(verbId)) return undefined
    return { verbId, tense }
  },
  isScheduled,
  exists(item) {
    const verb = findVerb(item.verbId)
    return verb !== undefined && isTenseSlug(item.tense) && targets(verb, item.tense).length > 0
  },
  question: buildQuestion,
}
