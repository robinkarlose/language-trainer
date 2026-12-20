/*
  The quiz session: a pure state machine (no React, no timers).
  Every function returns a NEW session and leaves the old one alone, so React state and tests are easy.

    let session = createSession(questions)
    currentQuestion(session)          // what to show
    session = answerCurrent(session, true)   // true if the answer counted as right
    isFinished(session)               // true when the queue is empty

  A wrong answer puts the question back at the END of the queue until it is answered correctly.
  Only the FIRST try of each question counts for the score and the schedule.
*/
import type { Grade } from '../types.ts'
import type { Question } from './types.ts'

export type QuizSession = {
  /** Questions still to ask. The first one is the current question. */
  queue: readonly Question[]
  /** How many different questions the quiz started with. */
  total: number
  /** First-try result of each question asked so far, in the order asked. */
  firstTries: readonly { questionId: string; wordId: string; correct: boolean }[]
}

export function createSession(questions: readonly Question[]): QuizSession {
  return { queue: questions, total: questions.length, firstTries: [] }
}

/** The question to show now, or undefined when the quiz is finished. */
export function currentQuestion(session: QuizSession): Question | undefined {
  return session.queue[0]
}

export function isFinished(session: QuizSession): boolean {
  return session.queue.length === 0
}

/** True when the current question is being asked again after a wrong answer. */
export function isRetry(session: QuizSession): boolean {
  const question = currentQuestion(session)
  return question !== undefined && session.firstTries.some((attempt) => attempt.questionId === question.id)
}

/**
 * Records the answer to the current question.
 * `correct` is true for a right answer (including right-with-accent-warning, or an "almost"
 * the learner chose to count as right).
 */
export function answerCurrent(session: QuizSession, correct: boolean): QuizSession {
  const [question, ...rest] = session.queue
  if (!question) return session

  const alreadyAsked = session.firstTries.some((attempt) => attempt.questionId === question.id)
  const firstTries = alreadyAsked
    ? session.firstTries
    : [...session.firstTries, { questionId: question.id, wordId: question.wordId, correct }]

  // Wrong: ask again at the end. Right: done with this question.
  const queue = correct ? rest : [...rest, question]
  return { ...session, queue, firstTries }
}

/** Number of questions answered correctly on the first try. */
export function firstTryScore(session: QuizSession): number {
  return session.firstTries.filter((attempt) => attempt.correct).length
}

/** Schedule updates: a word is "again" if any of its questions was wrong on the first try, otherwise "good". */
export function wordGrades(session: QuizSession): { wordId: string; grade: Grade }[] {
  const grades = new Map<string, Grade>()
  for (const attempt of session.firstTries) {
    if (!attempt.correct) grades.set(attempt.wordId, 'again')
    else if (!grades.has(attempt.wordId)) grades.set(attempt.wordId, 'good')
  }
  return [...grades].map(([wordId, grade]) => ({ wordId, grade }))
}

/** Ids of words with at least one first-try mistake, for the results screen. */
export function missedWordIds(session: QuizSession): string[] {
  return wordGrades(session)
    .filter((entry) => entry.grade === 'again')
    .map((entry) => entry.wordId)
}
