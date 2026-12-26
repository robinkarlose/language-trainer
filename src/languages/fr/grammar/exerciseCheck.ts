/*
  Checking one topic's exercises (the format and the writing rules are in
  scripts/fr/grammar-exercises.ts). Errors are always wrong; warnings are for a person to judge.
*/
import { isCorrect } from '../../../lib/answers.ts'
import { checkSentence } from '../../../lib/grammar/sentenceCheck.ts'
import { plainText, sentenceKey } from '../../../lib/grammar/text.ts'
import type { GrammarTopic, TopicExercises } from '../../../lib/grammar/types.ts'
import { SENTENCE_RULES } from './sentenceRules.ts'
import { TOPIC_OUTLINE } from './topics.ts'

/** The fewest items a lesson needs of each kind. A lesson with any rewrites has at least MIN_REWRITE. */
export const MIN_TRANSLATE = 20
export const MIN_FIX = 10
export const MIN_REWRITE = 4

const TOPIC_FIELDS = ['topic', 'lessons']
const LESSON_FIELDS = ['lesson', 'translate', 'fix', 'rewrite']
const KINDS = {
  translate: { prefix: 't', fields: ['id', 'en', 'hint', 'fr', 'also', 'note'], french: ['fr'], english: ['en'], note: 'note' },
  fix: { prefix: 'f', fields: ['id', 'wrong', 'right', 'also', 'why'], french: ['wrong', 'right'], english: [], note: 'why' },
  rewrite: { prefix: 'r', fields: ['id', 'task', 'from', 'fr', 'also', 'note'], french: ['from', 'fr'], english: ['task'], note: 'note' },
} as const
type Kind = keyof typeof KINDS

type Fields = Record<string, unknown>
const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''

export type ExerciseReport = {
  /** "where: what" */
  problems: string[]
  /** Things to look at by hand */
  warnings: string[]
}

/** The problems of one French sentence, as plain text (no ** or * marks). */
export function frenchSentenceProblems(text: string): string[] {
  const found: string[] = []
  if (text !== text.trim()) found.push('starts or ends with a space')
  if (/\s{2,}/.test(text)) found.push('has two spaces in a row')
  if (text.includes('_')) found.push('has a gap (_): write the whole sentence')
  if (/[’ʼ]/.test(text)) found.push("uses ’: write a straight apostrophe (')")
  if (/[*]/.test(text)) found.push('has * marks: French sentences are plain text')
  if (!/^[\p{Lu}0-9«"]/u.test(text.trim())) found.push('must start with a capital letter')
  if (!/[.!?…»]$/.test(text.trim())) found.push('must end with . ! ? … or »')
  if (/[^\s]([?!:;])/.test(text.replace(/https?:\/\/\S+/g, '').replace(/\d:\d/g, ''))) {
    found.push('needs a space before ? ! : and ; (French typography)')
  }
  if (/\s[,.]/.test(text)) found.push('has a space before a comma or full stop')
  return found
}

/** How many words differ between two sentences (a word changed, added or removed counts once). */
export function wordChanges(a: string, b: string): number {
  const x = sentenceKey(a).split(' ')
  const y = sentenceKey(b).split(' ')
  // Longest common subsequence of words
  const table = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0))
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      table[i]![j] = x[i] === y[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
    }
  }
  return Math.max(x.length, y.length) - table[0]![0]!
}

