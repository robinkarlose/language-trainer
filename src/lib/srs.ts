/*
  Spaced-repetition scheduler (spec section 7). Works on ANY item id: words now, grammar later.
  Everything here is a pure function: there is no hidden clock, so you always pass `today`
  as a local date string "YYYY-MM-DD".

  THE EXACT NUMBERS
  - A new item starts with ease 2.5, interval 0 days and no due date.
  - Ease (SM-2 style) after each grade: again -0.20, hard -0.15, good +0, easy +0.15.
    It never drops below 1.3 (EASE_FLOOR). The interval is worked out with the ease BEFORE the change.
  - Intervals are whole days:
      Again: interval becomes 0 and the item is due TOMORROW. The UI should also put the card
             back in the current session (see `requeue` in GradeResult).
      Hard:  round(interval x 1.2), at least 1.
      Good:  first steps 1 -> 3 -> 7 days (from interval below 1 give 1, below 3 give 3,
             below 7 give 7); from 7 days up it is round(interval x ease).
      Easy:  round(interval x ease x 1.3), and always at least one day more than Good would give.
  - Status follows the interval: below 7 days = "learning" (still on the 1-3-7 steps),
    7 to 20 days = "review", 21 days or more = "mastered" (MASTERED_INTERVAL).
  - A LAPSE is counted when Again is pressed on an item whose status was "review" or "mastered"
    (it had graduated from the learning steps). Again on a "learning" item is not a lapse.
    After a lapse the item starts the 1-3-7 steps again.
  - Known items ("I already know this") skip learning, are never due, and ignore grades.
    Unmarking returns them to a fresh "new" item.

  SAME-DAY RULE: if an item was already graded today, later Hard/Good/Easy grades the same day
  change nothing (flashcards and then a quiz on the same day must not advance an item twice).
  Again still works, but a second Again the same day changes nothing more.

  QUIZ ANSWERS: a quiz answer updates the schedule too. Wrong = 'again', right = 'good'.
  Use gradeForQuizAnswer(correct) to get the grade, then call the usual grading function.
*/
import { addDays } from './date.ts'
import type { DateString } from './date.ts'
import type { Grade, ItemStatus } from './types.ts'

export const START_EASE = 2.5
export const EASE_FLOOR = 1.3
/** Interval (days) from which an item counts as mastered. */
export const MASTERED_INTERVAL = 21
/** Interval (days) from which an item has graduated from learning to review. */
export const GRADUATED_INTERVAL = 7

/** How much each grade changes the ease. */
const EASE_CHANGE: Record<Grade, number> = { again: -0.2, hard: -0.15, good: 0, easy: 0.15 }

export type ItemProgress = {
  status: ItemStatus
  /** Growth factor for the interval, 1.3 or more. */
  ease: number
  /** Days until the next review (0 = not scheduled yet or just failed). */
  interval: number
  /** Next review date "YYYY-MM-DD"; null if new or known. */
  due: DateString | null
  /** Times the learner forgot an item that had already graduated. */
  lapses: number
  /** Number of gradings that counted. */
  reps: number
  /** Date of the last counted grading; null if never. */
  lastReviewed: DateString | null
}

export type GradeResult = {
  progress: ItemProgress
  /** True after Again: the UI should show this card again later in the SAME session. */
  requeue: boolean
}

export function newProgress(): ItemProgress {
  return { status: 'new', ease: START_EASE, interval: 0, due: null, lapses: 0, reps: 0, lastReviewed: null }
}

/** The status that goes with an interval (used for items that are being scheduled). */
export function statusForInterval(interval: number): ItemStatus {
  if (interval >= MASTERED_INTERVAL) return 'mastered'
  if (interval >= GRADUATED_INTERVAL) return 'review'
  return 'learning'
}

/** The next "Good" interval: the 1 -> 3 -> 7 steps, then multiply by the ease. */
function goodInterval(interval: number, ease: number): number {
  if (interval < 1) return 1
  if (interval < 3) return 3
  if (interval < GRADUATED_INTERVAL) return 7
  return Math.round(interval * ease)
}

function nextInterval(interval: number, ease: number, grade: Grade): number {
  switch (grade) {
    case 'again':
      return 0
    case 'hard':
      return Math.max(1, Math.round(interval * 1.2))
    case 'good':
      return goodInterval(interval, ease)
    case 'easy':
      return Math.max(goodInterval(interval, ease) + 1, Math.round(interval * ease * 1.3))
  }
}

/** Applies one grade and returns the new progress plus whether to requeue the card. */
export function gradeProgress(current: ItemProgress, grade: Grade, today: DateString): GradeResult {
  // Known items are outside the schedule.
  if (current.status === 'known') return { progress: current, requeue: false }

  // Same-day rule (see top of file).
  const gradedToday = current.status !== 'new' && current.lastReviewed === today
  if (gradedToday) {
    const alreadyFailedToday = grade === 'again' && current.interval === 0
    return { progress: current, requeue: alreadyFailedToday }
  }

  const interval = nextInterval(current.interval, current.ease, grade)
  const ease = Math.max(EASE_FLOOR, Math.round((current.ease + EASE_CHANGE[grade]) * 100) / 100)
  const hadGraduated = current.status === 'review' || current.status === 'mastered'
  const lapsed = grade === 'again' && hadGraduated

  const progress: ItemProgress = {
    status: statusForInterval(interval),
    ease,
    interval,
    // Again (interval 0) is still due tomorrow, so the due date is at least 1 day ahead.
    due: addDays(today, Math.max(1, interval)),
    lapses: current.lapses + (lapsed ? 1 : 0),
    reps: current.reps + 1,
    lastReviewed: today,
  }
  return { progress, requeue: grade === 'again' }
}

/** Quiz answers use the same schedule: wrong = Again, right = Good. */
export function gradeForQuizAnswer(correct: boolean): Grade {
  return correct ? 'good' : 'again'
}

/** "I already know this": skips learning and is never due. */
export function knownProgress(): ItemProgress {
  return { ...newProgress(), status: 'known' }
}

/** Undo "known": back to a fresh new item. */
export function unmarkedProgress(current: ItemProgress): ItemProgress {
  return current.status === 'known' ? newProgress() : current
}

/** Is this item due for review on `today`? New and known items are never due. */
export function isDue(progress: ItemProgress, today: DateString): boolean {
  if (progress.status === 'new' || progress.status === 'known') return false
  return progress.due !== null && progress.due <= today
}
