/*
  The grammar topics (GRAMMAR SPEC.md section 7). Each topic is one JSON file,
  data/fr/grammar/<slug>.json, shaped like GrammarTopic in src/lib/grammar/types.ts and written
  following the lesson template (7.1) and the rules (7.2).

    node scripts/fr/grammar-topics.ts check                 checks every topic written so far
    node scripts/fr/grammar-topics.ts check prepositions    checks one topic
    node scripts/fr/grammar-topics.ts merge                 writes public/data/fr/grammar.json

  Errors are always wrong and stop the merge. Warnings are for a person to judge (does the English
  give the answer away? is there another right spelling?): "check" lists them, and they never
  block. Fix the real problems and leave the rest.

  A question's progress is saved under a hash of its prompt, so rewording a prompt starts that
  question afresh: fix the answer, "accept", the options, the English or the explanation first.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { TOPIC_OUTLINE } from '../../src/languages/fr/grammar/topics.ts'
import { parseRich, plainText, sameAnswer, type RichPart } from '../../src/lib/grammar/text.ts'
import type { GrammarTopic, LessonQuestion } from '../../src/lib/grammar/types.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const TOPIC_DIR = join(ROOT, 'data/fr/grammar')
const OUTPUT_FILE = join(ROOT, 'public/data/fr/grammar.json')
const GAP = '_____'

const topicPath = (slug: string) => join(TOPIC_DIR, `${slug}.json`)
const written = () => TOPIC_OUTLINE.filter((topic) => existsSync(topicPath(topic.slug)))

// ---------- checking ----------

type Fields = Record<string, unknown>
type Note = (where: string, message: string) => void

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown): value is string => typeof value === 'string' && value.trim() !== ''
const gapCount = (text: string) => text.split(GAP).length - 1

/** True when every ** and * mark is closed and has something inside. */
function marksBalanced(text: string): boolean {
  return !text.replace(/\*\*[^*]+\*\*/g, '').replace(/\*[^*]+\*/g, '').includes('*')
}

// ---------- the files' text conventions ----------

/*
  Every string follows the conventions the files already use:
  - straight ' and " only; French quotations in « », with a space inside;
  - single plain spaces (no tabs, line breaks or no-break spaces) and none at either end;
  - French puts a plain space before ? ! : ; and English puts none.
*/

type Language = 'fr' | 'en'
type FieldKind = { rich: boolean; language: Language | 'mixed' }

/**
 * Each text field, by its path without the numbers: shown as RichText or as plain text (as the
 * lesson and topic pages, LessonQuiz and the review show it: change both together), and its
 * language. English fields quote French in *italic* or « »; 'mixed' fields can hold either.
 * Slugs and question types are not text, so they are not listed.
 */
const FIELDS: Record<string, FieldKind> = {
  title: { rich: false, language: 'en' },
  intro: { rich: true, language: 'en' },
  'lessons.title': { rich: false, language: 'en' },
  'lessons.answer': { rich: true, language: 'en' },
  'lessons.points': { rich: true, language: 'en' },
  'lessons.table.head': { rich: true, language: 'mixed' },
  'lessons.table.rows': { rich: true, language: 'mixed' },
  'lessons.examples.fr': { rich: true, language: 'fr' },
  'lessons.examples.en': { rich: false, language: 'en' },
  'lessons.mistake.wrong': { rich: false, language: 'fr' },
  'lessons.mistake.right': { rich: true, language: 'fr' },
  'lessons.mistake.why': { rich: true, language: 'en' },
  'lessons.questions.prompt': { rich: true, language: 'mixed' },
  'lessons.questions.en': { rich: true, language: 'en' },
  'lessons.questions.options': { rich: false, language: 'mixed' },
  'lessons.questions.answer': { rich: false, language: 'mixed' },
  'lessons.questions.accept': { rich: false, language: 'mixed' },
  'lessons.questions.explanation': { rich: true, language: 'en' },
}

