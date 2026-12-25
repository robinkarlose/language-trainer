/* The content tests of GRAMMAR SPEC.md section 11. */
import { describe, expect, it } from 'vitest'
import { TENSE_SLUGS } from './conjugate.ts'
import { GROUPS } from './groups.ts'
import { GUIDES } from './guides.ts'
import { COUNT_NOTE, MOODS, TENSES } from './tenses.ts'
import { TOPIC_OUTLINE } from './topics.ts'

const counted = TENSES.filter((tense) => tense.mood !== 'construction')

const countBy = (key: 'mood' | 'tag') => {
  const counts: Record<string, number> = {}
  for (const tense of counted) counts[tense[key]] = (counts[tense[key]] ?? 0) + 1
  return counts
}

/** The text without its marks. Fails on an unbalanced or empty mark. */
function plain(text: string): string {
  const rest = text.replace(/\*\*[^*]+\*\*/g, (mark) => mark.slice(2, -2)).replace(/\*[^*]+\*/g, (mark) => mark.slice(1, -1))
  expect(rest, text).not.toContain('*')
  return rest
}

/** Every string anywhere inside a value. */
function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value]
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings)
  return []
}

describe('tenses', () => {
  it('has 21 tenses with the right number per mood and tag', () => {
    expect(counted).toHaveLength(21)
    expect(countBy('mood')).toEqual({ indicatif: 8, subjonctif: 4, conditionnel: 3, imperatif: 2, infinitif: 2, participe: 2 })
    expect(countBy('tag')).toEqual({ everyday: 14, formal: 2, literary: 5 })
    expect(COUNT_NOTE).not.toBe('')
  })

  it('puts the top 4 first and the 4 constructions last', () => {
    expect(TENSES.slice(0, 4).map((t) => t.slug)).toEqual(['present', 'passe-compose', 'imparfait', 'futur-simple'])
    expect(TENSES.map((t) => t.top4)).toEqual(TENSES.map((_, i) => i < 4))
    expect(TENSES.slice(21).map((t) => t.mood)).toEqual(Array(4).fill('construction'))
    expect(TENSES.map((t) => t.slug)).toEqual([...TENSE_SLUGS])
  })

  it('keeps the moods together, in menu order', () => {
    const order = TENSES.slice(4).map((t) => MOODS.findIndex((mood) => mood.id === t.mood))
    expect(order).not.toContain(-1)
    expect(order).toEqual([...order].sort((a, b) => a - b))
  })

  it('gives every tense a recipe and 2 examples with a highlight', () => {
    for (const tense of TENSES) {
      expect(tense.recipe.parts.length, tense.slug).toBeGreaterThan(0)
      expect(tense.recipe.result, tense.slug).toBeTruthy()
      expect(tense.examples, tense.slug).toHaveLength(2)
      for (const { fr, en } of tense.examples) {
        const marks = [...fr.matchAll(/\*\*([^*]+)\*\*/g)].map((match) => match[1])
        expect(marks.length, fr).toBeGreaterThan(0)
        for (const mark of marks) expect(plain(fr)).toContain(mark)
        expect(en).toBeTruthy()
      }
    }
  })
})

describe('guides, groups and topics', () => {
  it('has 6 guides that open known tenses', () => {
    expect(GUIDES).toHaveLength(6)
    for (const guide of GUIDES) {
      expect(guide.blocks.length).toBeGreaterThan(0)
      expect(guide.tryTenses.length).toBeGreaterThan(0)
      for (const slug of guide.tryTenses) expect(TENSE_SLUGS).toContain(slug)
    }
  })

  it('has 3 groups with a model and verbs', () => {
    expect(GROUPS.map((group) => group.number)).toEqual([1, 2, 3])
    for (const group of GROUPS) {
      expect(group.model).toBeTruthy()
      expect(group.verbs.length).toBeGreaterThan(0)
      for (const row of group.table?.rows ?? []) expect(row).toHaveLength(group.table!.head.length)
    }
  })

  it('lists the 10 topics of the spec, then 10 more toward C1', () => {
    expect(TOPIC_OUTLINE).toHaveLength(20)
    expect(new Set(TOPIC_OUTLINE.map((topic) => topic.slug)).size).toBe(20)
    expect(TOPIC_OUTLINE[0]?.slug).toBe('prepositions')
    expect(TOPIC_OUTLINE[9]?.slug).toBe('reported-speech')
  })

  it('has balanced marks everywhere', () => {
    for (const text of strings([TENSES, GUIDES, GROUPS])) plain(text)
  })
})
