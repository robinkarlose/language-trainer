/*
  Extra practice for every grammar lesson: translate, fix the mistake, rewrite. Each topic is
  one JSON file, data/fr/exercises/<topic>.json, for a topic in TOPIC_OUTLINE whose lessons
  are in data/fr/grammar/<topic>.json.

    node scripts/fr/grammar-exercises.ts check                  checks every topic written so far
    node scripts/fr/grammar-exercises.ts check prepositions     checks one topic
    node scripts/fr/grammar-exercises.ts check prepositions <path>   checks a draft file elsewhere
    node scripts/fr/grammar-exercises.ts merge                  writes public/data/fr/exercises.json
    (npm run check:exercises, npm run build:exercises)

  Errors are always wrong and stop the merge. Warnings are for a person to judge.

  A topic:
    {
      "topic": "prepositions",
      "lessons": [                        in the topic's lesson order
        {
          "lesson": "verbs-with-a-de",    the lesson's slug
          "translate": [ at least 20 ],
          "fix": [ at least 10 ],
          "rewrite": [ none, or at least 4 ]
        }
      ]
    }

  Item ids ("t01", "f01", "r01") are unique in the lesson and never change: progress is saved
  under them. New items get the next free number.

  translate: the learner reads English and types the whole French sentence.
    { "id": "t01",
      "en": "She finally decided to sell her car.",
      "hint": "tu",                       optional, 40 characters at most (see below)
      "fr": "Elle a finalement décidé de vendre sa voiture.",
      "also": ["Elle a enfin décidé de vendre sa voiture."],    optional
      "note": "Décider takes **de** before an infinitive." }

  fix: one sentence with exactly one grammar mistake; the learner types it corrected.
    { "id": "f01",
      "wrong": "J'ai commencé de apprendre le piano à huit ans.",
      "right": "J'ai commencé à apprendre le piano à huit ans.",
      "also": [...],                      optional: other corrections that are just as right
      "why": "Commencer takes **à** before an infinitive." }

  rewrite: the learner rewrites a sentence as told.
    { "id": "r01",
      "task": "Join the two sentences with « dont ».",
      "from": "J'ai enfin lu ce livre. Tu m'avais tellement parlé de ce livre.",
      "fr": "J'ai enfin lu ce livre dont tu m'avais tellement parlé.",
      "also": [...],
      "note": "Parler **de** quelque chose: the relative pronoun is **dont**." }

  How answers are compared: case, commas, quotation marks, the space before ? ! : ; and the final
  full stop do not count; ’ and ' are the same; accents count. A typed answer that matches "fr"
  (or "right") or one of "also" is right. Anything else is shown next to the model answer and the
  learner decides whether theirs was right too, so "also" should hold every answer a good teacher
  would accept: the fewer right answers the app misses, the better.

  Writing the items (read the lesson first: its rule, points and examples):
  - Every item practises its lesson's point. Vary the contexts (home, work, travel, friends,
    news, feelings, money, health) and the length (6 to 20 words). Mix difficulty: a third easy,
    a third medium, a third hard for the lesson's level (C1 topics are C1).
  - Modern, natural, standard French that a native speaker would really say or write. Not
    textbook-stiff, no rare words that distract from the point. A sentence in everyday register
    is fine where the lesson is about speech (dropping ne, dislocation); say so in the note.
  - Each French sentence is correct: spelling, accents, agreement, elision, hyphens. Use French
    typography: a space before ? ! : ; and « guillemets » with spaces inside. Straight apostrophes.
  - Never the lesson's own examples or quick-practice sentences: write fresh ones.
  - Any fact in a sentence must be true; when unsure, use an everyday sentence. Invented people
    have common first names. No real living people.
  - Gender: never make an item about knowing a noun's gender. No fix item whose mistake is
    le/la, un/une or a feminine/masculine ending. Agreement items only where the gender is plain
    from the sentence (elle, Marie, les filles). (The learner picks up gender by feel; the app
    forgives a le/la slip in a typed answer.)

  translate:
  - The English is natural English, and it leads to the lesson's structure: a good translation
    uses the point being practised. Where English is ambiguous, pin it down:
      you   -> "hint": "tu" or "vous" (or put both versions in "fr"/"also")
      I/we with an agreeing participle or adjective -> "hint": "a woman speaking", or give both
      they  -> make it plain (the girls, my brothers) or give ils and elles versions
      tense -> English can blur passé composé/imparfait: write the English so one is right, or
               give both when both are right.
  - "also": word-order variants, on/nous, est-ce que/inversion where the lesson allows, common
    synonyms that change nothing (enfin/finalement), the futur proche beside the futur simple when
    both are natural. Do NOT list an answer that is only acceptable or that dodges the point in a
    way a teacher would mark wrong. Usually 1 to 6; none is fine when there is really one way.
  - "note": the point in this sentence, one line. **bold** for the key French words.

  fix:
  - Exactly one mistake, a mistake learners really make with this lesson's point (the one a
    teacher would circle). Everything else in the sentence is perfect. The mistake changes at
    most a few words. Never a spelling or accent slip, never gender (see above).
  - "right" is the most natural correction; "also" holds other corrections just as right
    (e.g. moving the word instead of changing it).
  - "why": names the rule in one line.

  rewrite:
  - The classic transformation exercise: passive/active, direct/reported speech, two sentences
    into one with a relative pronoun, a clause into a gérondif or a noun, a subjunctive clause
    after a given start, etc. Only where the lesson naturally has one; otherwise leave it empty.
  - "task" says exactly what to do, in English, and when the start matters it gives it in
    « guillemets »: Start with « Bien que ». The task must make one structure the answer.
  - "fr": the model answer; "also": the other right ones (word order, synonyms).

  After writing a topic, run the check, then re-read every item as a strict French teacher:
  is the French right and natural? Does the English lead to exactly this French? Is every
  answer a teacher would accept in "fr" or "also"? Is each fix exactly one real mistake?
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { asTopicExercises, checkTopicExercises, crossTopicDuplicates } from '../../src/languages/fr/grammar/exerciseCheck.ts'
import { TOPIC_OUTLINE } from '../../src/languages/fr/grammar/topics.ts'
import type { GrammarTopic, TopicExercises } from '../../src/lib/grammar/types.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const EXERCISE_DIR = join(ROOT, 'data/fr/exercises')
const TOPIC_DIR = join(ROOT, 'data/fr/grammar')
const OUTPUT_FILE = join(ROOT, 'public/data/fr/exercises.json')

const exercisePath = (slug: string) => join(EXERCISE_DIR, `${slug}.json`)
const written = () => TOPIC_OUTLINE.map((topic) => topic.slug).filter((slug) => existsSync(exercisePath(slug)))

function readTopic(slug: string): GrammarTopic | undefined {
  const path = join(TOPIC_DIR, `${slug}.json`)
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as GrammarTopic) : undefined
}

/** The checked topics. Stops with the list of problems if there is any. */
function readChecked(slugs: string[], draft?: string): TopicExercises[] {
  const problems: string[] = []
  const topics: TopicExercises[] = []
  for (const slug of slugs) {
    let value: unknown
    try {
      value = JSON.parse(readFileSync(draft ?? exercisePath(slug), 'utf8'))
    } catch (cause) {
      problems.push(`${slug}: cannot read ${draft ?? `data/fr/exercises/${slug}.json`}: ${(cause as Error).message}`)
      continue
    }
    const report = checkTopicExercises(slug, value, readTopic(slug))
    for (const warning of report.warnings) console.log(`  warning  ${warning}`)
    problems.push(...report.problems)
    if (report.problems.length === 0) topics.push(asTopicExercises(value))
  }
  if (problems.length === 0) problems.push(...crossTopicDuplicates(topics))
  if (problems.length > 0) {
    for (const problem of problems) console.log(`  error    ${problem}`)
    console.log(`\n${problems.length} errors: fix them and run the check again.`)
    process.exit(1)
  }
  return topics
}

function summary(topic: TopicExercises): string {
  const count = (kind: 'translate' | 'fix' | 'rewrite') => topic.lessons.reduce((sum, lesson) => sum + lesson[kind].length, 0)
  return `${topic.topic}: ${topic.lessons.length} lessons, ${count('translate')} translate, ${count('fix')} fix, ${count('rewrite')} rewrite`
}

function check(slug: string | undefined, draft: string | undefined): void {
  const topics = readChecked(slug ? [slug] : written(), slug ? draft : undefined)
  for (const topic of topics) console.log(summary(topic))
  console.log(topics.length ? '\nNo errors.' : 'No topics written yet.')
}

/** Topics not written yet are left out. */
function merge(): void {
  const topics = readChecked(written())
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true })
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(topics)}\n`)
  for (const topic of topics) console.log(summary(topic))
  console.log(`\nWrote ${topics.length} of ${TOPIC_OUTLINE.length} topics to public/data/fr/exercises.json.`)
}

const [command, argument, draft] = process.argv.slice(2)
switch (command) {
  case 'check':
    check(argument, draft)
    break
  case 'merge':
    merge()
    break
  default:
    console.log('Usage: node scripts/fr/grammar-exercises.ts check [topic] | merge')
    process.exit(2)
}
