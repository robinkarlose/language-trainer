import { describe, expect, it } from 'vitest'
import type { GrammarLesson, GrammarTopic, LessonExercises } from '../../../lib/grammar/types.ts'
import { checkTopicExercises, crossTopicDuplicates, frenchSentenceProblems, MIN_FIX, MIN_TRANSLATE, wordChanges } from './exerciseCheck.ts'

const lesson = (slug: string): GrammarLesson => ({
  slug,
  title: slug,
  answer: '',
  points: [],
  examples: [{ fr: 'Je pense **à** toi.', en: 'I think of you.' }],
  mistake: { wrong: '', right: '', why: '' },
  questions: [],
})
const topic: GrammarTopic = { slug: 'prepositions', title: 'Prepositions', intro: '', lessons: [lesson('first'), lesson('second')] }

const pad = (n: number) => String(n).padStart(2, '0')
function written(slug: string): LessonExercises {
  return {
    lesson: slug,
    translate: Array.from({ length: MIN_TRANSLATE }, (_, n) => ({
      id: `t${pad(n + 1)}`,
      en: `${slug}: sentence ${n + 1}.`,
      fr: `Phrase ${n + 1} de la leçon ${slug}.`,
      note: 'The point.',
    })),
    fix: Array.from({ length: MIN_FIX }, (_, n) => ({
      id: `f${pad(n + 1)}`,
      wrong: `Il pense de la question ${n + 1} (${slug}).`,
      right: `Il pense à la question ${n + 1} (${slug}).`,
      why: 'Penser takes **à**.',
    })),
    rewrite: [],
  }
}
const valid = () => ({ topic: 'prepositions', lessons: [written('first'), written('second')] })
const problems = (value: unknown) => checkTopicExercises('prepositions', value, topic).problems.join('\n')

