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

/*
  Section keys name a section in URLs and between screens,
  for example /study?section=general-3 or /quiz?section=level-b1.
*/
export type SectionRef = { kind: 'rank'; section: RankSection } | { kind: 'level'; level: Level }

export function rankSectionKey(section: RankSection | number): string {
  const number = typeof section === 'number' ? section : section.number
  return `general-${number}`
}

export function levelSectionKey(level: Level): string {
  return `level-${level.toLowerCase()}`
}

export function sectionKey(ref: SectionRef): string {
  return ref.kind === 'rank' ? rankSectionKey(ref.section) : levelSectionKey(ref.level)
}

/** Reads a key such as "general-3" or "level-b1". Undefined if it is not valid. */
export function parseSectionKey(key: string | null | undefined): SectionRef | undefined {
  if (!key) return undefined
  const rankMatch = /^general-(\d+)$/.exec(key)
  if (rankMatch) {
    const section = findRankSection(rankMatch[1])
    return section ? { kind: 'rank', section } : undefined
  }
  const levelMatch = /^level-([a-c][12])$/i.exec(key)
  if (levelMatch) {
    const level = findLevel(levelMatch[1])
    return level ? { kind: 'level', level } : undefined
  }
  return undefined
}

/** A short label, for example "Words 1001–1500" or "Level B1". */
export function sectionTitle(ref: SectionRef): string {
  return ref.kind === 'rank' ? `Words ${ref.section.label}` : `Level ${ref.level}`
}

/** The section's own page, for example "/general/3" or "/levels/b1". */
export function sectionPath(ref: SectionRef): string {
  return ref.kind === 'rank' ? `/general/${ref.section.number}` : `/levels/${ref.level.toLowerCase()}`
}