/** French grammar terms that the English text uses as its own words ("the passé composé:"), so they tell nothing. */
const TERMS =
  /(?<![\p{L}-])(?:plus-que-parfait|passé|présent|composé|antérieur|imparfait|futur|conditionnel|subjonctif|impératif|infinitif|participe|gérondif|explétif)(?![\p{L}-])/giu

/** Words only French uses, and words only English uses. Words both have (a, on, or, en, but, correct) are in neither. */
const FRENCH_WORDS = new Set(
  ('le la les un une des du au aux et est sont que qui quoi je tu il ils elle elles nous vous ne pas ce cet cette ces ' +
    'mon ma mes ton ta tes sa ses leur leurs notre votre nos vos dans avec pour sur mais ou où se oui très bien moi toi ' +
    'lui eux ça dit fait va vais suis es ont avez avons quand comme aussi parce donc alors chez sans encore toujours ' +
    'jamais rien tout tous toute toutes peu beaucoup ici voici voilà').split(' '),
)
const ENGLISH_WORDS = new Set(
  ('the an is are was were be been it its this that these those what which who whom whose why how where when does do ' +
    'did can could would should will of to in at by for with from and if your you he she they we i my his her their ' +
    'our one word words sentence means mean meaning choose written french english formal casual everyday spoken speech ' +
    'same other belongs most best say says said about there here have has had all some any only also than then not no').split(' '),
)

