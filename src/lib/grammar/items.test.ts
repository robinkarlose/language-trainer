import { describe, expect, it } from 'vitest'
import { drillItemId, isGrammarItemId, lessonItemId, promptKey } from '../../languages/codes.ts'
import { createStore } from '../../state/store.ts'
import { createMemoryBackend, createStorage, emptyAppData, selectDueItems, selectStats, selectTrickyItems, sanitizeSettings } from '../storage.ts'
import { newProgress, type ItemProgress } from '../srs.ts'
import { drillCounts, drillSession, DRILL_SIZE } from './drills.ts'
import { indexGrammarItems, lessonReviewQuestion, orphanedIds } from './items.ts'
import type { GrammarTopic } from './types.ts'

const due = (date: string): ItemProgress => ({ ...newProgress(), status: 'learning', interval: 1, due: date, lastReviewed: '2025-01-01' })

const topic: GrammarTopic = {
  slug: 'prepositions',
  title: 'Prepositions',
  intro: '',
  lessons: [
    {
      slug: 'places',
      title: 'Places',
      answer: '',
      points: [],
      examples: [],
      mistake: { wrong: '', right: '', why: '' },
      questions: [
        { type: 'blank', prompt: 'Je vais _____ Japon.', answer: '**au**', explanation: 'Masculine country.' },
        { type: 'blank', prompt: 'Il est parti parce _____ elle était fatiguée.', answer: "qu'", explanation: '*Que* elides before a vowel.' },
      ],
    },
  ],
}

describe('grammar item ids', () => {
  it('keys a question by its prompt only, the same every time', () => {
    expect(promptKey('Je vais _____ Japon.')).toBe(promptKey('Je vais _____ Japon.'))
    expect(promptKey('Je vais _____ Japon.')).not.toBe(promptKey('Je vais _____ Chine.'))
    // Changing this would lose saved progress.
    expect(promptKey('abc')).toBe('7aigaz')
    expect(lessonItemId('fr', 'prepositions', 'places', 'abc')).toBe('fr:lesson:prepositions:places:7aigaz')
  })

  it('knows grammar ids from words and conjugations', () => {
    expect(isGrammarItemId(drillItemId('fr', 'conditionnel', 'c-01'))).toBe(true)
    expect(isGrammarItemId(lessonItemId('fr', 't', 'l', 'p'))).toBe(true)
    expect(isGrammarItemId('fr:conj:aller:present')).toBe(false)
    expect(isGrammarItemId('fr:leçon-n')).toBe(false)
  })
})

describe('scheduling grammar items', () => {
  const id = lessonItemId('fr', 'prepositions', 'places', 'p')
  const make = () => {
    const today = { value: '2025-03-10' }
    return { today, store: createStore(createStorage(createMemoryBackend(), 'k'), () => today.value) }
  }

  it('schedules a new question by either answer, due tomorrow', () => {
    for (const correct of [true, false]) {
      const { store } = make()
      store.gradeGrammarAnswer(id, correct)
      expect(store.getSnapshot().progress[id]?.due).toBe('2025-03-11')
    }
  })

  it('leaves a started question that is not due alone unless wrong', () => {
    const { store, today } = make()
    store.gradeGrammarAnswer(id, true)
    today.value = '2025-03-11'
    store.gradeGrammarAnswer(id, true) // due: counts
    today.value = '2025-03-12'
    const before = store.getSnapshot()
    store.gradeGrammarAnswer(id, true)
    expect(store.getSnapshot()).toBe(before)
    store.gradeGrammarAnswer(id, false)
    expect(store.getSnapshot().progress[id]?.interval).toBe(0)
  })

  it('forgets items', () => {
    const { store } = make()
    store.gradeGrammarAnswer(id, true)
    store.forgetItems([id, 'fr:nothing'])
    expect(store.getSnapshot().progress).toEqual({})
  })
})

