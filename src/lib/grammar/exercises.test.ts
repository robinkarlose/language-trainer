import { describe, expect, it } from 'vitest'
import { exerciseItemId, isExerciseItemId, isGrammarItemId, lessonItemId } from '../../languages/codes.ts'
import { createStore } from '../../state/store.ts'
import { createMemoryBackend, createStorage, emptyAppData, importAppData, exportAppData, kindOfItem, selectDueItems, selectSummary, sanitizeSettings } from '../storage.ts'
import { newProgress, type ItemProgress } from '../srs.ts'
import { DRILL_SIZE } from './drills.ts'
import {
  exerciseCounts,
  exerciseIds,
  exerciseQuestion,
  exerciseRound,
  indexExercises,
  isRoundKind,
  mixedIds,
  type ExerciseEntry,
} from './exercises.ts'
import { grammarReview, indexGrammarItems, orphanedIds } from './items.ts'
import type { GrammarLesson, GrammarTopic, SentenceRules, TopicExercises, TranslateItem } from './types.ts'

const rules: SentenceRules = { genderSwaps: [{ forms: ['le', 'la', "l'"] }] }
const rng = () => 0.42
const started = (due: string): ItemProgress => ({ ...newProgress(), status: 'learning', interval: 1, due, lastReviewed: '2025-01-01' })
const TODAY = '2025-03-10'

const lesson = (slug: string, title: string): GrammarLesson => ({
  slug,
  title,
  answer: '',
  points: [],
  examples: [],
  mistake: { wrong: '', right: '', why: '' },
  questions: [],
})
const topics: GrammarTopic[] = [
  { slug: 'prepositions', title: 'Prepositions', intro: '', lessons: [lesson('verbs-a-de', 'Verbs with à and de'), lesson('places', 'Places')] },
]

const translate = (n: number, fr = `Phrase numéro ${n} est ici.`): TranslateItem => ({
  id: `t${String(n).padStart(2, '0')}`,
  en: `Sentence number ${n} is here.`,
  fr,
  note: 'A note.',
})
const exercises: TopicExercises[] = [
  {
    topic: 'prepositions',
    lessons: [
      {
        lesson: 'verbs-a-de',
        translate: [
          { id: 't01', en: 'She decided to sell her car.', hint: 'tu', fr: 'Elle a décidé de vendre sa voiture.', also: ['Elle a choisi de vendre sa voiture.'], note: 'Décider takes **de**.' },
          ...Array.from({ length: 11 }, (_, n) => translate(n + 2)),
        ],
        fix: [{ id: 'f01', wrong: "J'ai commencé de lire.", right: "J'ai commencé à lire.", why: 'Commencer takes **à**.' }],
        rewrite: [{ id: 'r01', task: 'Start with « Bien que ».', from: 'Il pleut, mais je sors.', fr: 'Bien qu’il pleuve, je sors.', note: 'Subjunctive.' }],
      },
      { lesson: 'places', translate: [translate(1, 'Je vais au Japon.'), translate(2, 'Elle vit en France.'), translate(3, 'Nous allons à Paris.')], fix: [], rewrite: [] },
    ],
  },
]
const index = indexExercises('fr', topics, exercises)
const id = (lessonSlug: string, item: string) => exerciseItemId('fr', 'prepositions', lessonSlug, item)

describe('exercise item ids', () => {
  it('are grammar items of their own kind', () => {
    expect(id('places', 't01')).toBe('fr:ex:prepositions:places:t01')
    expect(isGrammarItemId(id('places', 't01'))).toBe(true)
    expect(isExerciseItemId(id('places', 't01'))).toBe(true)
    expect(isExerciseItemId(lessonItemId('fr', 'prepositions', 'places', 'p'))).toBe(false)
    expect(isGrammarItemId('fr:ex')).toBe(false)
    expect(isGrammarItemId('xx:ex:a:b:c')).toBe(false)
    expect(kindOfItem(id('places', 't01'))).toBe('grammar')
  })
})