export function checkTopicExercises(slug: string, value: unknown, topic: GrammarTopic | undefined): ExerciseReport {
  const problems: string[] = []
  const warnings: string[] = []
  const error = (where: string, message: string) => problems.push(`${where}: ${message}`)
  const warn = (where: string, message: string) => warnings.push(`${where}: ${message}`)

  if (!isObject(value)) return { problems: [`${slug}: must be an object`], warnings }
  if (!TOPIC_OUTLINE.some((entry) => entry.slug === slug)) error(slug, 'not one of the topics (src/languages/fr/grammar/topics.ts)')
  if (!topic) error(slug, `the topic itself is missing (data/fr/grammar/${slug}.json)`)
  for (const key of Object.keys(value)) if (!TOPIC_FIELDS.includes(key)) error(slug, `unknown field "${key}"`)
  if (value.topic !== slug) error(slug, `"topic" must be "${slug}", like the file name`)

  const lessonOrder = topic?.lessons.map((lesson) => lesson.slug) ?? []
  const lessons = Array.isArray(value.lessons) ? value.lessons : []
  if (!Array.isArray(value.lessons)) error(slug, '"lessons" must be a list')
  const seenLessons: string[] = []
  // Across the topic: the same sentence twice is a mistake
  const seen = new Map<string, string>()
  const once = (where: string, what: string, text: string) => {
    const key = `${what}:${sentenceKey(text)}`
    const before = seen.get(key)
    if (before) error(where, `same ${what} as ${before}`)
    else seen.set(key, where)
  }
  const examples = new Set(topic?.lessons.flatMap((lesson) => lesson.examples.map((example) => sentenceKey(plainText(example.fr)))) ?? [])

  for (const [index, entry] of lessons.entries()) {
    const lessonWhere = `${slug}/${isObject(entry) && isText(entry.lesson) ? entry.lesson : `lesson ${index + 1}`}`
    if (!isObject(entry)) {
      error(lessonWhere, 'must be an object')
      continue
    }
    for (const key of Object.keys(entry)) if (!LESSON_FIELDS.includes(key)) error(lessonWhere, `unknown field "${key}"`)
    const lessonSlug = isText(entry.lesson) ? entry.lesson : ''
    if (!lessonOrder.includes(lessonSlug)) error(lessonWhere, `"lesson" must be one of: ${lessonOrder.join(', ')}`)
    if (seenLessons.includes(lessonSlug)) error(lessonWhere, 'this lesson is listed twice')
    seenLessons.push(lessonSlug)

    for (const kind of Object.keys(KINDS) as Kind[]) {
      const spec = KINDS[kind]
      const items = Array.isArray(entry[kind]) ? (entry[kind] as unknown[]) : []
      if (!Array.isArray(entry[kind])) error(lessonWhere, `"${kind}" must be a list (empty for none)`)
      const minimum = kind === 'translate' ? MIN_TRANSLATE : kind === 'fix' ? MIN_FIX : items.length > 0 ? MIN_REWRITE : 0
      if (items.length < minimum) error(lessonWhere, `"${kind}" needs at least ${minimum} items, has ${items.length}`)
      if (kind === 'rewrite' && items.length === 0) warn(lessonWhere, 'no rewrites: fine only if the lesson has no natural one')
      const ids = new Set<string>()

      for (const [itemIndex, item] of items.entries()) {
        const where = `${lessonWhere}/${isObject(item) && isText(item.id) ? item.id : `${kind} ${itemIndex + 1}`}`
        if (!isObject(item)) {
          error(where, 'must be an object')
          continue
        }
        for (const key of Object.keys(item)) if (!(spec.fields as readonly string[]).includes(key)) error(where, `unknown field "${key}"`)
        const id = isText(item.id) ? item.id : ''
        if (!new RegExp(`^${spec.prefix}\\d{2,3}$`).test(id)) error(where, `"id" must be "${spec.prefix}" and a number: ${spec.prefix}01, ${spec.prefix}02, …`)
        if (ids.has(id)) error(where, 'this id is used twice in the lesson')
        ids.add(id)

        for (const field of spec.french) {
          const text = item[field]
          if (!isText(text)) {
            error(where, `"${field}" must be a non-empty string`)
            continue
          }
          for (const problem of frenchSentenceProblems(text)) error(where, `"${field}" ${problem}`)
        }
        for (const field of spec.english) {
          const text = item[field]
          if (!isText(text)) error(where, `"${field}" must be a non-empty string`)
          else if (!/[.!?…)"]$/.test(text.trim())) error(where, `"${field}" must end with . ! ? or …`)
          else if (text.includes('_')) error(where, `"${field}" has a gap (_)`)
        }
        const note = item[spec.note]
        if (!isText(note)) error(where, `"${spec.note}" must be a non-empty string`)
        else if (note.length > 220) warn(where, `"${spec.note}" is long (${note.length} characters): one line is enough`)

        if (item.hint !== undefined) {
          if (!isText(item.hint)) error(where, '"hint" must be a non-empty string when present')
          else if (item.hint.length > 40) error(where, '"hint" is too long (40 characters at most)')
        }

        const main = kind === 'fix' ? item.right : item.fr
        const also = item.also
        if (also !== undefined) {
          if (!Array.isArray(also) || also.length === 0) error(where, '"also" must be a non-empty list when present')
          else {
            const keys = new Set([isText(main) ? sentenceKey(main) : ''])
            for (const alternative of also) {
              if (!isText(alternative)) {
                error(where, '"also" must hold non-empty strings')
                continue
              }
              for (const problem of frenchSentenceProblems(alternative)) error(where, `"also" (${alternative}) ${problem}`)
              const key = sentenceKey(alternative)
              if (keys.has(key)) error(where, `"also" repeats an answer that already counts: ${alternative}`)
              keys.add(key)
            }
          }
        }

        if (kind === 'translate' && isText(item.fr) && isText(item.en)) {
          once(where, 'English', item.en)
          once(where, 'French', item.fr)
          if (examples.has(sentenceKey(item.fr))) warn(where, "the same sentence as one of the lesson's examples: write a fresh one")
        }
        if (kind === 'fix' && isText(item.wrong) && isText(item.right)) {
          once(where, 'mistake', item.wrong)
          const changes = wordChanges(item.wrong, item.right)
          if (changes === 0) error(where, '"wrong" and "right" are the same sentence')
          else if (changes > 3) warn(where, `"wrong" and "right" differ in ${changes} words: is it really one mistake?`)
          const alternatives = Array.isArray(also) ? also.filter(isText) : []
          if (alternatives.some((alternative) => sentenceKey(alternative) === sentenceKey(item.wrong as string))) {
            error(where, '"also" holds the wrong sentence')
          }
          // A typed answer is forgiven its accents and a determiner's or pronoun's gender, so such a mistake can be
          // left in (typed without accents, say) and still count as fixed.
          const forgiven = changes > 0 ? checkSentence(item.wrong, [item.right, ...alternatives], { rules: SENTENCE_RULES }) : undefined
          if (forgiven && isCorrect(forgiven)) {
            const what = forgiven.kind === 'accent' ? (forgiven.genderSlips?.length ? 'accents and gender' : 'accents') : 'gender'
            warn(where, `the mistake is only ${what}, which typed answers are forgiven: typed with the mistake still in it (and without accents, say), it counts as fixed`)
          }
        }
        if (kind === 'rewrite' && isText(item.from) && isText(item.fr)) {
          once(where, 'sentence to rewrite', `${item.task} ${item.from}`)
          if (sentenceKey(item.from) === sentenceKey(item.fr)) error(where, '"fr" is the same as "from"')
        }
      }
    }
  }

  const missing = lessonOrder.filter((lesson) => !seenLessons.includes(lesson))
  if (missing.length > 0) warn(slug, `lessons not written yet: ${missing.join(', ')}`)
  const order = seenLessons.filter((lesson) => lessonOrder.includes(lesson))
  const expected = lessonOrder.filter((lesson) => order.includes(lesson))
  if (order.join() !== expected.join()) error(slug, `the lessons must follow the topic's order: ${expected.join(', ')}`)
  return { problems, warnings }
}

/** The checked value as the app reads it (only call when there are no problems). */
export const asTopicExercises = (value: unknown) => value as TopicExercises

/**
 * The same sentence in two topics (each topic is checked on its own, so two writers can clash):
 * a translate item's English or French, or a fix item's mistake. "where: what" lines.
 */
export function crossTopicDuplicates(topics: readonly TopicExercises[]): string[] {
  const seen = new Map<string, string>()
  const problems: string[] = []
  const once = (where: string, what: string, text: string) => {
    const key = `${what}:${sentenceKey(text)}`
    const before = seen.get(key)
    if (before && before.split('/')[0] !== where.split('/')[0]) problems.push(`${where}: same ${what} as ${before}`)
    else if (!before) seen.set(key, where)
  }
  for (const topic of topics) {
    for (const lesson of topic.lessons) {
      const at = (id: string) => `${topic.topic}/${lesson.lesson}/${id}`
      for (const item of lesson.translate) {
        once(at(item.id), 'English', item.en)
        once(at(item.id), 'French', item.fr)
      }
      for (const item of lesson.fix) once(at(item.id), 'mistake', item.wrong)
    }
  }
  return problems
}
