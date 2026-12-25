import { describe, expect, it } from 'vitest'
import type { DrillItem, DrillSet } from '../../../lib/grammar/types.ts'
import { checkDrillSet, MIN_ITEMS } from './drillCheck.ts'
import { drillQuestion } from './drillQuestions.ts'
import { DRILL_OUTLINE } from './drills.ts'

const FILES = import.meta.glob<DrillSet>('../../../../data/fr/drills/*.json', { eager: true, import: 'default' })
const WRITTEN = new Map(Object.entries(FILES).map(([path, set]) => [path.replace(/^.*\/|\.json$/g, ''), set]))
/** A copy, so that a test can change it. */
const read = (slug: string) => structuredClone(WRITTEN.get(slug)!)

const item: DrillItem = {
  id: 'pci-01',
  sentence: 'Depuis des heures, il _____ (pleuvoir) à verse.',
  verb: 'pleuvoir',
  person: 'il',
  tense: 'imparfait',
  others: ['passe-compose'],
  en: 'It had been pouring for hours.',
  why: 'Still going on.',
}

/** The problems of a set whose first item is changed, the other items staying valid. */
function problemsWith(change: Partial<DrillItem>): string[] {
  const set = read('passe-compose-imparfait')
  set.items[0] = { ...item, ...change }
  return checkDrillSet(set.slug, set).problems
}

describe('drill sets', () => {
  it('every written set passes the check', () => {
    const slugs = [...WRITTEN.keys()]
    expect(slugs).toContain('passe-compose-imparfait')
    for (const slug of slugs) {
      expect(DRILL_OUTLINE.map((entry) => entry.slug)).toContain(slug)
      expect(checkDrillSet(slug, read(slug)).problems).toEqual([])
    }
  })

  it('accepts a good item', () => {
    expect(problemsWith({})).toEqual([])
  })

  it.each<[string, Partial<DrillItem>, RegExp]>([
    ['brackets that do not match the verb', { verb: 'neiger' }, /brackets/],
    ['a person the tense does not have', { person: 'nous' }, /no imparfait form/],
    ['an unknown tense', { others: ['aorist'] }, /unknown tense/],
    ['another tense with the same spelling', { verb: 'finir', sentence: 'Il _____ (finir).', tense: 'present', others: ['passe-simple'] }, /same form/],
    ['the right tense among the others', { others: ['imparfait'] }, /listed twice/],
    ['no gap', { sentence: 'Il pleuvait.' }, /exactly once/],
    ['a choice that would need an apostrophe', { sentence: 'Je _____ (avoir) faim.', verb: 'avoir', person: 'je', others: ['passe-compose'] }, /apostrophe/],
    ['être with a person that hides the agreement', { sentence: 'Nous _____ (partir).', verb: 'partir', person: 'nous', tense: 'passe-compose', others: ['imparfait'] }, /agreement/],
    ['an "also" tense that is offered as a wrong choice', { also: ['passe-compose'] }, /already the right tense or a wrong one/],
    ['an "also" tense that is unknown', { also: ['aorist'] }, /unknown tense/],
    ['an empty "also"', { also: [] }, /"also" must list/],
    ['an "also" form that would need ne inside it', { sentence: "Il ne _____ (venir) pas.", verb: 'venir', tense: 'futur-simple', others: ['imparfait'], also: ['futur-proche'] }, /no "ne" before the gap/],
  ])('reports %s', (_name, change, message) => {
    expect(problemsWith(change).join('\n')).toMatch(message)
  })

  it('knows an aspirated h takes no apostrophe (je hurle), and a silent h does (j’habite)', () => {
    const hurler = { sentence: 'Je _____ (hurler) de joie.', verb: 'hurler', person: 'je', tense: 'present', others: ['imparfait'] }
    expect(problemsWith(hurler)).toEqual([])
    expect(problemsWith({ ...hurler, sentence: 'J’_____ (hurler) de joie.' }).join('\n')).toMatch(/vowel or a silent h/)
    const habiter = { sentence: 'J’_____ (habiter) à Lyon.', verb: 'habiter', person: 'je', tense: 'present', others: ['imparfait'] }
    expect(problemsWith(habiter)).toEqual([])
    expect(problemsWith({ ...habiter, sentence: 'Je _____ (habiter) à Lyon.' }).join('\n')).toMatch(/apostrophe/)
  })

  it('needs enough items and unique ids', () => {
    const set = read('passe-compose-imparfait')
    expect(checkDrillSet(set.slug, { ...set, items: set.items.slice(0, MIN_ITEMS - 1) }).problems.join()).toMatch(/at least/)
    expect(checkDrillSet(set.slug, { ...set, items: [...set.items, set.items[0]] }).problems.join()).toMatch(/same|two items/)
  })
})

describe('drill questions', () => {
  const set = read('passe-compose-imparfait')
  const rng = () => 0.3

  it('offers the right form and the wrong tenses, and shows the whole sentence after', () => {
    const built = drillQuestion(set, item, 'choice', rng)!
    expect(built.question.wordId).toBe('fr:drill:passe-compose-imparfait:pci-01')
    expect([...built.question.options].sort()).toEqual(['a plu', 'pleuvait'])
    expect(built.question.answer).toBe('pleuvait')
    expect(built.question.feedback?.sentence).toBe('Depuis des heures, il **pleuvait** à verse.')
    expect(built.missed.text).toBe('Depuis des heures, il pleuvait à verse.')
  })

  it('accepts the "also" tenses when typed, never offers them, and names them after', () => {
    const future: DrillItem = {
      id: 'fut-01',
      sentence: 'On se demande si les glaciers _____ (survivre) jusqu’en 2150.',
      verb: 'survivre',
      person: 'ils',
      tense: 'futur-simple',
      others: ['present'],
      also: ['futur-proche'],
      en: 'We wonder whether the glaciers will survive until 2150.',
      why: 'Si = whether: the future is right.',
    }
    expect(problemsWith(future)).toEqual([])
    const typed = drillQuestion(set, future, 'type', rng)!.question
    expect(typed.check('survivront').kind).toBe('correct')
    expect(typed.check('vont survivre').kind).toBe('correct')
    expect(typed.check('survivent').kind).toBe('wrong')
    expect(typed.check('vont survivre').expected).toBe('survivront')
    expect(typed.feedback?.note).toBe('Si = whether: the future is right. Also right here: vont survivre.')
    const choice = drillQuestion(set, future, 'choice', rng)!.question
    expect([...choice.options].sort()).toEqual(['survivent', 'survivront'])
  })

  it('checks typed answers as strictly as conjugation practice', () => {
    const { question } = drillQuestion(set, item, 'type', rng)!
    expect(question.check('pleuvait').kind).toBe('correct')
    expect(question.check('il pleuvait').kind).toBe('correct')
    expect(question.check('pleuvais').kind).toBe('wrong')
    expect(question.check('a plu').kind).toBe('wrong')
  })
})