describe('the exercise index', () => {
  it('has every item by id, with its titles', () => {
    expect(index.size).toBe(12 + 1 + 1 + 3)
    expect(index.get(id('verbs-a-de', 'f01'))).toMatchObject({ kind: 'fix', topicTitle: 'Prepositions', lessonTitle: 'Verbs with à and de' })
  })

  it('keeps items whose lesson is missing from the topics, titled by their slugs', () => {
    const alone = indexExercises('fr', [], exercises)
    expect(alone.size).toBe(index.size)
    expect(alone.get(id('places', 't01'))).toMatchObject({ topicTitle: 'prepositions', lessonTitle: 'places' })
  })

  it('lists one lesson’s items in order, a topic’s lessons taking turns', () => {
    expect(exerciseIds(index, { topic: 'prepositions', lesson: 'places' }, 'translate')).toEqual([id('places', 't01'), id('places', 't02'), id('places', 't03')])
    expect(exerciseIds(index, { topic: 'prepositions' }, 'translate').slice(0, 5)).toEqual([
      id('verbs-a-de', 't01'),
      id('places', 't01'),
      id('verbs-a-de', 't02'),
      id('places', 't02'),
      id('verbs-a-de', 't03'),
    ])
    expect(exerciseIds(index, { topic: 'prepositions' }, 'translate')).toHaveLength(15)
    expect(exerciseIds(index, { topic: 'prepositions' }, 'listen')).toHaveLength(15)
    expect(exerciseIds(index, {}, 'fix')).toEqual([id('verbs-a-de', 'f01')])
    expect(exerciseIds(index, { topic: 'pronouns' }, 'translate')).toEqual([])
  })

  it('counts each kind with what is due and new', () => {
    const progress = { [id('places', 't01')]: started('2025-03-01'), [id('places', 't02')]: started('2025-04-01') }
    const counts = exerciseCounts(index, { topic: 'prepositions', lesson: 'places' }, progress, TODAY)
    expect(counts.translate).toEqual({ total: 3, due: 1, fresh: 1 })
    expect(counts.listen).toEqual(counts.translate)
    expect(counts.fix).toEqual({ total: 0, due: 0, fresh: 0 })
  })

  it('knows the kinds of round', () => {
    expect(['translate', 'fix', 'rewrite', 'listen'].every(isRoundKind)).toBe(true)
    expect(isRoundKind('mixed')).toBe(false)
    expect(isRoundKind(undefined)).toBe(false)
  })
})

