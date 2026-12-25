/*
  Building a whole quiz from a list of words.
    generateRoundQuiz:  the quiz at the end of a 10-word round (spec section 5)
    generateReviewQuiz: a review session, mixing in phrase questions (spec section 7)
*/
import type { LanguagePack } from '../../languages/types.ts'
import type { Word, WordEntry } from '../types.ts'
import { defaultQuestionTypes } from './questionTypes.ts'
import { randomInt, shuffle, type Rng } from './random.ts'
import type { MakeContext, Question, QuestionType } from './types.ts'

export type GenerateOptions = {
  /** Random function. Defaults to Math.random; tests pass seededRandom(n). */
  rng?: Rng
  /** Question types to use. Defaults to the six from spec section 6. */
  types?: readonly QuestionType[]
  /** "choice" = complete-the-phrase gives 4 options, "typed" = learner types it. */
  phraseMode?: 'choice' | 'typed'
}

export type RoundQuizOptions = GenerateOptions & {
  /** Fewest questions (default 10). A round always asks at least one question per word. */
  minQuestions?: number
  /** Most questions (default 15). Only exceeded if there are more words than this. */
  maxQuestions?: number
}

export type ReviewQuizOptions = GenerateOptions & {
  /** Chance (0 to 1) that a word with phrases gets a phrase question. Default 0.4. */
  phraseShare?: number
}

/** The type ids that count as "phrase" questions. */
const PHRASE_TYPE = 'phrase'

/** Picks the supported type that has been used least so far, so the quiz stays mixed. */
function pickLeastUsed(candidates: QuestionType[], usage: Map<string, number>, rng: Rng): QuestionType {
  const fewest = Math.min(...candidates.map((candidate) => usage.get(candidate.type) ?? 0))
  const leastUsed = candidates.filter((candidate) => (usage.get(candidate.type) ?? 0) === fewest)
  return shuffle(leastUsed, rng)[0]
}

/** Reorders so the same word is not asked twice in a row when it can be avoided. */
function spreadOutWords(questions: Question[]): Question[] {
  const result = [...questions]
  for (let i = 1; i < result.length; i++) {
    if (result[i].wordId !== result[i - 1].wordId) continue
    const swapWith = result.findIndex(
      (other, j) => j > i && other.wordId !== result[i - 1].wordId && other.wordId !== result[i + 1]?.wordId,
    )
    if (swapWith !== -1) [result[i], result[swapWith]] = [result[swapWith], result[i]]
  }
  return result
}

/**
 * The quiz after a round: 10 to 15 mixed questions that cover every word of the round.
 * Each word gets one question first, then extra questions (a different type each time) fill up to the target.
 */
export function generateRoundQuiz(
  roundWords: readonly Word[],
  allWords: readonly WordEntry[],
  language: LanguagePack,
  options: RoundQuizOptions = {},
): Question[] {
  const { rng = Math.random, types = defaultQuestionTypes, phraseMode = 'choice' } = options
  const { minQuestions = 10, maxQuestions = 15 } = options
  const context: MakeContext = { language, allWords, rng, phraseMode }

  const usage = new Map<string, number>()
  const usedForWord = new Map<string, Set<string>>()
  const questions: Question[] = []

  const ask = (word: Word, type: QuestionType) => {
    questions.push(type.make(word, context))
    usage.set(type.type, (usage.get(type.type) ?? 0) + 1)
    if (!usedForWord.has(word.id)) usedForWord.set(word.id, new Set())
    usedForWord.get(word.id)?.add(type.type)
  }

  // Pass 1: every word gets one question.
  const shuffledWords = shuffle(roundWords, rng)
  for (const word of shuffledWords) {
    const supported = types.filter((type) => type.canMake(word, context))
    if (supported.length > 0) ask(word, pickLeastUsed(supported, usage, rng))
  }

  // Pass 2: extra questions (a type not yet used for that word) until we reach the target.
  const target = Math.min(maxQuestions, Math.max(minQuestions, roundWords.length + randomInt(0, 3, rng)))
  let addedInPass = true
  while (questions.length < target && addedInPass) {
    addedInPass = false
    for (const word of shuffledWords) {
      if (questions.length >= target) break
      const alreadyUsed = usedForWord.get(word.id) ?? new Set<string>()
      const supported = types.filter((type) => !alreadyUsed.has(type.type) && type.canMake(word, context))
      if (supported.length === 0) continue
      ask(word, pickLeastUsed(supported, usage, rng))
      addedInPass = true
    }
  }

  return spreadOutWords(shuffle(questions, rng))
}

/**
 * A review session: one question per word, shuffled.
 * Words with phrases often get a phrase question, so words are practised in context (spec section 7).
 */
export function generateReviewQuiz(
  words: readonly Word[],
  allWords: readonly WordEntry[],
  language: LanguagePack,
  options: ReviewQuizOptions = {},
): Question[] {
  const { rng = Math.random, types = defaultQuestionTypes, phraseMode = 'typed', phraseShare = 0.4 } = options
  const context: MakeContext = { language, allWords, rng, phraseMode }

  const usage = new Map<string, number>()
  const questions: Question[] = []

  for (const word of words) {
    const supported = types.filter((type) => type.canMake(word, context))
    if (supported.length === 0) continue
    const phraseType = supported.find((type) => type.type === PHRASE_TYPE)
    const others = supported.filter((type) => type.type !== PHRASE_TYPE)

    const wantPhrase = phraseType !== undefined && rng() < phraseShare
    const chosen = wantPhrase || others.length === 0 ? (phraseType as QuestionType) : pickLeastUsed(others, usage, rng)
    questions.push(chosen.make(word, context))
    usage.set(chosen.type, (usage.get(chosen.type) ?? 0) + 1)
  }

  return spreadOutWords(shuffle(questions, rng))
}
