import { describe, expect, it } from 'vitest'
import { checkConjugation, type ConjugationTarget } from './check.ts'
import type { Person, TenseSlug } from './conjugate.ts'
import { findVerb } from './verbs.ts'

function check(typed: string, verb: string, tense: TenseSlug, person: Person | null) {
  const target: ConjugationTarget = { verb: findVerb(verb)!, tense, person }
  return checkConjugation(typed, target).kind
}

describe('checkConjugation (spec 9.3)', () => {
  it('accepts any spelling, ignoring case, extra spaces and œ/oe; the pronoun is optional', () => {
    expect(check('avons reçu', 'recevoir', 'passe-compose', 'nous')).toBe('correct')
    expect(check('nous avons reçu', 'recevoir', 'passe-compose', 'nous')).toBe('correct')
    expect(check('  Nous   AVONS  reçu ', 'recevoir', 'passe-compose', 'nous')).toBe('correct')
    expect(check("j’ai reçu", 'recevoir', 'passe-compose', 'je')).toBe('correct')
    expect(check('paye', 'payer', 'present', 'je')).toBe('correct')
    expect(check('je paie', 'payer', 'present', 'je')).toBe('correct')
    expect(check('que je reçoive', 'recevoir', 'subjonctif-present', 'je')).toBe('correct')
    expect(check('je reçoive', 'recevoir', 'subjonctif-present', 'je')).toBe('correct')
    expect(check("qu'il reçoive", 'recevoir', 'subjonctif-present', 'il')).toBe('correct')
    expect(check('en recevant', 'recevoir', 'gerondif', null)).toBe('correct')
  })

  it('refuses the wrong pronoun', () => {
    expect(check('vous avons reçu', 'recevoir', 'passe-compose', 'nous')).toBe('wrong')
    expect(check('elle a reçu', 'recevoir', 'passe-compose', 'il')).toBe('wrong')
  })

  it('warns when only accents differ and the word is not a real form', () => {
    expect(check("j'ai prefere", 'préférer', 'passe-compose', 'je')).toBe('accent')
    expect(check('recu', 'recevoir', 'participe-passe', null)).toBe('accent')
    expect(check('tu etes', 'être', 'present', 'vous')).toBe('wrong')
    expect(check('vous etes', 'être', 'present', 'vous')).toBe('accent')
  })

  it('is wrong when the unaccented word is another real form', () => {
    expect(check("j'ai parle", 'parler', 'passe-compose', 'je')).toBe('wrong')
    expect(check('il eut fini', 'finir', 'subjonctif-plus-que-parfait', 'il')).toBe('wrong')
    expect(check('il eût fini', 'finir', 'subjonctif-plus-que-parfait', 'il')).toBe('correct')
  })

  it('counts one-letter slips as wrong, never almost', () => {
    expect(check('parle', 'parler', 'participe-passe', null)).toBe('wrong')
    expect(check('je recevrais', 'recevoir', 'futur-simple', 'je')).toBe('wrong')
    expect(check('finis', 'finir', 'present', 'il')).toBe('wrong')
    expect(check('recevon', 'recevoir', 'present', 'nous')).toBe('wrong')
    expect(check('', 'recevoir', 'present', 'nous')).toBe('wrong')
  })

  it('accepts every agreement of je, tu, nous and vous with être', () => {
    for (const typed of ['je suis parti', 'je suis partie']) expect(check(typed, 'partir', 'passe-compose', 'je')).toBe('correct')
    for (const end of ['', 'e', 's', 'es']) expect(check(`vous êtes parti${end}`, 'partir', 'passe-compose', 'vous')).toBe('correct')
    expect(check('nous sommes partie', 'partir', 'passe-compose', 'nous')).toBe('wrong')
  })

  it('wants the right agreement for il, elle, ils and elles', () => {
    expect(check('est parti', 'partir', 'passe-compose', 'il')).toBe('correct')
    expect(check('est partie', 'partir', 'passe-compose', 'il')).toBe('wrong')
    expect(check('est parti', 'partir', 'passe-compose', 'elle')).toBe('wrong')
    expect(check('sont partis', 'partir', 'passe-compose', 'elles')).toBe('wrong')
    expect(check('sont parties', 'partir', 'passe-compose', 'elles')).toBe('correct')
  })

  it('shows the answer with its pronoun', () => {
    expect(checkConjugation('x', { verb: findVerb('recevoir')!, tense: 'subjonctif-passe', person: 'je' }).expected).toBe("que j'aie reçu")
  })
})
