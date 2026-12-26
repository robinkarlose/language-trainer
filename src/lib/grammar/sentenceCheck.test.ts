import { describe, expect, it } from 'vitest'
import { isCorrect, type AnswerResult } from '../answers.ts'
import { checkSentence, genderSlips } from './sentenceCheck.ts'
import type { SentenceRules } from './types.ts'

/** A few swaps, as a language pack would give them (the French ones are tested with the French pack). */
const rules: SentenceRules = {
  genderSwaps: [
    { forms: ['le', 'la', "l'"], notAfter: ['je', 'ne'] },
    { forms: ['un', 'une'] },
    { forms: ['du', 'de la', "de l'"] },
    { forms: ['au', 'à la'] },
  ],
}

const check = (typed: string, accepted: string[], given?: string) => checkSentence(typed, accepted, { rules, given })
const marked = (result: AnswerResult) =>
  'diff' in result && result.diff
    ? { typed: result.diff.typed.filter((part) => part.changed).map((part) => part.text), model: result.diff.model.filter((part) => part.changed).map((part) => part.text) }
    : undefined

describe('checking a sentence', () => {
  const accepted = ['Elle a finalement décidé de vendre sa voiture.', 'Elle a enfin décidé de vendre sa voiture.']

  it('accepts the model or another accepted answer, as sentenceKey compares them', () => {
    expect(check('elle a finalement décidé de vendre sa voiture', accepted)).toEqual({ kind: 'correct', expected: accepted[0] })
    expect(check('  Elle a enfin décidé de vendre sa voiture !', accepted)).toEqual({ kind: 'correct', expected: accepted[1] })
    expect(check('Elle a, enfin, décidé de vendre sa voiture.', accepted).kind).toBe('correct')
  })

  it('counts a sentence right but for its accents as right, marking those words', () => {
    const result = check('Elle a finalement decide de vendre sa voiture.', accepted)
    expect(result.kind).toBe('accent')
    expect(isCorrect(result)).toBe(true)
    expect(result.expected).toBe(accepted[0])
    expect(marked(result)).toEqual({ typed: ['decide'], model: ['décidé'] })
  })

  it('forgives a determiner with the other gender, naming the model’s words', () => {
    const result = check('Il mange la pain au boulangerie.', ['Il mange le pain à la boulangerie.'])
    expect(result).toEqual({ kind: 'correct', expected: 'Il mange le pain à la boulangerie.', genderSlips: ['le pain', 'à la boulangerie'] })
    expect(check('Je veux de la riz.', ['Je veux du riz.'])).toMatchObject({ kind: 'correct', genderSlips: ['du riz'] })
    expect(check('Je veux du eau.', ["Je veux de l'eau."])).toMatchObject({ kind: 'correct', genderSlips: ["de l'eau"] })
    expect(check('Je cherche la hôtel.', ["Je cherche l'hôtel."])).toMatchObject({ kind: 'correct', genderSlips: ["l'hôtel"] })
    expect(check('Une homme est venu.', ['Un homme est venu.'])).toMatchObject({ kind: 'correct', genderSlips: ['un homme'] })
  })

  it('forgives a gender slip in any accepted answer', () => {
    expect(check('Elle a enfin vendu la vélo.', ['Elle a finalement vendu son vélo.', 'Elle a enfin vendu le vélo.'])).toMatchObject({
      kind: 'correct',
      expected: 'Elle a enfin vendu le vélo.',
      genderSlips: ['le vélo'],
    })
  })

  it('gives the accent warning and the gender note together', () => {
    const result = check('Il a mange la gateau.', ['Il a mangé le gâteau.'])
    expect(result).toMatchObject({ kind: 'accent', genderSlips: ['le gâteau'] })
    expect(marked(result)).toEqual({ typed: ['mange', 'la', 'gateau.'], model: ['mangé', 'le', 'gâteau.'] })
  })

  it('does not forgive an object pronoun (after je, ne...), or other gender endings', () => {
    expect(check('Je le vois.', ['Je la vois.']).kind).toBe('compare')
    expect(check('Il ne le connaît pas.', ['Il ne la connaît pas.']).kind).toBe('compare')
    expect(check('Un beau maison.', ['Une belle maison.']).kind).toBe('compare')
  })

  it('does not forgive a swap with a word that is not a determiner of the same group', () => {
    expect(check('Il mange un pain.', ['Il mange le pain.']).kind).toBe('compare')
    expect(check('Je viens de le marché.', ['Je viens du marché.']).kind).toBe('compare')
  })

  it('shows anything else next to the closest answer, for the learner to decide', () => {
    const result = check('Elle a enfin décidé vendre sa voiture.', accepted)
    expect(result.kind).toBe('compare')
    expect(isCorrect(result)).toBe(false)
    expect(result.expected).toBe(accepted[1])
    expect(marked(result)).toEqual({ typed: [], model: ['de'] })
  })

  it('counts the sentence it was given, unchanged, simply wrong', () => {
    const wrong = "J'ai commencé de apprendre le piano."
    const right = "J'ai commencé à apprendre le piano."
    const result = check(wrong, [right], wrong)
    expect(result).toMatchObject({ kind: 'wrong', expected: right, unchanged: true })
    expect(marked(result)).toEqual({ typed: ['de'], model: ['à'] })
    expect(check(right, [right], wrong).kind).toBe('correct')
  })

  it('counts nothing typed as wrong', () => {
    expect(check('  ', accepted)).toEqual({ kind: 'wrong', expected: accepted[0] })
  })
})

describe('gender slips', () => {
  it('lists none for the same sentence and fails on any other difference', () => {
    expect(genderSlips('Le chat dort.', 'le chat dort', rules)).toEqual([])
    expect(genderSlips('La chat dort bien.', 'Le chat dort.', rules)).toBeUndefined()
  })

  it('names the model’s words without punctuation, in lower case', () => {
    expect(genderSlips('« La chat », dit-il.', '« Le chat », dit-il.', rules)).toEqual(['le chat'])
  })

  it('lets a determiner open the sentence (no word before it)', () => {
    expect(genderSlips('La garçon court.', 'Le garçon court.', rules)).toEqual(['le garçon'])
  })
})
