import { describe, expect, it } from 'vitest'
import { EASE_FLOOR, gradeForQuizAnswer, gradeProgress, isDue, knownProgress, newProgress, unmarkedProgress } from './srs.ts'
import type { ItemProgress } from './srs.ts'
import type { Grade } from './types.ts'

const D1 = '2025-01-01'

/** Grades on a series of days, one grade per day, returning the final progress. */
function run(grades: Grade[]): ItemProgress {
  let progress = newProgress()
  let day = new Date(2025, 0, 1)
  for (const grade of grades) {
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
    progress = gradeProgress(progress, grade, date).progress
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + Math.max(1, progress.interval))
  }
  return progress
}

describe('first intervals', () => {
  it('goes 1 -> 3 -> 7 days then multiplies by ease', () => {
    expect(run(['good']).interval).toBe(1)
    expect(run(['good', 'good']).interval).toBe(3)
    expect(run(['good', 'good', 'good']).interval).toBe(7)
    expect(run(['good', 'good', 'good', 'good']).interval).toBe(18) // 7 x 2.5 = 17.5
    expect(run(['good', 'good', 'good', 'good', 'good']).interval).toBe(45) // 18 x 2.5
  })

  it('sets the due date from the interval and status from the interval', () => {
    const first = gradeProgress(newProgress(), 'good', D1).progress
    expect(first).toMatchObject({ status: 'learning', interval: 1, due: '2025-01-02', reps: 1, lastReviewed: D1 })
  })
})

describe('grades', () => {
  const at = (interval: number, status: ItemProgress['status'] = 'review'): ItemProgress => ({
    ...newProgress(),
    status,
    interval,
    due: D1,
    lastReviewed: '2024-12-01',
  })

  it('hard multiplies by 1.2 and lowers ease', () => {
    const next = gradeProgress(at(10), 'hard', D1).progress
    expect(next.interval).toBe(12)
    expect(next.ease).toBe(2.35)
  })

  it('good multiplies by ease and keeps ease', () => {
    const next = gradeProgress(at(10), 'good', D1).progress
    expect(next.interval).toBe(25)
    expect(next.ease).toBe(2.5)
  })

  it('easy multiplies by ease x 1.3 and raises ease', () => {
    const next = gradeProgress(at(10), 'easy', D1).progress
    expect(next.interval).toBe(33) // 10 x 2.5 x 1.3 = 32.5
    expect(next.ease).toBe(2.65)
  })

  it('easy is always longer than good, even on the first steps', () => {
    expect(gradeProgress(newProgress(), 'easy', D1).progress.interval).toBe(2)
  })

  it('again is due tomorrow and asks the UI to requeue', () => {
    const result = gradeProgress(at(10), 'again', D1)
    expect(result.requeue).toBe(true)
    expect(result.progress).toMatchObject({ interval: 0, due: '2025-01-02', status: 'learning', ease: 2.3 })
  })

  it('other grades do not requeue', () => {
    for (const grade of ['hard', 'good', 'easy'] as const) {
      expect(gradeProgress(at(10), grade, D1).requeue).toBe(false)
    }
  })

  it('never lets ease go below the floor', () => {
    let progress = at(10)
    for (let i = 0; i < 20; i++) {
      progress = gradeProgress({ ...progress, lastReviewed: '2024-01-01' }, 'again', D1).progress
    }
    expect(progress.ease).toBe(EASE_FLOOR)
  })

  it('does not mutate its input', () => {
    const before = at(10)
    const copy = { ...before }
    gradeProgress(before, 'good', D1)
    expect(before).toEqual(copy)
  })
})

describe('mastered and lapses', () => {
  it('becomes review at 7 days and mastered at 21 days or more', () => {
    expect(gradeProgress({ ...newProgress(), status: 'learning', interval: 3 }, 'good', D1).progress.status).toBe('review')
    const nearly = { ...newProgress(), status: 'review' as const, interval: 8 }
    expect(gradeProgress(nearly, 'good', D1).progress).toMatchObject({ interval: 20, status: 'review' })
    const enough = { ...newProgress(), status: 'review' as const, interval: 9 }
    expect(gradeProgress(enough, 'good', D1).progress).toMatchObject({ interval: 23, status: 'mastered' })
  })

  it('counts a lapse only for an item that had graduated', () => {
    const learning = { ...newProgress(), status: 'learning' as const, interval: 3 }
    expect(gradeProgress(learning, 'again', D1).progress.lapses).toBe(0)
    expect(gradeProgress(newProgress(), 'again', D1).progress.lapses).toBe(0)
    const review = { ...newProgress(), status: 'review' as const, interval: 10 }
    expect(gradeProgress(review, 'again', D1).progress.lapses).toBe(1)
    const mastered = { ...newProgress(), status: 'mastered' as const, interval: 40, lapses: 2 }
    expect(gradeProgress(mastered, 'again', D1).progress.lapses).toBe(3)
  })

  it('restarts the 1-3-7 steps after a lapse', () => {
    const lapsed = gradeProgress({ ...newProgress(), status: 'mastered', interval: 40 }, 'again', D1).progress
    expect(gradeProgress(lapsed, 'good', '2025-01-02').progress.interval).toBe(1)
  })
})

describe('same-day rule', () => {
  it('ignores a second good the same day', () => {
    const first = gradeProgress(newProgress(), 'good', D1).progress
    const second = gradeProgress(first, 'good', D1)
    expect(second.progress).toBe(first)
    expect(second.requeue).toBe(false)
  })

  it('after again, a later good the same day leaves it due tomorrow', () => {
    const failed = gradeProgress(newProgress(), 'again', D1).progress
    const again2 = gradeProgress(failed, 'again', D1)
    expect(again2.progress).toBe(failed)
    expect(again2.requeue).toBe(true)
    expect(gradeProgress(failed, 'good', D1).progress).toBe(failed)
  })
})

describe('quiz answers', () => {
  it('maps wrong to again and right to good', () => {
    expect(gradeForQuizAnswer(false)).toBe('again')
    expect(gradeForQuizAnswer(true)).toBe('good')
  })
})

describe('known items', () => {
  it('are never due and ignore grades', () => {
    const known = knownProgress()
    expect(isDue(known, '2099-01-01')).toBe(false)
    const result = gradeProgress(known, 'again', D1)
    expect(result.progress).toBe(known)
    expect(result.requeue).toBe(false)
  })

  it('return to new when unmarked', () => {
    expect(unmarkedProgress(knownProgress())).toEqual(newProgress())
  })
})

describe('isDue', () => {
  it('is due on and after the due date, never for new items', () => {
    const p = gradeProgress(newProgress(), 'good', D1).progress // due 2025-01-02
    expect(isDue(p, D1)).toBe(false)
    expect(isDue(p, '2025-01-02')).toBe(true)
    expect(isDue(p, '2025-02-01')).toBe(true)
    expect(isDue(newProgress(), D1)).toBe(false)
  })
})
