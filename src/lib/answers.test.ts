import { describe, expect, it } from 'vitest'
import { articleFor, checkAnswer, isCorrect, isOneLetterOff, normalise, withArticle } from './answers.ts'

describe('normalise', () => {
  it('ignores case, outer spaces, repeated spaces, apostrophe style and œ', () => {
    expect(normalise('  Le   Cœur ')).toBe('le coeur')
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
    expect(checkAnswer('  PRENDRE ', 'prendre').kind).toBe('correct')
  })
  it('treats missing accents as correct with a warning', () => {
    const result = checkAnswer('ecole', 'école')
    expect(result.kind).toBe('accent')
    expect(isCorrect(result)).toBe(true)
  })
  it('treats a one-letter typo as almost, with the right answer attached', () => {
    const result = checkAnswer('prandre', 'prendre')
    expect(result).toEqual({ kind: 'almost', expected: 'prendre' })
    expect(isCorrect(result)).toBe(false)
  })
  it('does not offer almost for very short words', () => {
    expect(checkAnswer('mar', 'mer').kind).toBe('wrong')
  })
  it('marks other answers and empty answers wrong', () => {
    expect(checkAnswer('manger', 'prendre').kind).toBe('wrong')
    expect(checkAnswer('   ', 'prendre').kind).toBe('wrong')
  })
  it('treats ’ and \' alike and œ and oe alike', () => {
    expect(checkAnswer('aujourd’hui', "aujourd'hui").kind).toBe('correct')
    expect(checkAnswer('coeur', 'cœur').kind).toBe('correct')
    expect(checkAnswer('cœur', 'coeur').kind).toBe('correct')
  })
})

describe('articles', () => {
  it('builds articles', () => {
    expect(withArticle('maison', 'f')).toBe('la maison')
    expect(withArticle('livre', 'm')).toBe('le livre')
    expect(withArticle('arbre', 'm')).toBe("l'arbre")
    expect(withArticle('école', 'f')).toBe("l'école")
    expect(articleFor('collègue', 'm/f')).toBe('le/la')
  })
})

describe('checkAnswer (nouns)', () => {
  it('accepts with or without the right article', () => {
    expect(checkAnswer('maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(checkAnswer('la maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(checkAnswer('une maison', 'maison', { gender: 'f' }).kind).toBe('correct')
    expect(checkAnswer("l’arbre", 'arbre', { gender: 'm' }).kind).toBe('correct')
  })
  it('reports a wrong-gender article as a gender mistake', () => {
    expect(checkAnswer('le maison', 'maison', { gender: 'f' })).toEqual({
      kind: 'gender',
      expected: 'la maison',
      typedArticle: 'le',
      correctArticle: 'la',
    })
    expect(checkAnswer('une livre', 'livre', { gender: 'm' }).kind).toBe('gender')
  })
  it('accepts either article for m/f nouns', () => {
    expect(checkAnswer('le collègue', 'collègue', { gender: 'm/f' }).kind).toBe('correct')
    expect(checkAnswer('la collègue', 'collègue', { gender: 'm/f' }).kind).toBe('correct')
  })
  it('rejects l\' before a consonant', () => {
    expect(checkAnswer("l'maison", 'maison', { gender: 'f' }).kind).toBe('wrong')
  })
  it('keeps accent and almost results with an article', () => {
    expect(checkAnswer('la ecole', 'école', { gender: 'f' }).kind).toBe('accent')
    expect(checkAnswer('la maisen', 'maison', { gender: 'f' }).kind).toBe('almost')
  })
  it('shows the answer with its article', () => {
    expect(checkAnswer('chat', 'maison', { gender: 'f' }).expected).toBe('la maison')
  })
})
