/*
  Wrong options for multiple choice.
  They come from words with the same part of speech and a similar rank, so they
  are not obviously wrong. When there are not enough, the range widens.
  A quiz asks for them dozens of times from 5,000 words: the words of each part of speech are
  grouped once per word list, and a wider range is looked at only when a narrower one is not enough.
*/
import type { WordEntry } from '../types.ts'
import { shuffle, type Rng } from './random.ts'

/** How far apart (in rank) a wrong option may be, from tight to loose. */
const RANK_WINDOWS = [150, 400, 1000, Infinity]

/** The words of each part of speech, in list order, grouped once per word list. */
const byPosCache = new WeakMap<readonly WordEntry[], ReadonlyMap<string, readonly WordEntry[]>>()

function wordsByPos(allWords: readonly WordEntry[]): ReadonlyMap<string, readonly WordEntry[]> {
  let groups = byPosCache.get(allWords)
  if (!groups) {
    const built = new Map<string, WordEntry[]>()
    for (const candidate of allWords) {
      const group = built.get(candidate.pos)
      if (group) group.push(candidate)
      else built.set(candidate.pos, [candidate])
    }
    groups = built
    byPosCache.set(allWords, groups)
  }
  return groups
}

/**
 * The candidates in tiers, built one at a time as they are asked for: same part of speech
 * first, and within that the closest ranks first; then the other parts of speech the same way.
 * Each tier keeps the list's order.
 */
function* tiersFor(word: WordEntry, allWords: readonly WordEntry[]): Generator<WordEntry[]> {
  const samePos = wordsByPos(allWords).get(word.pos) ?? []
  for (const same of [true, false]) {
    for (const [index, window] of RANK_WINDOWS.entries()) {
      const previousWindow = index === 0 ? -1 : RANK_WINDOWS[index - 1]
      const source = same ? samePos : allWords
      yield source.filter((candidate) => {
        if (candidate.id === word.id) return false
        if ((candidate.pos === word.pos) !== same) return false
        const distance = Math.abs(candidate.rank - word.rank)
        return distance > previousWindow && distance <= window
      })
    }
  }
}

/**
 * Picks `count` wrong options for `word`.
 * `labelOf` turns a word into the text shown as an option; options whose text matches
 * anything in `forbidden` (or each other) are skipped, so there are never duplicates.
 * Returns fewer than `count` only if the word list is too small.
 */
export function pickDistractors(
  word: WordEntry,
  allWords: readonly WordEntry[],
  count: number,
  rng: Rng,
  labelOf: (candidate: WordEntry) => string,
  forbidden: readonly string[] = [],
): WordEntry[] {
  const seen = new Set([...forbidden, labelOf(word)].map((label) => label.trim().toLowerCase()))

  // Widen tier by tier until the pool has enough different options, then pick randomly from the pool.
  const pool: WordEntry[] = []
  const poolLabels = new Set<string>()
  for (const tier of tiersFor(word, allWords)) {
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
