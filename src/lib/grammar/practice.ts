/*
  Building a conjugation quiz (GRAMMAR SPEC.md 9.1 and 9.2). Language-neutral: the language's
  PracticeInfo says what exists and writes the questions.
*/
import type { Question } from '../quiz/types.ts'
import { shuffle, type Rng } from '../quiz/random.ts'
import { isDue, type ItemProgress } from '../srs.ts'
import type { DateString } from '../date.ts'
import type { MissedConjugation, PracticeInfo, PracticeKind } from './types.ts'

export const PRACTICE_SIZE = 15
export const PRACTICE_NEW = 10
/** How many questions about recognised-only tenses, when other tenses are chosen too. */
const RECOGNITION = 3
/** Share of "which tense?" questions. */
const TENSE_SHARE = 0.2

export type ConjugationQuiz = {
  questions: Question[]
  /** Item ids whose answers go to the scheduler. */
  scheduled: ReadonlySet<string>
  /** By item id, for the results screen. */
  missed: ReadonlyMap<string, MissedConjugation>
}

type Progress = Record<string, ItemProgress>

/** A quiz being put together: no two questions about the same item and person. */
function builder(practice: PracticeInfo, progress: Progress, rng: Rng) {
  const questions: Question[] = []
  const asked = new Set<string>()
  const scheduled = new Set<string>()
  const missed = new Map<string, MissedConjugation>()

  return {
    questions,
    scheduled,
    missed,
    /** `graded`: this answer counts for the schedule (only ever the item's first question). */
    ask(id: string, graded: boolean, recognise = false): boolean {
      const item = practice.parseItem(id)
      if (!item) return false
      const status = progress[id]?.status ?? 'new'
      const kind: PracticeKind =
        recognise || !practice.isScheduled(item.tense) || rng() < TENSE_SHARE
          ? 'tense'
          : status === 'new' ? 'choice' : 'type'
      for (let attempt = 0; attempt < 8; attempt++) {
        const built = practice.question(item, kind, rng)
        if (!built) return false
        if (asked.has(built.question.id)) continue
        asked.add(built.question.id)
        questions.push(built.question)
        missed.set(id, built.missed)
        if (graded && practice.isScheduled(item.tense)) scheduled.add(id)
        return true
      }
      return false
    },
  }
}

/** The Daily Review's conjugations: one question per due item, all scheduled. */
export function conjugationReview(practice: PracticeInfo, ids: readonly string[], progress: Progress, rng: Rng): ConjugationQuiz {
  const quiz = builder(practice, progress, rng)
  for (const id of ids) quiz.ask(id, true)
  return { questions: shuffle(quiz.questions, rng), scheduled: quiz.scheduled, missed: quiz.missed }
}

type PracticeChoice = {
  tenses: readonly string[]
  /** Most common first */
  verbIds: readonly string[]
  progress: Progress
  today: DateString
  rng: Rng
}

/**
 * A practice round of 15: due items first, then up to 10 new ones (most common verbs first),
 * then other started items. When the selection has too few, more questions follow that do not
 * touch the schedule, so no more than 10 new items are ever added at once.
 */
export function conjugationPractice(practice: PracticeInfo, choice: PracticeChoice): ConjugationQuiz {
  const { tenses, verbIds, progress, today, rng } = choice
  const quiz = builder(practice, progress, rng)

  const all = verbIds.flatMap((verbId) =>
    tenses
      .filter((tense) => practice.exists({ verbId, tense }))
      .map((tense) => ({ id: practice.itemId(verbId, tense), scheduled: practice.isScheduled(tense) })),
  )
  const pool = all.filter((entry) => entry.scheduled).map((entry) => entry.id)
  const recognised = shuffle(all.filter((entry) => !entry.scheduled).map((entry) => entry.id), rng)

  // Leave room for the recognised-only tenses, if any were chosen.
  const room = PRACTICE_SIZE - (pool.length > 0 ? Math.min(RECOGNITION, recognised.length) : 0)
  const fill = (ids: readonly string[], graded: boolean, limit: number) => {
    let added = 0
    for (const id of ids) {
      if (added >= limit || quiz.questions.length >= room) return
      if (quiz.ask(id, graded)) added++
    }
  }

  const status = (id: string) => progress[id]?.status ?? 'new'
  const due = pool
    .filter((id) => progress[id] && isDue(progress[id], today))
    .sort((a, b) => ((progress[a].due ?? '') < (progress[b].due ?? '') ? -1 : 1))
  const fresh = pool.filter((id) => status(id) === 'new')
  const started = shuffle(pool.filter((id) => status(id) !== 'new' && !due.includes(id)), rng)

  fill(due, true, room)
  fill(fresh, true, PRACTICE_NEW)
  fill(started, true, room)
  // Still short: more of the selection, for practice only.
  const taken = new Set(quiz.questions.map((question) => question.wordId))
  fill(fresh.filter((id) => !taken.has(id)), false, room)

  for (const id of recognised) {
    if (quiz.questions.length >= PRACTICE_SIZE) break
    quiz.ask(id, false)
  }
  // A tiny selection (one verb, one tense): ask other persons.
  for (let pass = 0; pass < 8 && quiz.questions.length < PRACTICE_SIZE; pass++) {
    for (const { id } of all) {
      if (quiz.questions.length >= PRACTICE_SIZE) break
      quiz.ask(id, false, rng() < TENSE_SHARE)
    }
  }

  return { questions: shuffle(quiz.questions, rng), scheduled: quiz.scheduled, missed: quiz.missed }
}
