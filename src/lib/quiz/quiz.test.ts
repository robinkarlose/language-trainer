import { describe, expect, it } from 'vitest'
import { french } from '../../languages/fr.ts'
import { WORDS } from './fixtures.ts'
import { blankOut } from './blank.ts'
import { pickDistractors } from './distractors.ts'
import { generateReviewQuiz, generateRoundQuiz } from './generate.ts'
import {
  completeThePhrase,
  fillInTheBlank,
  listening,
  pickTheWord,
  pickTheMeaning,
  typeTheWord,
} from './questionTypes.ts'
import { seededRandom } from './random.ts'
import { answerCurrent, createSession, currentQuestion, firstTryScore, isFinished, isRetry, missedWordIds, wordGrades } from './session.ts'
import type { MakeContext } from './types.ts'

const byId = (id: string) => WORDS.find((word) => word.id === `fr:${id}`)!
const context = (seed = 1, phraseMode: 'choice' | 'typed' = 'typed'): MakeContext => ({
  language: french,
  allWords: WORDS,
  rng: seededRandom(seed),
  phraseMode,
})

describe('blankOut', () => {
  it('blanks the first whole word, ignoring case', () => {
    expect(blankOut('Elle a pris une décision.', 'décision')).toBe('Elle a pris une _____.')
    expect(blankOut('Le chat est là', 'chat')).toBe('Le _____ est là')
  })
  it('does not blank part of another word and returns null when missing', () => {
    expect(blankOut('Un chaton dort', 'chat')).toBeNull()
    expect(blankOut("J'aime l’arbre", "l'arbre")).toBe("J'aime _____")
  })
})

describe('pickDistractors', () => {
  it('uses the same part of speech, never the answer, no duplicates', () => {
    const maison = byId('maison-n')
    const picked = pickDistractors(maison, WORDS, 3, seededRandom(3), (w) => w.display)
    expect(picked).toHaveLength(3)
    expect(picked.every((w) => w.pos === 'noun' && w.id !== maison.id)).toBe(true)
    expect(new Set(picked.map((w) => w.id)).size).toBe(3)
  })
  it('widens to other parts of speech when there are too few', () => {
    const bien = byId('bien-r') // only 1 other adverb
    const picked = pickDistractors(bien, WORDS, 3, seededRandom(3), (w) => w.display)
    expect(picked).toHaveLength(3)
    expect(picked.some((w) => w.pos === 'adv')).toBe(true)
  })
  it('skips candidates whose label is forbidden or duplicated', () => {
    const twins = [...WORDS, { ...byId('livre-n'), id: 'fr:twin', display: 'le livre' }]
    const picked = pickDistractors(byId('maison-n'), twins, 5, seededRandom(1), (w) => w.display, ['le chat'])
    const labels = picked.map((w) => w.display)
    expect(labels).not.toContain('le chat')
    expect(new Set(labels).size).toBe(labels.length)
  })
})

describe('question types', () => {
  it('pick the meaning: 4 unique options including the answer', () => {
    const q = pickTheMeaning.make(byId('prendre-v'), context())
    expect(q.options).toHaveLength(4)
    expect(new Set(q.options).size).toBe(4)
    expect(q.options).toContain('to take')
    expect(q.prompt.text).toBe('prendre')
    expect(q.check('to take').kind).toBe('correct')
    expect(q.check('to eat').kind).toBe('wrong')
  })
  it('pick the word: asks for the French word', () => {
    const q = pickTheWord.make(byId('maison-n'), context())
    expect(q.prompt.text).toBe('house')
    expect(q.prompt.instruction).toBe('Pick the French word')
    expect(q.answer).toBe('la maison')
    expect(q.options).toContain('la maison')
    expect(q.prompt.hint).toBe('noun, feminine')
  })
  it('type the word checks articles for nouns', () => {
    const q = typeTheWord.make(byId('maison-n'), context())
    expect(q.input).toBe('text')
    expect(q.answer).toBe('la maison')
    expect(q.check('maison').kind).toBe('correct')
    expect(q.check('le maison').kind).toBe('gender')
    const verb = typeTheWord.make(byId('prendre-v'), context())
    expect(verb.prompt.hint).toBeUndefined()
    expect(verb.check('prendre').kind).toBe('correct')
  })
  it('cloze blanks the example and shows the English', () => {
    const q = fillInTheBlank.make(byId('decision-n'), context())
    expect(q.prompt.text).toBe('Elle a pris une _____ difficile.')
    expect(q.prompt.translation).toBe('She made a difficult decision.')
    expect(q.check('decision').kind).toBe('accent')
  })
  it('complete the phrase: typed and choice', () => {
    const word = byId('decision-n')
    expect(completeThePhrase.canMake(byId('maison-n'), context())).toBe(false)
    const typed = completeThePhrase.make(word, context(1, 'typed'))
    expect(typed.input).toBe('text')
    expect(typed.prompt.text).toBe('prendre une _____')
    expect(typed.prompt.translation).toBe('to make a decision')
    expect(typed.check('décision').kind).toBe('correct')
    const choice = completeThePhrase.make(word, context(1, 'choice'))
    expect(choice.input).toBe('choice')
    expect(choice.options).toHaveLength(4)
    expect(choice.options).toContain('décision')
  })
  it('complete the phrase: a conjugated blank is always typed, so it cannot stand out among the options', () => {
    const souvenir = { ...byId('prendre-v'), id: 'fr:souvenir-v', lemma: 'souvenir', display: 'se souvenir',
      collocations: [{ phrase: 'si je me souviens bien', en: 'if I remember rightly', blank: 'souviens' }] }
    const q = completeThePhrase.make(souvenir, context(1, 'choice'))
    expect(q.input).toBe('text')
    expect(q.check('souviens').kind).toBe('correct')
  })
  it('listening is audio only', () => {
    const q = listening.make(byId('chat-n'), context())
    expect(q.prompt.audioOnly).toBe(true)
    expect(q.prompt.text).toBeUndefined()
    expect(q.prompt.speak).toBe('le chat')
    expect(q.options).toHaveLength(4)
    expect(q.check(q.answer).kind).toBe('correct')
  })
  it('is deterministic for the same seed', () => {
    const a = pickTheMeaning.make(byId('prendre-v'), context(7))
    const b = pickTheMeaning.make(byId('prendre-v'), context(7))
    expect(a.options).toEqual(b.options)
  })
})

