import { describe, expect, it } from 'vitest'
import { conjugationPractice, conjugationReview } from '../../../lib/grammar/practice.ts'
import { BLANK } from '../../../lib/quiz/blank.ts'
import { seededRandom } from '../../../lib/quiz/random.ts'
import { newProgress, type ItemProgress } from '../../../lib/srs.ts'
import { TENSE_SLUGS } from './conjugate.ts'
import { practice } from './practice.ts'
import { TENSES } from './tenses.ts'
import { VERBS } from './verbs.ts'

const TODAY = '2025-03-10'
const names = new Map(TENSES.map((tense) => [tense.slug, tense.name]))
const started = (due: string): ItemProgress => ({ ...newProgress(), status: 'learning', interval: 1, due, reps: 1, lastReviewed: '2025-03-01' })
const top50 = practice.verbSets[0].verbIds

function round(options: { tenses?: readonly string[]; verbIds?: readonly string[]; progress?: Record<string, ItemProgress>; seed?: number }) {
  return conjugationPractice(practice, {
    tenses: options.tenses ?? practice.defaultTenses,
    verbIds: options.verbIds ?? top50,
    progress: options.progress ?? {},
    today: TODAY,
    rng: seededRandom(options.seed ?? 1),
  })
}

describe('French conjugation questions', () => {
  it('reads and writes item ids', () => {
    expect(practice.itemId('recevoir', 'passe-compose')).toBe('fr:conj:recevoir:passe-compose')
    expect(practice.parseItem('fr:conj:s-asseoir:present')).toEqual({ verbId: 's-asseoir', tense: 'present' })
    for (const id of ['fr:recevoir-v', 'fr:conj:xx:present', 'fr:conj:recevoir:nope']) expect(practice.parseItem(id)).toBeUndefined()
  })

  it('makes sound questions for every verb and tense', () => {
    const rng = seededRandom(7)
    for (const verb of VERBS) {
      for (const tense of TENSE_SLUGS) {
        const item = { verbId: verb.id, tense }
        if (!practice.exists(item)) continue
        for (const kind of ['choice', 'type', 'tense'] as const) {
          const { question } = practice.question(item, kind, rng)!
          const where = `${verb.id} ${tense} ${kind}: ${question.prompt.text} ${question.options.join(' | ')}`
          expect(question.check(question.answer).kind, where).toBe('correct')
          if (kind !== 'tense') expect(question.prompt.text, where).toContain(BLANK)
          if (kind === 'type') continue
          expect(question.options, where).toHaveLength(4)
          expect(new Set(question.options).size, where).toBe(4)
          expect(question.options, where).toContain(question.answer)
        }
      }
    }
  })

  it('starts subjunctive prompts with que', () => {
    const { question } = practice.question({ verbId: 'recevoir', tense: 'subjonctif-present' }, 'type', seededRandom(3))!
    expect(question.prompt.text).toMatch(/^qu/)
  })

  it('never offers a second right tense', () => {
    for (let seed = 0; seed < 60; seed++) {
      const rng = seededRandom(seed)
      const present = practice.question({ verbId: 'finir', tense: 'present' }, 'tense', rng)!.question
      if (/^(je|tu) /.test(present.prompt.text ?? '')) expect(present.options).not.toContain(names.get('passe-simple'))
      const speak = practice.question({ verbId: 'parler', tense: 'present' }, 'tense', rng)!.question
      if (/^(je|tu|il|elle|ils|elles) /.test(speak.prompt.text ?? '')) expect(speak.options).not.toContain(names.get('subjonctif-present'))
    }
  })
})

describe('building a round', () => {
  it('starts a learner with 15 questions, at most 10 of them scheduled, most common verbs first', () => {
    const quiz = round({})
    expect(quiz.questions).toHaveLength(15)
    expect(quiz.scheduled.size).toBe(10)
    expect([...quiz.scheduled].every((id) => /^fr:conj:(être|avoir|faire):/.test(id))).toBe(true)
  })

  it('puts due items first, then 10 new ones, then other started ones', () => {
    const progress: Record<string, ItemProgress> = {
      'fr:conj:recevoir:present': started('2025-03-09'),
      'fr:conj:voir:imparfait': started('2025-03-10'),
    }
    for (const tense of ['present', 'imparfait', 'futur-simple', 'passe-compose']) progress[`fr:conj:savoir:${tense}`] = started('2025-04-01')
    const quiz = round({ progress })
    expect(quiz.questions).toHaveLength(15)
    const asked = quiz.questions.map((question) => question.wordId)
    expect(asked).toContain('fr:conj:recevoir:present')
    expect(asked).toContain('fr:conj:voir:imparfait')
    expect(asked.filter((id) => !progress[id])).toHaveLength(10)
  })

  it('asks literary tenses only as tense questions and never schedules them', () => {
    const quiz = round({ tenses: ['present', 'passe-simple'] })
    const literary = quiz.questions.filter((question) => question.wordId.endsWith(':passe-simple'))
    expect(literary.length).toBeGreaterThan(0)
    expect(literary.every((question) => question.type === 'conj-tense')).toBe(true)
    expect([...quiz.scheduled].some((id) => id.endsWith(':passe-simple'))).toBe(false)
    expect(round({ tenses: ['passe-simple'] }).scheduled.size).toBe(0)
  })

  it('asks other persons when the selection is tiny, and nothing when a verb has no forms', () => {
    const tiny = round({ verbIds: ['recevoir'], tenses: ['present'] })
    expect(tiny.questions.length).toBeGreaterThan(3)
    expect(new Set(tiny.questions.map((question) => question.id)).size).toBe(tiny.questions.length)
    expect(tiny.scheduled.size).toBe(1)
    expect(round({ verbIds: ['falloir'], tenses: ['imperatif-present'] }).questions).toHaveLength(0)
  })

  it('reviews one question per due item and leaves out ids it does not know', () => {
    const quiz = conjugationReview(practice, ['fr:conj:recevoir:present', 'fr:conj:gone:present'], {
      'fr:conj:recevoir:present': started(TODAY),
    }, seededRandom(2))
    expect(quiz.questions).toHaveLength(1)
    expect(quiz.missed.get('fr:conj:recevoir:present')?.to).toBe('/grammar/verbs/recevoir')
  })
})
