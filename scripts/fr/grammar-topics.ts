/*
  The grammar topics (GRAMMAR SPEC.md section 7). Each topic is one JSON file,
  data/fr/grammar/<slug>.json, shaped like GrammarTopic in src/lib/grammar/types.ts and written
  following the lesson template (7.1) and the rules (7.2).

    node scripts/fr/grammar-topics.ts check                 checks every topic written so far
    node scripts/fr/grammar-topics.ts check prepositions    checks one topic
    node scripts/fr/grammar-topics.ts merge                 writes public/data/fr/grammar.json
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOPIC_OUTLINE } from '../../src/languages/fr/grammar/topics.ts'
import type { GrammarTopic } from '../../src/lib/grammar/types.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const TOPIC_DIR = join(ROOT, 'data/fr/grammar')
const OUTPUT_FILE = join(ROOT, 'public/data/fr/grammar.json')
const GAP = '_____'

const topicPath = (slug: string) => join(TOPIC_DIR, `${slug}.json`)
const written = () => TOPIC_OUTLINE.filter((topic) => existsSync(topicPath(topic.slug)))

// ---------- checking ----------

type Fields = Record<string, unknown>

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const gapCount = (text: string) => text.split(GAP).length - 1

/** True when every ** and * mark is closed and has something inside. */
function marksBalanced(text: string): boolean {
  return !text.replace(/\*\*[^*]+\*\*/g, '').replace(/\*[^*]+\*/g, '').includes('*')
}

/** Every problem with one topic file, as "where: what". */
function problemsOf(slug: string, topic: unknown): string[] {
  const problems: string[] = []
  const error = (where: string, message: string) => problems.push(`${where}: ${message}`)

  /** The object's fields, after reporting a missing object or an unknown field. */
  const object = (where: string, value: unknown, allowed: string[]): Fields => {
    if (!isObject(value)) {
      error(where, 'must be an object')
      return {}
    }
    for (const key of Object.keys(value)) if (!allowed.includes(key)) error(where, `unknown field "${key}"`)
    return value
  }
  const text = (where: string, fields: Fields, key: string): string => {
    const value = fields[key]
    if (!isText(value)) error(where, `"${key}" must be a non-empty string`)
    return isText(value) ? value : ''
  }
  const list = (where: string, value: unknown, min: number, max = min): unknown[] => {
    if (!Array.isArray(value)) {
      error(where, 'must be a list')
      return []
    }
    if (value.length < min || value.length > max) {
      error(where, `needs ${min === max ? min : `${min} to ${max}`} entries, has ${value.length}`)
    }
    return value
  }
  const textList = (where: string, value: unknown, min: number, max = min): string[] => {
    const items = list(where, value, min, max)
    if (!items.every(isText)) error(where, 'every entry must be a non-empty string')
    return items.filter(isText)
  }
  /** Marks must be balanced in every string of the file. */
  const checkMarks = (where: string, value: unknown): void => {
    if (typeof value === 'string') {
      // a gap is underscores, never an asterisk, so it cannot unbalance a mark
      if (!marksBalanced(value)) error(where, `unbalanced * marks in "${value}"`)
    } else if (typeof value === 'object' && value !== null) {
      for (const [key, child] of Object.entries(value)) checkMarks(`${where}.${key}`, child)
    }
  }

  const head = object(slug, topic, ['slug', 'title', 'intro', 'lessons'])
  if (head.slug !== slug) error(slug, `"slug" must be "${slug}", like the file name`)
  if (!TOPIC_OUTLINE.some((outline) => outline.slug === slug)) error(slug, 'not one of the topics in the outline')
  const title = text(slug, head, 'title')
  const outlined = TOPIC_OUTLINE.find((outline) => outline.slug === slug)
  if (outlined && title !== outlined.title) error(slug, `"title" must be "${outlined.title}", as in the outline`)
  text(slug, head, 'intro')
  checkMarks(slug, topic)

  const lessonSlugs = new Set<string>()
  for (const [index, value] of list(`${slug}.lessons`, head.lessons, 1, 20).entries()) {
    const name = isObject(value) && isText(value.slug) ? value.slug : String(index + 1)
    const where = `${slug}/${name}`
    const lesson = object(where, value, ['slug', 'title', 'answer', 'points', 'table', 'examples', 'mistake', 'questions'])
    const lessonSlug = text(where, lesson, 'slug')
    if (lessonSlug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(lessonSlug)) error(where, '"slug" must be lower-case words joined by -')
    if (lessonSlugs.has(lessonSlug)) error(where, 'two lessons have this slug')
    lessonSlugs.add(lessonSlug)
    text(where, lesson, 'title')
    text(where, lesson, 'answer')
    textList(`${where}.points`, lesson.points, 2, 5)

    if (lesson.table !== undefined) {
      const table = object(`${where}.table`, lesson.table, ['head', 'rows'])
      const columns = textList(`${where}.table.head`, table.head, 2, 6).length
      for (const [row, cells] of list(`${where}.table.rows`, table.rows, 1, 30).entries()) {
        textList(`${where}.table.rows[${row + 1}]`, cells, columns)
      }
    }

    for (const [number, example] of list(`${where}.examples`, lesson.examples, 3).entries()) {
      const at = `${where}.examples[${number + 1}]`
      const fields = object(at, example, ['fr', 'en'])
      const fr = text(at, fields, 'fr')
      if (fr && !/\*\*[^*]+\*\*/.test(fr)) error(at, '"fr" needs at least one **highlight**')
      text(at, fields, 'en')
    }

    const mistake = object(`${where}.mistake`, lesson.mistake, ['wrong', 'right', 'why'])
    const wrong = text(`${where}.mistake`, mistake, 'wrong')
    const right = text(`${where}.mistake`, mistake, 'right')
    text(`${where}.mistake`, mistake, 'why')
    if (wrong && wrong === right) error(`${where}.mistake`, '"wrong" and "right" are the same')

    const prompts = new Set<string>()
    for (const [number, question] of list(`${where}.questions`, lesson.questions, 8).entries()) {
      const at = `${where}.questions[${number + 1}]`
      const type = isObject(question) ? question.type : undefined
      const fields = object(at, question, ['type', 'prompt', 'en', 'answer', 'explanation', type === 'blank' ? 'accept' : 'options'])
      const prompt = text(at, fields, 'prompt')
      const answer = text(at, fields, 'answer')
      text(at, fields, 'explanation')
      if (fields.en !== undefined) text(at, fields, 'en')
      if (prompts.has(prompt)) error(at, 'the same prompt is used twice in this lesson')
      prompts.add(prompt)

      if (type === 'choice') {
        const options = textList(`${at}.options`, fields.options, 3, 4)
        if (new Set(options.map((option) => option.trim().toLowerCase())).size !== options.length) {
          error(at, 'the options must all be different')
        }
        if (options.filter((option) => option === answer).length !== 1) error(at, 'the answer must be exactly one of the options')
        if (gapCount(prompt) > 1) error(at, `at most one ${GAP} in the prompt`)
      } else if (type === 'blank') {
        if (gapCount(prompt) !== 1) error(at, `the prompt needs ${GAP} exactly once`)
        if (fields.accept !== undefined) textList(`${at}.accept`, fields.accept, 1, 6)
      } else {
        error(at, '"type" must be "choice" or "blank"')
      }
    }
  }
  return problems
}

