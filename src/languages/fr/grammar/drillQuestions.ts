/*
  "Tense in context" questions (GRAMMAR SPEC.md 12): a sentence with one gap, the verb in
  brackets. The right form is the engine's form for the item's person and tense; typed
  answers are checked as strictly as conjugation practice.
*/
import { isCorrect, type AnswerResult } from '../../../lib/answers.ts'
import type { DrillItem, DrillQuestion, DrillSet } from '../../../lib/grammar/types.ts'
import { shuffle, type Rng } from '../../../lib/quiz/random.ts'
import type { Question } from '../../../lib/quiz/types.ts'
import { drillItemId } from '../../codes.ts'
import { acceptedForms, checkConjugation, type ConjugationTarget } from './check.ts'
import { PERSONS, isTenseSlug, verbData, type Person } from './conjugate.ts'

/** The gap and the infinitive after it: "_____ (pleuvoir)". */
export const DRILL_GAP = /_____ \(([^)]*)\)/

/** The item's verb, person and tense for the engine. Undefined when one of them is unknown. */
export function drillTarget(item: DrillItem, tense: string = item.tense): ConjugationTarget | undefined {
  const person = item.person as Person
  if (!PERSONS.includes(person) || !isTenseSlug(tense)) return undefined
  return { verb: verbData(item.verb), tense, person }
}

/** The sentence with the gap filled: "Quand je suis arrivé, il **pleuvait** à verse." */
export function filledSentence(item: DrillItem, form: string): string {
  const starts = item.sentence.startsWith('_____')
  const shown = starts ? form.charAt(0).toUpperCase() + form.slice(1) : form
  return item.sentence.replace(DRILL_GAP, () => `**${shown}**`)
}

export function drillQuestion(set: DrillSet, item: DrillItem, kind: 'choice' | 'type', rng: Rng): DrillQuestion | undefined {
  const target = drillTarget(item)
  const answer = target && acceptedForms(target)[0]
  if (!target || !answer) return undefined
  const wrong = item.others.flatMap((tense) => {
    const other = drillTarget(item, tense)
    return (other && acceptedForms(other)[0]) || []
  })
  const alsoTargets = (item.also ?? []).flatMap((tense) => drillTarget(item, tense) ?? [])
  const alsoForms = alsoTargets.flatMap((other) => acceptedForms(other)[0] ?? [])
  const note = alsoForms.length > 0 ? `${item.why} Also right here: ${alsoForms.join(', ')}.` : item.why

  const base = {
    id: `drill:${set.slug}:${item.id}`,
    wordId: drillItemId('fr', set.slug, item.id),
    answer,
    feedback: { sentence: filledSentence(item, answer), translation: item.en, note },
  }
  const prompt = { text: item.sentence, sentence: true, reveal: item.en }
  const question: Question =
    kind === 'choice'
      ? {
          ...base,
          type: 'drill-choice',
          prompt: { ...prompt, instruction: 'Which form fits?' },
          input: 'choice',
          options: shuffle([answer, ...wrong], rng),
          check: (response): AnswerResult => ({ kind: response === answer ? 'correct' : 'wrong', expected: answer }),
        }
      : {
          ...base,
          type: 'drill-type',
          prompt: { ...prompt, instruction: 'Type the verb in the right tense' },
          input: 'text',
          options: [],
          // The learner may type the pronoun too; show the bare form, as the sentence has it.
          check: (typed): AnswerResult => {
            const result = checkConjugation(typed, target)
            if (!isCorrect(result)) {
              for (const other of alsoTargets) {
                const alternative = checkConjugation(typed, other)
                if (isCorrect(alternative)) return { ...alternative, expected: answer }
              }
            }
            return { ...result, expected: answer }
          },
        }

  const text = filledSentence(item, answer).replaceAll('**', '')
  return { question, missed: { text, detail: `Tense in context · ${set.title}`, to: `/grammar/drills/${set.slug}` } }
}
