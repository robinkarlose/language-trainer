/*
  Wrong options for multiple choice.
  They come from words with the same part of speech and a similar rank, so they
  are not obviously wrong. When there are not enough, the range widens.
*/
import type { Word } from '../types.ts'
import { shuffle, type Rng } from './random.ts'

/** How far apart (in rank) a wrong option may be, from tight to loose. */
const RANK_WINDOWS = [150, 400, 1000, Infinity]

/**
 * Picks `count` wrong options for `word`.
 * `labelOf` turns a word into the text shown as an option; options whose text matches
 * anything in `forbidden` (or each other) are skipped, so there are never duplicates.
 * Returns fewer than `count` only if the word list is too small.
 */
export function pickDistractors(
  word: Word,
  allWords: readonly Word[],
  count: number,
  rng: Rng,
  labelOf: (candidate: Word) => string,
  forbidden: readonly string[] = [],
): Word[] {
  const seen = new Set([...forbidden, labelOf(word)].map((label) => label.trim().toLowerCase()))

  // Group candidates into tiers: same part of speech first, and within that the closest ranks first.
  const tiers: Word[][] = []
  for (const samePos of [true, false]) {
    for (const [index, window] of RANK_WINDOWS.entries()) {
      const previousWindow = index === 0 ? -1 : RANK_WINDOWS[index - 1]
      tiers.push(
        allWords.filter((candidate) => {
          if (candidate.id === word.id) return false
          if ((candidate.pos === word.pos) !== samePos) return false
          const distance = Math.abs(candidate.rank - word.rank)
          return distance > previousWindow && distance <= window
        }),
      )
    }
  }

  // Widen tier by tier until the pool has enough different options, then pick randomly from the pool.
  const pool: Word[] = []
  const poolLabels = new Set<string>()
  for (const tier of tiers) {
    for (const candidate of tier) {
      const label = labelOf(candidate).trim().toLowerCase()
      if (seen.has(label) || poolLabels.has(label)) continue
      poolLabels.add(label)
      pool.push(candidate)
    }
    if (pool.length >= count) break
  }
  return shuffle(pool, rng).slice(0, count)
}