/** Reads and checks one topic file. */
function readTopic(slug: string): { topic?: GrammarTopic; problems: string[] } {
  if (!existsSync(topicPath(slug))) return { problems: [`${slug}: data/fr/grammar/${slug}.json does not exist`] }
  let value: unknown
  try {
    value = JSON.parse(readFileSync(topicPath(slug), 'utf8'))
  } catch (cause) {
    return { problems: [`${slug}: not valid JSON: ${(cause as Error).message}`] }
  }
  const problems = problemsOf(slug, value)
  return problems.length ? { problems } : { topic: value as GrammarTopic, problems }
}

// ---------- commands ----------

const questionCount = (topic: GrammarTopic) => topic.lessons.reduce((sum, lesson) => sum + lesson.questions.length, 0)
const summary = (topic: GrammarTopic) => `${topic.slug}: ${topic.lessons.length} lessons, ${questionCount(topic)} questions`

/** The checked topics. Stops with the list of problems if there is any. */
function readChecked(slugs: string[]): GrammarTopic[] {
  const results = slugs.map(readTopic)
  const problems = results.flatMap((result) => result.problems)
  if (problems.length > 0) {
    for (const problem of problems) console.log(`  error    ${problem}`)
    console.log(`\n${problems.length} errors: fix them and run the check again.`)
    process.exit(1)
  }
  return results.map((result) => result.topic!)
}

function check(slug: string | undefined): void {
  const topics = readChecked(slug ? [slug] : written().map((topic) => topic.slug))
  for (const topic of topics) console.log(summary(topic))
  console.log(topics.length ? '\nNo errors.' : 'No topics written yet.')
}

/** Topics not written yet are left out. */
function merge(): void {
  const topics = readChecked(written().map((topic) => topic.slug))
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true })
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(topics)}\n`)
  for (const topic of topics) console.log(summary(topic))
  console.log(`\nWrote ${topics.length} of ${TOPIC_OUTLINE.length} topics to public/data/fr/grammar.json.`)
}

const [command, argument] = process.argv.slice(2)
switch (command) {
  case 'check':
    check(argument)
    break
  case 'merge':
    merge()
    break
  default:
    console.log('Usage: node scripts/fr/grammar-topics.ts check [topic] | merge')
    process.exit(2)
}