/** The language of a clause, judged by its words; undefined when it is too short or too mixed to tell. */
function languageOf(clause: string): Language | undefined {
  let french = 0
  let english = 0
  for (const word of clause.toLowerCase().replace(/[’ʼ]/g, "'").replace(TERMS, ' ').match(/[\p{L}']+/gu) ?? []) {
    if (FRENCH_WORDS.has(word) || /^(?:c|d|j|l|m|n|s|t|qu|jusqu|lorsqu|puisqu)'/.test(word) || /[àâçéèêëîïôùûüœ]/.test(word)) french++
    else if (ENGLISH_WORDS.has(word) || /^\p{L}+'(?:s|t|m|re|ve|ll|d)$/u.test(word)) english++
  }
  if (french > 0 && french >= 3 * english) return 'fr'
  if (english > 0 && english >= 3 * french) return 'en'
  return undefined
}

/** The text without its marks, one entry per character: inside *italic* or « », an English field quotes French. */
function characters(text: string, kind: FieldKind): { char: string; quoted: boolean }[] {
  const flatten = (parts: RichPart[], italic: boolean): { text: string; italic: boolean }[] =>
    parts.flatMap((part) => (part.type === 'text' ? [{ text: part.text, italic }] : flatten(part.parts, italic || part.type === 'italic')))
  const chars: { char: string; quoted: boolean }[] = []
  let guillemets = 0
  for (const part of kind.rich ? flatten(parseRich(text), false) : [{ text, italic: false }]) {
    for (const char of part.text) {
      if (char === '«') guillemets++
      chars.push({ char, quoted: part.italic || guillemets > 0 })
      if (char === '»') guillemets = Math.max(0, guillemets - 1)
    }
  }
  return chars
}

const MARKS = '?!:;'
/** What ends the clause before a mark: other punctuation, quotes, brackets, dashes and arrows. */
const CLAUSE_BREAKS = '.?!:;«»"()[]—–→…'

/** A message for each ? ! : ; spaced against the convention: French has a space before them, English none. */
function spacingProblems(text: string, kind: FieldKind): string[] {
  const chars = characters(text, kind)
  const plain = chars.map((entry) => entry.char).join('')
  const found: string[] = []
  chars.forEach(({ char, quoted }, index) => {
    if (!MARKS.includes(char) || index === 0) return
    const before = chars[index - 1].char
    if (MARKS.includes(before) || (char === ':' && /\d/.test(before))) return
    let start = index
    while (start > 0 && !CLAUSE_BREAKS.includes(chars[start - 1].char) && chars[start - 1].quoted === quoted) start--
    const language = languageOf(plain.slice(start, index))
    // French fields and quoted French are French unless the clause is clearly English; the rest of an English
    // field is English whatever its words ("ne ... que: only"); a mixed field goes by the clause, when it is clear
    const wanted = kind.language === 'fr' || quoted ? (language === 'en' ? 'en' : 'fr') : kind.language === 'en' ? 'en' : language
    const spaced = /\s/.test(before)
    const context = `"${plain.slice(Math.max(0, index - 30), index + 1)}"`
    if (wanted === 'fr' && !spaced) found.push(`French puts a space before "${char}": ${context}`)
    if (wanted === 'en' && spaced) found.push(`English puts no space before "${char}": ${context}`)
  })
  return found
}

/** The first bracket or quote that does not pair up, described, or undefined. */
function unpaired(text: string): string | undefined {
  const opening: Record<string, string> = { ')': '(', ']': '[', '»': '«' }
  const open: string[] = []
  for (const char of text) {
    if ('([«'.includes(char)) open.push(char)
    else if (char in opening && open.pop() !== opening[char]) return `a "${char}" with no "${opening[char]}" before it`
  }
  if (open.length > 0) return `a "${open[open.length - 1]}" that is never closed`
  if ((text.split('"').length - 1) % 2 === 1) return 'an odd number of " marks'
  return undefined
}

/** Everything in one string that breaks the conventions above. A gap belongs in a prompt (and its English, to mirror it). */
function textProblems(text: string, kind: FieldKind, gapAllowed: boolean): string[] {
  const found: string[] = []
  // curly quotes: the files use straight ' and " (and « » for French quotations)
  if (/[‘’“”ʼ]/.test(text)) found.push(`a curly quote or apostrophe in "${text}": use a straight ' or "`)
  // spaces: single plain spaces, none at either end
  if (text !== text.trim()) found.push(`a space at the start or end of "${text}"`)
  if (text.includes('  ')) found.push(`two spaces in a row in "${text}"`)
  if (/[^\S ]/.test(text)) found.push(`a tab, line break or no-break space in "${text}": use a plain space`)
  // a gap is exactly five underscores, and only a prompt (or the English that mirrors it) has one
  if (text.replaceAll(GAP, '').includes('_')) found.push(`underscores that are not a ${GAP} gap in "${text}"`)
  else if (!gapAllowed && text.includes(GAP)) found.push(`a ${GAP} gap outside a prompt: "${text}"`)
  // these fields are shown as plain text (or typed and compared as they are), so marks would show as stars
  if (!kind.rich && text.includes('*')) found.push(`* marks in "${text}", which is shown as plain text`)
  // brackets, « » and " must pair up
  const plain = kind.rich ? plainText(text) : text
  const odd = unpaired(plain)
  if (odd) found.push(`${odd} in "${text}"`)
  // « » take a space inside, as everywhere in the files
  if (/«(?! )|(?<! )»/.test(plain)) found.push(`« » need a space inside, as in « Je viens. »: "${text}"`)
  found.push(...spacingProblems(text, kind))
  return found
}

/** Calls visit for every string in value, with where it is and its field ("lessons.questions.prompt"). */
function eachString(value: unknown, where: string, field: string, visit: (text: string, where: string, field: string) => void): void {
  if (typeof value === 'string') visit(value, where, field)
  else if (Array.isArray(value)) value.forEach((child, index) => eachString(child, `${where}[${index + 1}]`, field, visit))
  else if (isObject(value)) for (const [key, child] of Object.entries(value)) eachString(child, `${where}.${key}`, field ? `${field}.${key}` : key, visit)
}

// ---------- comparing texts ----------

/** For comparing sentences: no marks, lower case, straight apostrophes, single spaces. */
const loose = (text: string) => plainText(text).normalize('NFC').replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
/** The words of a text, the gap counting as one and an elided word as its own ("qu'il" is "qu'" and "il"). */
const wordsOf = (text: string) =>
  loose(text)
    .replaceAll(GAP, ' _ ')
    .replaceAll("'", "' ")
    .split(/[^\p{L}\p{N}'_-]+/u)
    .filter(Boolean)
/** True when the text has these words, together and whole: "de" is not found in "dessert". */
const hasWords = (text: string, words: string) => {
  const wanted = wordsOf(words).join(' ')
  return wanted !== '' && ` ${wordsOf(text).join(' ')} `.includes(` ${wanted} `)
}
const quote = (texts: string[]) => texts.map((text) => `"${text}"`).join(' and ')
/** French answers that are also everyday English words, so an English line has them by chance ("she has a cold"). */
const ENGLISH_LOOKALIKES = new Set(['a', 'as', 'on', 'or', 'car', 'son', 'plus'])

/** How many words must change to turn one list into the other. */
function editDistance(a: string[], b: string[]): number {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const current = [i]
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    previous = current
  }
  return previous[b.length]
}

/** How alike two sentences are, word by word: 1 when they have the same words in the same order. */
function likeness(a: string, b: string): number {
  const [x, y] = [wordsOf(a), wordsOf(b)]
  return 1 - editDistance(x, y) / Math.max(x.length, y.length, 1)
}

/** The sentence the learner sees after answering: the prompt with the answer in its gap, or undefined without a gap. */
const filledIn = (question: LessonQuestion) =>
  question.prompt.includes(GAP) ? plainText(question.prompt).replace(GAP, plainText(question.answer)) : undefined

/** An elision slip in a French sentence ("de il", "que elle", "si il", "qu'nous"), described, or undefined. */
function elisionSlip(sentence: string): string | undefined {
  const text = sentence.replace(/[’ʼ]/g, "'")
  const missing =
    text.match(/(?<![\p{L}'-])(?:je|me|te|se|le|la|de|ne|que|jusque) (?!(?:oui|onze|onzième|ouate)(?!\p{L}))[aeiouàâäéèêëîïôöùûü]\p{L}*/iu) ??
    text.match(/(?<![\p{L}'-])(?:je|me|te|se|ne) y(?!\p{L})/iu) ??
    text.match(/(?<![\p{L}'-])si ils?(?!\p{L})/iu) ??
    text.match(/(?<![\p{L}'-])(?:lorsque|puisque) (?:il|ils|elle|elles|on|un|une|en)(?!\p{L})/iu)
  if (missing) return `"${missing[0]}" should elide`
  const needless = text.match(/(?<!\p{L})(?:c|d|j|l|m|n|s|t|qu|jusqu|lorsqu|puisqu)'[bcdfgjklmnpqrstvwxzç]\p{L}*/iu)
  if (needless) return `"${needless[0]}" elides before a consonant`
  return undefined
}

/** Two words in a row that are the same ("le le"), except "nous nous" and "vous vous", or undefined. */
const repeatedWord = (text: string) => plainText(text).match(/(?<!\p{L})(?!(?:nous|vous) )(\p{L}+) \1(?!\p{L})/iu)?.[0]

// ---------- checking one topic ----------

/** Everything wrong with one topic file, as "where: what": errors, and warnings for a person to judge. */
function problemsOf(slug: string, topic: unknown): { problems: string[]; warnings: string[] } {
  const problems: string[] = []
  const warnings: string[] = []
  const error: Note = (where, message) => problems.push(`${where}: ${message}`)
  const warning: Note = (where, message) => warnings.push(`${where}: ${message}`)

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
  /** Every string: balanced marks, then the text conventions of its field. */
  const checkStrings = (value: unknown, where: string, field: string): void =>
    eachString(value, where, field, (string, at, name) => {
      // a gap is underscores, never an asterisk, so it cannot unbalance a mark
      if (!marksBalanced(string)) error(at, `unbalanced * marks in "${string}"`)
      const kind = FIELDS[name]
      const gapAllowed = name === 'lessons.questions.prompt' || name === 'lessons.questions.en'
      if (kind) for (const message of textProblems(string, kind, gapAllowed)) error(at, message)
    })

  const head = object(slug, topic, ['slug', 'title', 'intro', 'lessons'])
  if (head.slug !== slug) error(slug, `"slug" must be "${slug}", like the file name`)
  if (!TOPIC_OUTLINE.some((outline) => outline.slug === slug)) error(slug, 'not one of the topics in the outline')
  const title = text(slug, head, 'title')
  const outlined = TOPIC_OUTLINE.find((outline) => outline.slug === slug)
  if (outlined && title !== outlined.title) error(slug, `"title" must be "${outlined.title}", as in the outline`)
  text(slug, head, 'intro')
  checkStrings({ slug: head.slug, title: head.title, intro: head.intro }, slug, '')

  const lessonSlugs = new Set<string>()
  for (const [index, value] of list(`${slug}.lessons`, head.lessons, 1, 20).entries()) {
    const name = isObject(value) && isText(value.slug) ? value.slug : String(index + 1)
    const where = `${slug}/${name}`
    const lesson = object(where, value, ['slug', 'title', 'answer', 'points', 'table', 'examples', 'mistake', 'questions'])
    checkStrings(lesson, where, 'lessons')
    const lessonSlug = text(where, lesson, 'slug')
    if (lessonSlug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(lessonSlug)) error(where, '"slug" must be lower-case words joined by -')
    if (lessonSlugs.has(lessonSlug)) error(where, 'two lessons have this slug')
    lessonSlugs.add(lessonSlug)
    text(where, lesson, 'title')
    text(where, lesson, 'answer')
    const points = textList(`${where}.points`, lesson.points, 2, 5)
    // the page keys the points by their text
    if (new Set(points).size !== points.length) error(`${where}.points`, 'two points are the same')

    if (lesson.table !== undefined) {
      const table = object(`${where}.table`, lesson.table, ['head', 'rows'])
      const columns = textList(`${where}.table.head`, table.head, 2, 6).length
      for (const [row, cells] of list(`${where}.table.rows`, table.rows, 1, 30).entries()) {
        textList(`${where}.table.rows[${row + 1}]`, cells, columns)
      }
    }

    const examples = new Set<string>()
    for (const [number, example] of list(`${where}.examples`, lesson.examples, 3).entries()) {
      const at = `${where}.examples[${number + 1}]`
      const fields = object(at, example, ['fr', 'en'])
      const fr = text(at, fields, 'fr')
      if (fr && !/\*\*[^*]+\*\*/.test(fr)) error(at, '"fr" needs at least one **highlight**')
      // the page keys the examples by their text
      if (fr && examples.has(loose(fr))) error(at, 'the same example twice in this lesson')
      examples.add(loose(fr))
      text(at, fields, 'en')
    }

    const mistake = object(`${where}.mistake`, lesson.mistake, ['wrong', 'right', 'why'])
    const wrong = text(`${where}.mistake`, mistake, 'wrong')
    const right = text(`${where}.mistake`, mistake, 'right')
    text(`${where}.mistake`, mistake, 'why')
    if (wrong && loose(wrong) === loose(right)) error(`${where}.mistake`, '"wrong" and "right" are the same')

    const prompts = new Set<string>()
    for (const [number, question] of list(`${where}.questions`, lesson.questions, 8).entries()) {
      const at = `${where}.questions[${number + 1}]`
      const type = isObject(question) ? question.type : undefined
      const fields = object(at, question, ['type', 'prompt', 'en', 'answer', 'explanation', type === 'blank' ? 'accept' : 'options'])
      const prompt = text(at, fields, 'prompt')
      const answer = text(at, fields, 'answer')
      text(at, fields, 'explanation')
      if (fields.en !== undefined) text(at, fields, 'en')
      // progress is saved under the prompt, so two alike in a lesson would share it
      if (prompts.has(prompt)) error(at, 'the same prompt is used twice in this lesson')
      prompts.add(prompt)

      if (type === 'choice') {
        const options = textList(`${at}.options`, fields.options, 3, 4)
        // the quiz grades a pick with sameAnswer, so two options it cannot tell apart would both be right
        for (const [place, option] of options.entries()) {
          const twin = options.slice(0, place).find((other) => sameAnswer(plainText(option), [plainText(other)]))
          if (twin !== undefined) error(at, `the options ${quote([twin, option])} count as the same answer`)
        }
        if (options.filter((option) => option === answer).length !== 1) error(at, 'the answer must be exactly one of the options')
        if (gapCount(prompt) > 1) error(at, `at most one ${GAP} in the prompt`)
      } else if (type === 'blank') {
        if (gapCount(prompt) !== 1) error(at, `the prompt needs ${GAP} exactly once`)
        if (fields.accept !== undefined) {
          const accepted = textList(`${at}.accept`, fields.accept, 1, 6)
          // a spelling that the answer or an earlier entry already covers adds nothing
          for (const [place, spelling] of accepted.entries()) {
            if (sameAnswer(spelling, [answer, ...accepted.slice(0, place)])) error(`${at}.accept`, `"${spelling}" is already accepted`)
          }
        }
      } else {
        error(at, '"type" must be "choice" or "blank"')
      }
    }
  }

  if (problems.length === 0) topicSlips(slug, topic as GrammarTopic, error, warning)
  return { problems, warnings }
}

/** The checks across a topic's questions and examples, run once its shape is right. */
function topicSlips(slug: string, topic: GrammarTopic, error: Note, warning: Note): void {
  const examples = new Map<string, string>()
  for (const lesson of topic.lessons) {
    for (const [number, example] of lesson.examples.entries()) examples.set(loose(example.fr), `${slug}/${lesson.slug}.examples[${number + 1}]`)
  }
  const prompts = new Map<string, string>()

  for (const lesson of topic.lessons) {
    const where = `${slug}/${lesson.slug}`

    // French sentences shown as right must elide where French does
    for (const [number, example] of lesson.examples.entries()) {
      const slip = elisionSlip(plainText(example.fr))
      if (slip) warning(`${where}.examples[${number + 1}]`, `${slip} in "${plainText(example.fr)}"`)
    }
    const slip = elisionSlip(plainText(lesson.mistake.right))
    if (slip) warning(`${where}.mistake`, `${slip} in "${plainText(lesson.mistake.right)}"`)

    // a word typed twice ("le le") is a slip, wherever it is
    eachString(lesson, where, '', (string, at) => {
      const repeated = repeatedWord(string)
      if (repeated) warning(at, `"${repeated}": the same word twice in a row`)
    })

    for (const [number, question] of lesson.questions.entries()) {
      const at = `${where}.questions[${number + 1}]`
      const prompt = plainText(question.prompt)
      const answer = plainText(question.answer)
      const sentence = filledIn(question)
      const others = question.type === 'choice' ? question.options.filter((option) => option !== question.answer) : []

      // the same prompt twice in a topic, give or take case and spaces, is the same question twice
      const twin = prompts.get(loose(question.prompt))
      if (twin) error(at, `the same prompt as ${twin}`)
      else prompts.set(loose(question.prompt), at)

      // an example that is this question with its answer filled in gives the answer away
      const shown = examples.get(loose(sentence ?? answer))
      if (shown) error(at, `${shown} is this question with its answer filled in`)
      const repeated = sentence ? undefined : examples.get(loose(question.prompt))
      if (repeated) warning(at, `the prompt is ${repeated}, which the page shows with its English`)
      for (const [place, example] of lesson.examples.entries()) {
        const near = sentence && loose(example.fr) !== loose(sentence) && likeness(example.fr, sentence) >= 0.8
        if (near) warning(at, `nearly the same as examples[${place + 1}] with the answer filled in: "${plainText(example.fr)}"`)
      }

      // the English line should not hand over the answer (for a choice, unless it also names the other options)
      const giveaway = question.en && !ENGLISH_LOOKALIKES.has(loose(answer)) && hasWords(question.en, answer)
      if (giveaway && !others.some((option) => hasWords(question.en ?? '', option))) {
        warning(at, `the English line "${question.en}" contains the answer "${answer}": does it give it away?`)
      }

      /*
        sameAnswer forgives ’ for ' and extra spaces, but not a missing apostrophe or hyphen, or a space after an
        apostrophe. Inside a typed answer ("s'être", "est-ce") one of those is easy to type; a bare "qu'" has one spelling.
      */
      if (question.type === 'blank' && /\p{L}['-]\p{L}/u.test(answer)) {
        warning(at, `the answer "${answer}" has an apostrophe or a hyphen: is there another right way to type it for "accept"?`)
      }

      /*
        A choice's explanation that names another option but not the answer may contradict it. (Most explanations
        give the rule without repeating the answer, which the quiz shows just above, so that alone is no warning.)
      */
      const named = others.filter((option) => hasWords(question.explanation, option))
      if (named.length > 0 && !hasWords(question.explanation, answer)) {
        warning(at, `the explanation names ${quote(named)} but not the answer "${answer}": "${plainText(question.explanation)}"`)
      }

      // one line, shown after answering
      const length = plainText(question.explanation).length
      if (length > 200) warning(at, `the explanation is ${length} characters long (aim for one line, under 200)`)

      // a French prompt needs its English line
      if (question.en === undefined && languageOf(prompt) === 'fr') warning(at, `no English line for the French prompt "${prompt}"`)

      // the sentence the learner sees as right must elide where French does, and not repeat a word ("que que")
      const french = sentence ?? (question.type === 'choice' && languageOf(answer) === 'fr' ? answer : undefined)
      const elision = french && languageOf(french) !== 'en' ? elisionSlip(french) : undefined
      if (elision) warning(at, `${elision} in "${french}"`)
      const doubled = sentence ? repeatedWord(sentence) : undefined
      if (doubled && !repeatedWord(question.prompt)) warning(at, `"${doubled}": the same word twice in a row in "${sentence}"`)

      // a gap that starts a sentence wants a capital, and one inside a sentence a small letter
      if (prompt.includes(GAP)) {
        const before = prompt.slice(0, prompt.indexOf(GAP))
        const starts = /(?:^|[.?!…]\s+|[«—–]\s*)$/.test(before) || /^\([^)]*\)\s*$/.test(before)
        for (const option of (question.type === 'choice' ? question.options : [question.answer]).filter((entry) => !entry.startsWith('('))) {
          if (starts && /^\p{Ll}/u.test(option)) warning(at, `the gap starts a sentence, so "${option}" should start with a capital`)
          if (!starts && /^\p{Lu}/u.test(option)) warning(at, `the gap is inside a sentence, so "${option}" should start with a small letter`)
        }
      }

      // the right option should not stand out by a capital or a final stop that the others lack
      if (question.type === 'choice') {
        const looks = (option: string) => [/^\p{Lu}/u.test(option), /[.!?…]$/.test(option)]
        const [capital, stop] = looks(question.answer)
        if (others.every((option) => looks(option)[0] !== capital)) warning(at, `only the answer "${question.answer}" ${capital ? 'starts' : 'does not start'} with a capital`)
        if (others.every((option) => looks(option)[1] !== stop)) warning(at, `only the answer "${question.answer}" ${stop ? 'ends' : 'does not end'} with a stop`)
      }
    }

    // two prompts on the same sentence frame in one lesson test the same thing twice
    lesson.questions.forEach((question, number) => {
      for (const [place, other] of lesson.questions.slice(0, number).entries()) {
        if (loose(other.prompt) !== loose(question.prompt) && likeness(other.prompt, question.prompt) >= 0.75) {
          warning(`${where}.questions[${number + 1}]`, `the same frame as questions[${place + 1}]: "${plainText(question.prompt)}" / "${plainText(other.prompt)}"`)
        }
      }
    })
  }
}

/** Warnings across topics: an example used in two lessons, or a question that another topic already asks or shows. */
function crossTopicWarnings(topics: GrammarTopic[]): string[] {
  const warnings: string[] = []
  const examples = new Map<string, string>()
  for (const topic of topics) {
    for (const lesson of topic.lessons) {
      for (const [number, example] of lesson.examples.entries()) {
        const where = `${topic.slug}/${lesson.slug}.examples[${number + 1}]`
        const other = examples.get(loose(example.fr))
        if (other) warnings.push(`${where}: the same example as ${other}`)
        else examples.set(loose(example.fr), where)
      }
    }
  }
  const prompts = new Map<string, string>()
  for (const topic of topics) {
    // the same topic's twins are errors, reported with the topic
    const elsewhere = (where: string | undefined): where is string => where !== undefined && !where.startsWith(`${topic.slug}/`)
    for (const lesson of topic.lessons) {
      for (const [number, question] of lesson.questions.entries()) {
        const at = `${topic.slug}/${lesson.slug}.questions[${number + 1}]`
        // English instructions such as "Which sentence is correct?" are meant to come back
        const key = loose(question.prompt)
        const asked = prompts.get(key)
        if (elsewhere(asked) && languageOf(plainText(question.prompt)) !== 'en') warnings.push(`${at}: the same prompt as ${asked}`)
        if (!asked) prompts.set(key, at)
        const shown = examples.get(loose(filledIn(question) ?? question.answer))
        if (elsewhere(shown)) warnings.push(`${at}: ${shown} is this question with its answer filled in`)
      }
    }
  }
  return warnings
}

/** Reads and checks one topic file. */
function readTopic(slug: string): { topic?: GrammarTopic; problems: string[]; warnings: string[] } {
  if (!existsSync(topicPath(slug))) return { problems: [`${slug}: data/fr/grammar/${slug}.json does not exist`], warnings: [] }
  let value: unknown
  try {
    value = JSON.parse(readFileSync(topicPath(slug), 'utf8'))
  } catch (cause) {
    return { problems: [`${slug}: not valid JSON: ${(cause as Error).message}`], warnings: [] }
  }
  const { problems, warnings } = problemsOf(slug, value)
  return problems.length ? { problems, warnings } : { topic: value as GrammarTopic, problems, warnings }
}

// ---------- commands ----------

const questionCount = (topic: GrammarTopic) => topic.lessons.reduce((sum, lesson) => sum + lesson.questions.length, 0)
const summary = (topic: GrammarTopic) => `${topic.slug}: ${topic.lessons.length} lessons, ${questionCount(topic)} questions`

/** The checked topics and their warnings (listed when asked). Stops with the list of problems if there is any. */
function readChecked(slugs: string[], listWarnings: boolean): { topics: GrammarTopic[]; warnings: string[] } {
  const results = slugs.map(readTopic)
  const problems = results.flatMap((result) => result.problems)
  const topics = results.flatMap((result) => (result.topic ? [result.topic] : []))
  const warnings = [...results.flatMap((result) => result.warnings), ...crossTopicWarnings(topics)]
  if (listWarnings) for (const warning of warnings) console.log(`  warning  ${warning}`)
  if (problems.length > 0) {
    for (const problem of problems) console.log(`  error    ${problem}`)
    console.log(`\n${problems.length} errors: fix them and run the check again.`)
    process.exit(1)
  }
  return { topics, warnings }
}

function check(slug: string | undefined): void {
  const { topics, warnings } = readChecked(slug ? [slug] : written().map((topic) => topic.slug), true)
  if (warnings.length > 0) console.log('')
  for (const topic of topics) console.log(summary(topic))
  if (!topics.length) console.log('No topics written yet.')
  else console.log(`\nNo errors.${warnings.length ? ` ${warnings.length} warnings (above): they do not block, but read them.` : ''}`)
}

/** Topics not written yet are left out. */
function merge(): void {
  // the warnings are counted, not listed: "check" lists them
  const { topics, warnings } = readChecked(written().map((topic) => topic.slug), false)
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true })
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(topics)}\n`)
  for (const topic of topics) console.log(summary(topic))
  console.log(`\nWrote ${topics.length} of ${TOPIC_OUTLINE.length} topics to public/data/fr/grammar.json.`)
  if (warnings.length > 0) console.log(`${warnings.length} warnings: "npm run check:grammar" lists them.`)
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