describe('checking a topic’s exercises', () => {
  it('passes a topic written to the format, with a warning for the lessons without rewrites', () => {
    const report = checkTopicExercises('prepositions', valid(), topic)
    expect(report.problems).toEqual([])
    expect(report.warnings.join('\n')).toMatch(/no rewrites/)
  })

  it('reports a missing topic file and an unknown topic', () => {
    expect(checkTopicExercises('prepositions', valid(), undefined).problems.join('\n')).toMatch(/topic itself is missing/)
    expect(checkTopicExercises('nothing', { ...valid(), topic: 'nothing' }, topic).problems.join('\n')).toMatch(/not one of the topics/)
  })

  it.each<[string, (value: ReturnType<typeof valid>) => void, RegExp]>([
    ['too few translations', (value) => value.lessons[0].translate.pop(), /needs at least 20/],
    ['an id used twice', (value) => (value.lessons[0].fix[1].id = 'f01'), /used twice/],
    ['a badly formed id', (value) => (value.lessons[0].translate[0].id = 'x1'), /"id" must be "t"/],
    ['an unknown field', (value) => Object.assign(value.lessons[0].translate[0], { english: 'x' }), /unknown field "english"/],
    ['French spacing missing before ?', (value) => (value.lessons[0].translate[0].fr = 'Tu viens?'), /space before \?/],
    ['a curly apostrophe', (value) => (value.lessons[0].translate[0].fr = 'J’arrive.'), /straight apostrophe/],
    ['an "also" that repeats the answer', (value) => Object.assign(value.lessons[0].translate[0], { also: ['phrase 1 de la leçon first'] }), /repeats an answer/],
    ['a fix whose "also" is the wrong sentence', (value) => Object.assign(value.lessons[0].fix[0], { also: [value.lessons[0].fix[0].wrong] }), /holds the wrong sentence/],
    ['a fix that changes nothing', (value) => (value.lessons[0].fix[0].right = value.lessons[0].fix[0].wrong), /are the same sentence/],
    ['a hint that is too long', (value) => Object.assign(value.lessons[0].translate[0], { hint: 'x'.repeat(41) }), /too long/],
    ['the same English twice in the topic', (value) => (value.lessons[1].translate[0].en = value.lessons[0].translate[0].en), /same English/],
    ['lessons out of order', (value) => value.lessons.reverse(), /follow the topic's order/],
    ['a lesson that is not in the topic', (value) => (value.lessons[1].lesson = 'third'), /must be one of/],
    ['a few rewrites but fewer than four', (value) => (value.lessons[0].rewrite = [{ id: 'r01', task: 'Start with « Bien que ».', from: 'Il pleut.', fr: "Bien qu'il pleuve.", note: 'x' }] as never), /needs at least 4/],
  ])('reports %s', (_name, change, message) => {
    const value = valid()
    change(value)
    expect(problems(value)).toMatch(message)
  })

  it('warns about a fix whose mistake a typed answer is forgiven (accents, a determiner’s gender)', () => {
    const warnings = (wrong: string, right: string) => {
      const value = valid()
      Object.assign(value.lessons[0].fix[0], { wrong, right })
      return checkTopicExercises('prepositions', value, topic).warnings.filter((warning) => warning.includes('first/f01'))
    }
    expect(warnings('Il était très contént.', 'Il était très content.')).toEqual([
      'prepositions/first/f01: the mistake is only accents, which typed answers are forgiven: typed with the mistake still in it (and without accents, say), it counts as fixed',
    ])
    // An accent that is grammar (fut / fût, a / à) is not forgiven, so it makes a fine fix item
    expect(warnings("Bien qu'il fut tard, ils dansèrent.", "Bien qu'il fût tard, ils dansèrent.")).toEqual([])
    expect(warnings('Il pense a toi.', 'Il pense à toi.')).toEqual([])
    expect(warnings('Il a récommencé à pleuvoir.', 'Il a recommencé à pleuvoir.').join()).toMatch(/only accents/)
    expect(warnings('Il a perdu son clé.', 'Il a perdu sa clé.').join()).toMatch(/only gender/)
    // A real mistake, and the fixture's, are not forgiven
    expect(warnings("J'ai commencé de lire.", "J'ai commencé à lire.")).toEqual([])
    expect(checkTopicExercises('prepositions', valid(), topic).warnings.join('\n')).not.toMatch(/forgiven/)
  })
})

describe('French sentences and word changes', () => {
  it('accepts French typography', () => {
    expect(frenchSentenceProblems('Il a dit : « Viens ! »')).toEqual([])
    expect(frenchSentenceProblems('Rendez-vous à 9:30 sur https://example.org/a?b.')).toEqual([])
  })

  it('counts the words a correction changes', () => {
    expect(wordChanges("J'ai commencé de lire.", "J'ai commencé à lire.")).toBe(1)
    expect(wordChanges('Il est parti.', 'Il est parti hier.')).toBe(1)
    expect(wordChanges('A b c.', 'A b c.')).toBe(0)
  })
})

describe('crossTopicDuplicates', () => {
  const topic = (slug: string, en: string, fr: string, wrong: string) => ({
    topic: slug,
    lessons: [
      {
        lesson: 'l',
        translate: [{ id: 't01', en, fr, note: 'n' }],
        fix: [{ id: 'f01', wrong, right: 'Juste.', why: 'w' }],
        rewrite: [],
      },
    ],
  })

  it('finds the same sentence in two topics, ignoring case and final punctuation', () => {
    const problems = crossTopicDuplicates([
      topic('a', 'I eat.', 'Je mange.', 'Je mangé.'),
      topic('b', 'i eat', 'Il dort.', 'Il dorment.'),
    ])
    expect(problems).toEqual(['b/l/t01: same English as a/l/t01'])
  })

  it('says nothing when every sentence is different', () => {
    expect(crossTopicDuplicates([topic('a', 'I eat.', 'Je mange.', 'Je mangé.'), topic('b', 'He sleeps.', 'Il dort.', 'Il dorment.')])).toEqual([])
  })
})