describe('generateRoundQuiz', () => {
  const round = WORDS.slice(0, 10)
  it('makes 10 to 15 questions covering every word, with unique ids', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const quiz = generateRoundQuiz(round, WORDS, french, { rng: seededRandom(seed) })
      expect(quiz.length).toBeGreaterThanOrEqual(10)
      expect(quiz.length).toBeLessThanOrEqual(15)
      expect(new Set(quiz.map((q) => q.wordId))).toEqual(new Set(round.map((w) => w.id)))
      expect(new Set(quiz.map((q) => q.id)).size).toBe(quiz.length)
    }
  })
  it('mixes question types and only phrase questions for words with phrases', () => {
    const quiz = generateRoundQuiz(round, WORDS, french, { rng: seededRandom(5) })
    expect(new Set(quiz.map((q) => q.type)).size).toBeGreaterThanOrEqual(3)
    for (const q of quiz.filter((x) => x.type === 'phrase')) {
      expect(WORDS.find((word) => word.id === q.wordId)?.collocations.length).toBeGreaterThan(0)
    }
  })
  it('is repeatable with the same seed', () => {
    const a = generateRoundQuiz(round, WORDS, french, { rng: seededRandom(9) }).map((q) => q.id)
    const b = generateRoundQuiz(round, WORDS, french, { rng: seededRandom(9) }).map((q) => q.id)
    expect(a).toEqual(b)
  })
})

describe('generateReviewQuiz', () => {
  it('asks one question per word and mixes in phrase questions', () => {
    const words = [byId('decision-n'), byId('prendre-v'), byId('maison-n')]
    const quiz = generateReviewQuiz(words, WORDS, french, { rng: seededRandom(2), phraseShare: 1 })
    expect(quiz).toHaveLength(3)
    expect(quiz.filter((q) => q.type === 'phrase').map((q) => q.wordId).sort()).toEqual(['fr:decision-n', 'fr:prendre-v'])
    expect(quiz.find((q) => q.wordId === 'fr:maison-n')?.type).not.toBe('phrase')
  })
})

describe('quiz session', () => {
  const quiz = generateRoundQuiz(WORDS.slice(0, 10), WORDS, french, { rng: seededRandom(4) })

  it('asks wrong answers again at the end until correct', () => {
    let session = createSession(quiz)
    const first = currentQuestion(session)!
    session = answerCurrent(session, false)
    expect(session.queue).toHaveLength(quiz.length)
    expect(session.queue.at(-1)).toBe(first)
    expect(currentQuestion(session)).not.toBe(first)

    // answer everything else correctly, then the retry
    while (currentQuestion(session) !== first) session = answerCurrent(session, true)
    expect(isRetry(session)).toBe(true)
    session = answerCurrent(session, false) // wrong again: back to the end
    expect(session.queue).toEqual([first])
    session = answerCurrent(session, true)
    expect(isFinished(session)).toBe(true)
  })

  it('keeps only the first try for score and grades', () => {
    let session = createSession(quiz)
    const first = currentQuestion(session)!
    session = answerCurrent(session, false)
    while (!isFinished(session)) session = answerCurrent(session, true)

    expect(firstTryScore(session)).toBe(quiz.length - 1)
    expect(session.total).toBe(quiz.length)
    expect(missedWordIds(session)).toEqual([first.wordId])
    const grades = wordGrades(session)
    expect(grades.find((g) => g.wordId === first.wordId)?.grade).toBe('again')
    expect(grades.filter((g) => g.grade === 'good')).toHaveLength(grades.length - 1)
  })

  it('does not change the old session object', () => {
    const session = createSession(quiz)
    answerCurrent(session, false)
    expect(session.queue).toHaveLength(quiz.length)
    expect(session.firstTries).toHaveLength(0)
  })
})
