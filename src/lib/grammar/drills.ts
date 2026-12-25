/*
  Which sentences a "tense in context" session asks. Language-neutral: the language's
  GrammarPack writes the questions.
*/
import type { DateString } from '../date.ts'
import { shuffle, type Rng } from '../quiz/random.ts'
import { isDue, type ItemProgress } from '../srs.ts'

export const DRILL_SIZE = 10

type Progress = Record<string, ItemProgress>

const isNew = (progress: Progress, id: string) => (progress[id]?.status ?? 'new') === 'new'

export function drillCounts(ids: readonly string[], progress: Progress, today: DateString): { due: number; fresh: number } {
  return {
    due: ids.filter((id) => progress[id] && isDue(progress[id], today)).length,
    fresh: ids.filter((id) => isNew(progress, id)).length,
  }
}

export type DrillPick = { id: string; kind: 'choice' | 'type' }

/**
 * Due items first (oldest first), then new ones in the set's order. When that is fewer than a
 * session, started items that are not due fill it (practice: they do not move the schedule).
 * New items are asked as a choice, started ones typed. The picks come back shuffled.
 */
export function drillSession(ids: readonly string[], progress: Progress, today: DateString, rng: Rng): DrillPick[] {
  const due = ids
    .filter((id) => progress[id] && isDue(progress[id], today))
    .sort((a, b) => ((progress[a]!.due ?? '') < (progress[b]!.due ?? '') ? -1 : 1))
  const fresh = ids.filter((id) => isNew(progress, id))
  const rest = shuffle(
    ids.filter((id) => !isNew(progress, id) && !due.includes(id)),
    rng,
  )
  const chosen = [...due, ...fresh, ...rest].slice(0, DRILL_SIZE)
  return shuffle(chosen, rng).map((id) => ({ id, kind: isNew(progress, id) ? 'choice' : 'type' }))
}