describe('exercise questions', () => {
  const entry = (lessonSlug: string, item: string) => index.get(id(lessonSlug, item))!

  it('types a sentence too short for tiles', () => {
    const short: ExerciseEntry = { ...entry('places', 't01'), kind: 'translate', item: translate(9, 'Servez-vous !') }
    expect(exerciseQuestion('fr:ex:x:y:t09', short, 'tiles', rules, rng).question).toMatchObject({ type: 'ex-translate', input: 'sentence' })
    const two: ExerciseEntry = { ...short, item: translate(9, 'Asseyez-vous, merci.') }
    expect(exerciseQuestion('fr:ex:x:y:t09', two, 'tiles', rules, rng).question.input).toBe('sentence')
    const three: ExerciseEntry = { ...short, item: translate(9, 'Je suis là.') }
    expect(exerciseQuestion('fr:ex:x:y:t09', three, 'tiles', rules, rng).question.input).toBe('tiles')
  })

  it('builds a new translation from shuffled tiles', () => {
    const { question, missed } = exerciseQuestion(id('verbs-a-de', 't01'), entry('verbs-a-de', 't01'), 'tiles', rules, rng)
    expect(question).toMatchObject({
      type: 'ex-tiles',
      input: 'tiles',
      wordId: id('verbs-a-de', 't01'),
      answer: 'Elle a décidé de vendre sa voiture.',
      prompt: { instruction: 'Build the sentence · Verbs with à and de', text: 'She decided to sell her car.', hint: '(tu)' },
      feedback: { sentence: 'Elle a décidé de vendre sa voiture.', note: 'Décider takes **de**.' },
    })
    expect([...question.options].sort()).toEqual(['Elle', 'a', 'décidé', 'de', 'vendre', 'sa', 'voiture.'].sort())
    expect(question.check('Elle a décidé de vendre sa voiture.').kind).toBe('correct')
    expect(question.check('Elle a de décidé vendre sa voiture.').kind).toBe('wrong')
    expect(missed).toEqual({ text: 'Elle a décidé de vendre sa voiture.', detail: 'Translate · Verbs with à and de', to: '/grammar/topics/prepositions/verbs-a-de' })
  })

  it('types a started translation, accepting the other answers and comparing the rest', () => {
    const { question } = exerciseQuestion(id('verbs-a-de', 't01'), entry('verbs-a-de', 't01'), 'type', rules, rng)
    expect(question).toMatchObject({ type: 'ex-translate', input: 'sentence', prompt: { instruction: 'Translate · Verbs with à and de' } })
    expect(question.check('elle a choisi de vendre sa voiture').kind).toBe('correct')
    expect(question.check('Elle a décidé de vendre la voiture.')).toMatchObject({ kind: 'compare', expected: 'Elle a décidé de vendre sa voiture.' })
  })

  it('starts a fix with the wrong sentence in the box; sent back unchanged it is wrong', () => {
    const { question, missed } = exerciseQuestion(id('verbs-a-de', 'f01'), entry('verbs-a-de', 'f01'), 'tiles', rules, rng)
    expect(question).toMatchObject({
      type: 'ex-fix',
      input: 'sentence',
      initial: "J'ai commencé de lire.",
      answer: "J'ai commencé à lire.",
      prompt: { instruction: 'Fix the mistake · Verbs with à and de', text: "J'ai commencé de lire." },
      feedback: { sentence: "J'ai commencé à lire.", note: 'Commencer takes **à**.' },
    })
    expect(question.check("J'ai commencé à lire").kind).toBe('correct')
    expect(question.check("J'ai commencé de lire.")).toMatchObject({ kind: 'wrong', unchanged: true })
    expect(missed.detail).toBe('Fix the mistake · Verbs with à and de')
  })

  it('shows a rewrite’s task above its sentence', () => {
    const { question } = exerciseQuestion(id('verbs-a-de', 'r01'), entry('verbs-a-de', 'r01'), 'type', rules, rng)
    expect(question).toMatchObject({
      type: 'ex-rewrite',
      input: 'sentence',
      prompt: { instruction: 'Rewrite · Verbs with à and de', task: 'Start with « Bien que ».', text: 'Il pleut, mais je sors.' },
    })
    expect(question.initial).toBeUndefined()
    expect(question.check("Bien qu'il pleuve je sors").kind).toBe('correct')
    expect(question.check('Il pleut, mais je sors.')).toMatchObject({ kind: 'wrong', unchanged: true })
  })

  it('says a dictation aloud, and accepts only what was said', () => {
    const { question } = exerciseQuestion(id('verbs-a-de', 't01'), entry('verbs-a-de', 't01'), 'listen', rules, rng)
    expect(question).toMatchObject({
      type: 'ex-listen',
      input: 'sentence',
      prompt: { instruction: 'Listen and write · Verbs with à and de', speak: 'Elle a décidé de vendre sa voiture.', audioOnly: true },
      feedback: { translation: 'She decided to sell her car.' },
    })
    expect(question.prompt.text).toBeUndefined()
    expect(question.check('Elle a décidé de vendre sa voiture').kind).toBe('correct')
    expect(question.check('Elle a choisi de vendre sa voiture.').kind).toBe('compare')
  })

  it('gives each mode its own question id, so a round never confuses them', () => {
    const ids = (['tiles', 'type', 'listen'] as const).map((mode) => exerciseQuestion(id('places', 't01'), entry('places', 't01'), mode, rules, rng).question.id)
    expect(new Set(ids).size).toBe(3)
  })
})