describe('review caps', () => {
  const data = emptyAppData()
  data.settings = sanitizeSettings({ reviewCap: 3, conjugationReviewCap: 2, grammarReviewCap: 2 })
  // The grammar items are the oldest due, and must still not take the others' places.
  for (let n = 0; n < 5; n++) {
    data.progress[drillItemId('fr', 's', `i-${n}`)] = { ...due('2025-01-02'), lapses: 3 }
    data.progress[`fr:mot-${n}`] = due('2025-02-02')
    data.progress[`fr:conj:aller:t${n}`] = due('2025-02-02')
  }
  const options = { language: 'fr' } as const

  it('selects each kind before its cap', () => {
    expect(selectDueItems(data, '2025-03-01', options)).toEqual(['fr:mot-0', 'fr:mot-1', 'fr:mot-2'])
    expect(selectDueItems(data, '2025-03-01', { ...options, kind: 'conjugation' })).toHaveLength(2)
    expect(selectDueItems(data, '2025-03-01', { ...options, kind: 'grammar' })).toHaveLength(2)
  })

  it('keeps word stats and tricky words to words', () => {
    expect(selectStats(data, '2025-03-01', 'fr').wordsLearned).toBe(5)
    expect(selectTrickyItems(data, options)).toEqual([])
  })

  it('gives old saves the default grammar cap', () => {
    expect(sanitizeSettings({ conjugationReviewCap: 15 }).grammarReviewCap).toBe(10)
  })
})

describe('grammar review content', () => {
  const index = indexGrammarItems('fr', [topic], [])
  const id = lessonItemId('fr', 'prepositions', 'places', 'Je vais _____ Japon.')

  it('rebuilds a lesson question, without its marks', () => {
    const entry = index.get(id)!
    if (entry.kind !== 'lesson') throw new Error('expected a lesson question')
    const { question, missed } = lessonReviewQuestion(id, entry, () => 0)
    expect(question.answer).toBe('au')
    expect(question.check('au').kind).toBe('correct')
    expect(question.check('en').kind).toBe('wrong')
    expect(question.feedback).toEqual({ sentence: 'Je vais **au** Japon.', note: 'Masculine country.' })
    expect(missed.to).toBe('/grammar/topics/prepositions/places')
  })

  it('joins an elided answer to the next word in the filled sentence', () => {
    const elided = lessonItemId('fr', 'prepositions', 'places', 'Il est parti parce _____ elle était fatiguée.')
    const entry = index.get(elided)!
    if (entry.kind !== 'lesson') throw new Error('expected a lesson question')
    const { question, missed } = lessonReviewQuestion(elided, entry, () => 0)
    expect(question.feedback?.sentence).toBe("Il est parti parce **qu'**elle était fatiguée.")
    expect(missed.text).toBe("Il est parti parce qu'elle était fatiguée.")
    expect(question.check('qu’').kind).toBe('correct')
  })

  it('finds ids whose question is gone, but only in content that loaded', () => {
    const gone = lessonItemId('fr', 'prepositions', 'places', 'reworded')
    const unloaded = lessonItemId('fr', 'pronouns', 'y', 'p')
    expect(orphanedIds([id, gone, unloaded, drillItemId('fr', 'x', '1')], index, [topic], [])).toEqual([gone])
  })
})

describe('drill sessions', () => {
  const ids = Array.from({ length: 20 }, (_, n) => `d${n}`)
  const progress = { d15: due('2025-01-05'), d16: due('2025-01-02'), d17: due('2030-01-01') }

  it('asks due items first, then new ones, typed once started', () => {
    const picks = drillSession(ids, progress, '2025-03-01', () => 0.5)
    expect(picks).toHaveLength(DRILL_SIZE)
    expect(picks.filter((pick) => pick.kind === 'type').map((pick) => pick.id).sort()).toEqual(['d15', 'd16'])
    expect(picks.filter((pick) => pick.kind === 'choice').map((pick) => pick.id).sort()).toEqual(['d0', 'd1', 'd2', 'd3', 'd4', 'd5', 'd6', 'd7'])
    expect(drillCounts(ids, progress, '2025-03-01')).toEqual({ due: 2, fresh: 17 })
  })
})
