import { describe, expect, it } from 'vitest'
import { french } from '../languages/fr.ts'
import { checkAnswer, isCorrect, isOneLetterOff, normalise } from './answers.ts'
import type { CheckOptions } from './answers.ts'

/** The checking is the same for every language; these tests use the French pack. */
const check = (typed: string, expected: string, options?: CheckOptions) => checkAnswer(typed, expected, french, options)

describe('normalise', () => {
  it('ignores case, outer spaces, repeated spaces and apostrophe style', () => {
    expect(normalise('  Le   Cœur ')).toBe('le cœur')
    expect(normalise('L’arbre')).toBe("l'arbre")
    expect(normalise("l' arbre")).toBe("l'arbre")
  })
})

describe('isOneLetterOff', () => {
  it('detects one wrong, missing, extra or swapped letter', () => {
    expect(isOneLetterOff('maison', 'maisen')).toBe(true)
    expect(isOneLetterOff('maison', 'maiso')).toBe(true)
    expect(isOneLetterOff('maison', 'maisson')).toBe(true)
    expect(isOneLetterOff('france', 'frnace')).toBe(true)
    expect(isOneLetterOff('maison', 'maison')).toBe(false)
    expect(isOneLetterOff('maison', 'masion!!')).toBe(false)
  })
})

describe('checkAnswer (plain words)', () => {
  it('accepts the exact answer, ignoring case and spaces', () => {
    expect(check('  PRENDRE ', 'prendre').kind).toBe('correct')
  })
  it('treats missing accents as correct with a warning', () => {
    const result = check('ecole', 'école')
    expect(result.kind).toBe('accent')
    expect(isCorrect(result)).toBe(true)
  })
  it('treats a one-letter typo as almost, with the right answer attached', () => {
    const result = check('prandre', 'prendre')
    expect(result).toEqual({ kind: 'almost', expected: 'prendre' })
    expect(isCorrect(result)).toBe(false)
  })
  it('does not offer almost for very short words', () => {
    expect(check('mar', 'mer').kind).toBe('wrong')
  })
  it('marks other answers and empty answers wrong', () => {
    expect(check('manger', 'prendre').kind).toBe('wrong')
    expect(check('   ', 'prendre').kind).toBe('wrong')
  })
  it('treats ’ and \' alike, and the language’s spelling variants (French œ and oe) alike', () => {
    expect(check('aujourd’hui', "aujourd'hui").kind).toBe('correct')
    expect(check('coeur', 'cœur').kind).toBe('correct')
    expect(check('cœur', 'coeur').kind).toBe('correct')
  })
})

describe('checkAnswer (nouns)', () => {
  it('accepts with or without the right article', () => {
    expect(check('maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(check('la maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(check('une maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(check("l’arbre", 'arbre', { gender: 'm' }).kind).toBe('correct')
    expect(check("l'oeil", 'œil', { gender: 'm' }).kind).toBe('correct')
  })
  it('reports a wrong-gender article as a gender mistake', () => {
    expect(check('le maison', 'maison', { gender: 'f' })).toEqual({
      kind: 'gender',
      expected: 'la maison',
      typedArticle: 'le',
      correctArticle: 'la',
    })
    expect(check('une livre', 'livre', { gender: 'm' }).kind).toBe('gender')
  })
  it('accepts either article for m/f nouns', () => {
    expect(check('le collègue', 'collègue', { gender: 'm/f' }).kind).toBe('correct')
    expect(check('la collègue', 'collègue', { gender: 'm/f' }).kind).toBe('correct')
  })
  it('rejects l\' before a consonant', () => {
    expect(check("l'maison", 'maison', { gender: 'f' }).kind).toBe('wrong')
  })
  it('keeps accent and almost results with an article', () => {
    expect(check('la ecole', 'école', { gender: 'f' }).kind).toBe('accent')
    expect(check('la maisen', 'maison', { gender: 'f' }).kind).toBe('almost')
  })
  it('shows the answer with its article', () => {
    expect(check('chat', 'maison', { gender: 'f' }).expected).toBe('la maison')
  })
})
