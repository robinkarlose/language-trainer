/*
  "Build the sentence": the easy first form of a translate exercise. The learner puts the words
  of the model answer in order by tapping tiles. A tile is a word as written, with the
  punctuation next to it ("hier,", "viens ?"), and the first word keeps its capital letter.
*/
import type { AnswerResult } from '../answers.ts'
import { shuffle, type Rng } from '../quiz/random.ts'
import { sentenceTokens } from '../wordDiff.ts'

export function sentenceTiles(sentence: string): string[] {
  return sentenceTokens(sentence, { splitElision: false }).map((token) => token.text)
}

/** Tiles that look the same are the same: case and the kind of apostrophe or space do not count. */
const tileKey = (tile: string) => tile.normalize('NFC').toLowerCase().replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ')
const keysOf = (sentence: string) => sentenceTiles(sentence).map(tileKey)
const sameTiles = (a: readonly string[], b: readonly string[]) => [...a].sort().join('\n') === [...b].sort().join('\n')

/** The tiles in a random order that is never the answer itself (unless every tile looks the same). */
export function shuffleTiles(tiles: readonly string[], rng: Rng): string[] {
  const inOrder = tiles.map(tileKey).join('\n')
  if (new Set(tiles.map(tileKey)).size < 2) return [...tiles]
  for (let attempt = 0; attempt < 10; attempt++) {
    const shuffled = shuffle(tiles, rng)
    if (shuffled.map(tileKey).join('\n') !== inOrder) return shuffled
  }
  return [...tiles.slice(1), tiles[0]]
}

/**
 * The placed tiles, joined with spaces (`response`), against the accepted answers (the model
 * first): right in the model's order, or in another accepted answer's order when that answer
 * is made of exactly the same tiles.
 */
export function checkTiles(response: string, accepted: readonly string[]): AnswerResult {
  const [model] = accepted
  const tiles = keysOf(model)
  const given = keysOf(response).join('\n')
  const match = accepted.find((answer) => {
    const keys = keysOf(answer)
    return sameTiles(keys, tiles) && keys.join('\n') === given
  })
  return match !== undefined ? { kind: 'correct', expected: match } : { kind: 'wrong', expected: model }
}
