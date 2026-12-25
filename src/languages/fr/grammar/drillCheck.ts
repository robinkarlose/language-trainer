/*
  Checking one "tense in context" set (the format is described in scripts/fr/grammar-drills.ts).
  The engine verifies every item, so that a choice has exactly one right answer by form.
*/
import type { DrillItem, DrillSet } from '../../../lib/grammar/types.ts'
import { french } from '../../fr.ts'
import { acceptedForms } from './check.ts'
import { TENSE_SLUGS, elides, isKnownVerb, isTenseSlug } from './conjugate.ts'
import { DRILL_OUTLINE } from './drills.ts'
import { DRILL_GAP, drillTarget } from './drillQuestions.ts'
import { GUIDES } from './guides.ts'
import { findVerb } from './verbs.ts'

export const MIN_ITEMS = 12

const SET_FIELDS = ['slug', 'title', 'intro', 'guide', 'items']
const ITEM_FIELDS = ['id', 'sentence', 'verb', 'person', 'tense', 'others', 'also', 'en', 'why']

type Fields = Record<string, unknown>
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

const comparable = (text: string) => french.foldSpelling(text.toLowerCase())
/** Tenses made with avoir or être and a participle. */
const COMPOUND = new Set(TENSE_SLUGS.filter((slug) => /passe$|passe-|plus-que-parfait|futur-anterieur/.test(slug) && slug !== 'passe-simple' && slug !== 'passe-recent' && slug !== 'participe-passe'))

export type DrillReport = {
  /** "where: what" */
  problems: string[]
  /** Things to look at by hand */
  warnings: string[]
}