describe('exercise rounds', () => {
  const ids = exerciseIds(index, { topic: 'prepositions', lesson: 'verbs-a-de' }, 'translate')

  it('asks due items typed, then new ones from tiles, 10 at most', () => {
    const progress = { [ids[5]]: started('2025-03-01'), [ids[6]]: started('2025-03-05'), [ids[7]]: started('2025-12-01') }
    const round = exerciseRound(index, ids, 'translate', progress, TODAY, rules, rng)
    expect(round.questions).toHaveLength(DRILL_SIZE)
    expect(round.graded).toBe(true)
    const typed = round.questions.filter((question) => question.input === 'sentence').map((question) => question.wordId)
    expect(typed.sort()).toEqual([ids[5], ids[6]].sort())
    expect(round.questions.filter((question) => question.input === 'tiles')).toHaveLength(8)
    expect(round.missed.get(ids[5])?.to).toBe('/grammar/topics/prepositions/verbs-a-de')
  })

  it('fills a small pool’s round with started items, as practice', () => {
    const small = exerciseIds(index, { topic: 'prepositions', lesson: 'places' }, 'translate')
    const progress = Object.fromEntries(small.map((item) => [item, started('2025-12-01')]))
    const round = exerciseRound(index, small, 'translate', progress, TODAY, rules, rng)
    expect(round.questions.map((question) => question.input)).toEqual(['sentence', 'sentence', 'sentence'])
  })

  it('types fix and rewrite items even when new', () => {
    const round = exerciseRound(index, [id('verbs-a-de', 'f01'), id('verbs-a-de', 'r01')], 'mixed', {}, TODAY, rules, rng)
    expect(round.questions.map((question) => question.input)).toEqual(['sentence', 'sentence'])
  })

  it('makes a dictation round of 10 random sentences that is never graded', () => {
    const round = exerciseRound(index, exerciseIds(index, { topic: 'prepositions' }, 'listen'), 'listen', {}, TODAY, rules, Math.random)
    expect(round.graded).toBe(false)
    expect(round.questions).toHaveLength(DRILL_SIZE)
    expect(round.questions.every((question) => question.type === 'ex-listen')).toBe(true)
  })

  it('puts the studied lessons’ new items first in a mixed round', () => {
    const progress = { [lessonItemId('fr', 'prepositions', 'places', 'p')]: started('2025-12-01') }
    const order = mixedIds('fr', index, progress, rng)
    expect(new Set(order).size).toBe(index.size)
    expect(order.slice(0, 3).sort()).toEqual(exerciseIds(index, { topic: 'prepositions', lesson: 'places' }, 'translate').sort())
    // Another language's progress does not count.
    const other = mixedIds('fr', index, { 'de:lesson:prepositions:verbs-a-de:p': started('2025-12-01') }, () => 0)
    expect(other).toHaveLength(index.size)
  })
})

describe('exercises in the Daily Review', () => {
  const pack = { drillQuestion: () => undefined, sentenceRules: rules }
  const due = [id('verbs-a-de', 't01'), id('verbs-a-de', 'f01'), id('places', 't02')]
  const progress = Object.fromEntries(due.map((item) => [item, started('2025-03-01')]))

  it('asks due exercises, always typed', () => {
    const grammar = indexGrammarItems('fr', topics, [], exercises)
    const { questions, missed } = grammarReview(pack, grammar, due, progress, rng)
    expect(questions.map((question) => question.input)).toEqual(['sentence', 'sentence', 'sentence'])
    expect(questions.find((question) => question.wordId === id('verbs-a-de', 'f01'))?.initial).toBe("J'ai commencé de lire.")
    expect(missed.get(id('places', 't02'))?.detail).toBe('Translate · Places')
  })

  it('drops only the ids of loaded exercises whose item is gone', () => {
    const gone = id('verbs-a-de', 't99')
    const unloaded = exerciseItemId('fr', 'pronouns', 'y', 't01')
    const grammar = indexGrammarItems('fr', topics, [], exercises)
    expect(orphanedIds([...due, gone, unloaded], grammar, topics, [], exercises)).toEqual([gone])
    // Not loaded at all (nothing of theirs was due): nothing is dropped.
    expect(orphanedIds([...due, gone], indexGrammarItems('fr', topics, []), topics, [])).toEqual([])
  })

  it('caps and counts them with the other grammar items, never in a word’s place', () => {
    const data = emptyAppData()
    data.settings = sanitizeSettings({ reviewCap: 2, grammarReviewCap: 2 })
    for (const item of due) data.progress[item] = started('2025-01-01')
    data.progress['fr:mot-a'] = started('2025-02-01')
    data.progress['fr:mot-b'] = started('2025-02-01')
    data.progress[lessonItemId('fr', 'prepositions', 'places', 'p')] = started('2025-02-01')
    expect(selectDueItems(data, TODAY, { language: 'fr' })).toEqual(['fr:mot-a', 'fr:mot-b'])
    expect(selectDueItems(data, TODAY, { language: 'fr', kind: 'grammar' })).toHaveLength(2)
    expect(selectSummary(data, TODAY, 'fr').due).toEqual({ word: 2, conjugation: 0, grammar: 4 })
  })

  it('schedules an answer like any grammar item, and keeps it through a backup', () => {
    const today = { value: TODAY }
    const store = createStore(createStorage(createMemoryBackend(), 'k'), () => today.value)
    store.gradeGrammarAnswer(due[0], true)
    expect(store.getSnapshot().progress[due[0]]).toMatchObject({ interval: 1, due: '2025-03-11' })
    const restored = importAppData(exportAppData(store.getSnapshot()))
    expect(restored.ok && restored.data.progress[due[0]]?.due).toBe('2025-03-11')
    store.forgetItems([due[0]])
    expect(store.getSnapshot().progress).toEqual({})
  })
})
