/*
  How the 5,000 words are split up for browsing (spec section 4):
  10 frequency sections of 500 words, and the six CEFR levels.
*/

export const TOTAL_WORDS = 5000
export const RANK_SECTION_SIZE = 500

export type RankSection = {
  /** 1 to 10 */
  number: number
  firstRank: number
  lastRank: number
  /** For example "501–1000" */
  label: string
}

export const RANK_SECTIONS: readonly RankSection[] = Array.from(
  { length: TOTAL_WORDS / RANK_SECTION_SIZE },
  (_, i) => {
    const firstRank = i * RANK_SECTION_SIZE + 1
    const lastRank = (i + 1) * RANK_SECTION_SIZE
    return { number: i + 1, firstRank, lastRank, label: `${firstRank}–${lastRank}` }
  },
)

/** Finds a section from a URL parameter such as "3". Undefined unless it is 1 to 10. */
export function findRankSection(param: string | undefined): RankSection | undefined {
  if (!param || !/^\d+$/.test(param)) return undefined
  return RANK_SECTIONS.find((section) => section.number === Number(param))
}

export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const
export type Level = (typeof LEVELS)[number]

export const LEVEL_NAMES: Record<Level, string> = {
  A1: 'Beginner',
  A2: 'Elementary',
  B1: 'Intermediate',
  B2: 'Upper intermediate',
  C1: 'Advanced',
  C2: 'Proficient',
}

/** Finds a level from a URL parameter such as "b2" (any letter case). Undefined if unknown. */
export function findLevel(param: string | undefined): Level | undefined {
  const upper = param?.toUpperCase()
  return LEVELS.find((level) => level === upper)
}