export function checkDrillSet(slug: string, value: unknown): DrillReport {
  const problems: string[] = []
  const warnings: string[] = []
  const error = (where: string, message: string) => problems.push(`${where}: ${message}`)

  if (!isObject(value)) return { problems: [`${slug}: must be an object`], warnings }
  const outline = DRILL_OUTLINE.find((entry) => entry.slug === slug)
  if (!outline) error(slug, 'not one of the sets in the outline (src/languages/fr/grammar/drills.ts)')
  for (const key of Object.keys(value)) if (!SET_FIELDS.includes(key)) error(slug, `unknown field "${key}"`)
  if (value.slug !== slug) error(slug, `"slug" must be "${slug}", like the file name`)
  if (outline && value.title !== outline.title) error(slug, `"title" must be "${outline.title}", as in the outline`)
  if (outline && value.guide !== outline.guide) {
    error(slug, outline.guide ? `"guide" must be "${outline.guide}", as in the outline` : 'this set has no "guide"')
  }
  if (value.guide !== undefined && !GUIDES.some((guide) => guide.slug === value.guide)) error(slug, 'no such guide')
  if (!isText(value.intro)) error(slug, '"intro" must be a non-empty string')

  const items = Array.isArray(value.items) ? value.items : []
  if (items.length < MIN_ITEMS) error(slug, `needs at least ${MIN_ITEMS} items, has ${items.length}`)
  const ids = new Set<string>()
  const sentences = new Set<string>()

  for (const [index, entry] of items.entries()) {
    const where = `${slug}/${isObject(entry) && isText(entry.id) ? entry.id : index + 1}`
    if (!isObject(entry)) {
      error(where, 'must be an object')
      continue
    }
    for (const key of Object.keys(entry)) if (!ITEM_FIELDS.includes(key)) error(where, `unknown field "${key}"`)
    const missing = ITEM_FIELDS.filter((key) => key !== 'others' && key !== 'also' && !isText(entry[key]))
    for (const key of missing) error(where, `"${key}" must be a non-empty string`)
    const others = Array.isArray(entry.others) && entry.others.every(isText) ? entry.others : []
    if (others.length < 1 || others.length > 3) error(where, '"others" must list 1 to 3 tense slugs')
    const also = Array.isArray(entry.also) && entry.also.every(isText) ? entry.also : []
    if (entry.also !== undefined && (also.length < 1 || also.length > 2)) error(where, '"also" must list 1 or 2 tense slugs')
    if (missing.length > 0) continue
    const item = { ...entry, others } as DrillItem

    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(item.id)) error(where, '"id" must be lower-case letters and digits joined by -')
    if (ids.has(item.id)) error(where, 'two items have this id')
    ids.add(item.id)
    if (sentences.has(item.sentence)) error(where, 'the same sentence is used twice')
    sentences.add(item.sentence)

    const gap = DRILL_GAP.exec(item.sentence)
    if (!gap || item.sentence.split('_____').length !== 2) {
      error(where, '"sentence" needs _____ (infinitive) exactly once')
      continue
    }
    if (gap[1] !== item.verb) error(where, `the brackets say "${gap[1]}" but "verb" is "${item.verb}"`)
    if (item.sentence.includes('*')) error(where, '"sentence" must not contain *')

    const listed = findVerb(item.verb)
    if (listed && listed.infinitive !== item.verb) error(where, `"verb" must be written "${listed.infinitive}"`)
    if (!/(er|ir|re|ïr)$/.test(item.verb)) {
      error(where, `"${item.verb}" is not an infinitive`)
      continue
    }

    /** The form shown for a tense, after reporting why there is none. */
    const forms = (tense: string): string[] => {
      if (!isTenseSlug(tense)) {
        error(where, `unknown tense "${tense}"`)
        return []
      }
      const target = drillTarget(item, tense)
      if (!target) {
        error(where, `unknown person "${item.person}"`)
        return []
      }
      try {
        const result = acceptedForms(target)
        if (result.length === 0) error(where, `${item.verb} has no ${tense} form for "${item.person}"`)
        return result
      } catch (cause) {
        error(where, `${item.verb} cannot be conjugated: ${(cause as Error).message}`)
        return []
      }
    }

    const right = forms(item.tense)
    if (right.length === 0) continue
    if (!isKnownVerb(item.verb)) warnings.push(`${where}: ${item.verb} is not in the verb list, check the form "${right[0]}" by hand`)

    const target = drillTarget(item)!
    if (target.verb.auxiliary === 'être' && COMPOUND.has(target.tense) && ['je', 'tu', 'nous', 'vous'].includes(item.person)) {
      error(where, `with être, "${item.person}" does not show the agreement: use il, elle, ils or elles`)
    }

    const taken = new Set(right.map(comparable))
    const shown = [right[0]!]
    const tenses = new Set([item.tense])
    for (const tense of others) {
      if (tenses.has(tense)) {
        error(where, `the tense "${tense}" is listed twice`)
        continue
      }
      tenses.add(tense)
      const other = forms(tense)
      if (other.length === 0) continue
      if (other.some((form) => taken.has(comparable(form)))) error(where, `"${tense}" gives the same form as another choice (${other[0]})`)
      other.forEach((form) => taken.add(comparable(form)))
      shown.push(other[0]!)
    }

    // Tenses that are also right when typed: never a choice, and they must fit the gap too.
    const fitting = [...shown]
    for (const tense of also) {
      if (tenses.has(tense)) {
        error(where, `"${tense}" in "also" is already the right tense or a wrong one`)
        continue
      }
      tenses.add(tense)
      const other = forms(tense)
      if (other.length === 0) continue
      if (other.some((form) => taken.has(comparable(form)))) error(where, `"${tense}" in "also" gives the same form as a choice (${other[0]})`)
      other.forEach((form) => taken.add(comparable(form)))
      fitting.push(other[0]!)
    }

    // What stands around the gap must suit every choice.
    const before = item.sentence.slice(0, gap.index)
    const after = item.sentence.slice(gap.index + gap[0].length)
    // The engine's rule for which forms take an elision (an aspirated h, as in "je hurle", takes none).
    if (/['’]$/.test(before)) {
      if (!fitting.every(elides)) error(where, `every choice must start with a vowel or a silent h after "${before.slice(-3)}": ${fitting.join(', ')}`)
    } else if (/(^|[\s-])(je|ne|le|la|de|me|te|se|que) $/i.test(before) && fitting.some(elides)) {
      error(where, `a choice starts with a vowel, so the word before the gap would need an apostrophe: ${fitting.join(', ')}`)
    }
    const spaced = fitting.some((form) => form.includes(' '))
    if (spaced && /(^|\s)(ne |n['’])(l['’]|le |la |les |me |te |se |y |en )?$/i.test(before)) {
      error(where, 'no "ne" before the gap when a choice has two words (ne goes around the first one only)')
    }
    if (spaced && /^ (pas|jamais|plus|rien|déjà|encore|toujours|bien)(?![\p{L}])/u.test(after)) {
      error(where, `"${after.trim().split(' ')[0]}" after the gap would have to go inside a two-word choice`)
    }
  }
  return { problems, warnings }
}

/** The set, when it has no problems. */
export const asDrillSet = (value: unknown): DrillSet => value as DrillSet
