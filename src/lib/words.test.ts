import { describe, expect, it } from 'vitest'
import { french } from '../languages/fr.ts'
import { checkAnswerForms } from './answers.ts'
import { photoOfTheDay, type BackgroundPhoto } from './backgrounds.ts'
import type { Word } from './types.ts'
import { answerForms, bareDisplay, spokenText, wordMatches } from './words.ts'

function word(spec: Partial<Word> & Pick<Word, 'lemma' | 'pos' | 'display'>): Word {
  return {
    id: `fr:${spec.lemma}`, rank: 1, meanings: ['meaning'], example: '', exampleEn: '', exampleClozeForm: '',
    collocations: [], level: 'A1', levelEstimated: false, ...spec,
  } as Word
}

const arbre = word({ lemma: 'arbre', pos: 'noun', gender: 'm', display: "l'arbre (m)", meanings: ['tree'] })
const vacances = word({ lemma: 'vacance', pos: 'noun', gender: 'f', display: 'les vacances (f)', meanings: ['holidays'] })
const collegue = word({ lemma: 'collègue', pos: 'noun', gender: 'm/f', display: 'le/la collègue', meanings: ['colleague'] })
const souvenir = word({ lemma: 'souvenir', pos: 'verb', display: 'se souvenir', meanings: ['to remember'] })

describe('word forms', () => {
  it('says the word without the gender note', () => {
    expect(spokenText(arbre)).toBe("l'arbre")
    expect(spokenText(vacances)).toBe('les vacances')
    expect(spokenText(souvenir)).toBe('se souvenir')
  })

  it('strips the article and the note from the display form', () => {
    expect(bareDisplay(arbre, french)).toBe('arbre')
    expect(bareDisplay(vacances, french)).toBe('vacances')
    expect(bareDisplay(collegue, french)).toBe('collègue')
  })

  it('accepts the dictionary form and the shown form when typing', () => {
    expect(answerForms(vacances, french)).toEqual(['vacance', 'vacances'])
    expect(answerForms(souvenir, french)).toEqual(['souvenir', 'se souvenir'])
    expect(answerForms(arbre, french)).toEqual(['arbre'])
    const check = (typed: string, w: Word) => checkAnswerForms(typed, answerForms(w, french), w.display, french, { gender: w.gender }).kind
    expect(check('vacances', vacances)).toBe('correct')
    expect(check('les vacances', vacances)).toBe('correct')
    expect(check('se souvenir', souvenir)).toBe('correct')
    expect(check('souvenir', souvenir)).toBe('correct')
    expect(check("l'arbre", arbre)).toBe('correct')
    expect(check('la collègue', collegue)).toBe('correct')
    expect(checkAnswerForms('le vacances', answerForms(vacances, french), vacances.display, french, { gender: 'f' }).expected).toBe('les vacances (f)')
  })

  it('searches words and meanings without caring about accents or case', () => {
    expect(wordMatches(collegue, 'COLLEGUE')).toBe(true)
    expect(wordMatches(arbre, 'tree')).toBe(true)
    expect(wordMatches(arbre, 'maison')).toBe(false)
    expect(wordMatches(arbre, '  ')).toBe(true)
  })
})

describe('background photos', () => {
  const photos = ['a', 'b', 'c'].map((file) => ({ file, title: file, author: '', sourceUrl: '', license: '' }) as BackgroundPhoto)
  it('shows one photo all day and the next one the next day', () => {
    const today = photoOfTheDay(photos, '2026-12-20')
    expect(photoOfTheDay(photos, '2026-12-20')).toBe(today)
    const tomorrow = photoOfTheDay(photos, '2026-12-21')
    expect(tomorrow).not.toBe(today)
    expect(photos.indexOf(tomorrow!)).toBe((photos.indexOf(today!) + 1) % 3)
    expect(photoOfTheDay([], '2026-12-20')).toBeUndefined()
  })
})
