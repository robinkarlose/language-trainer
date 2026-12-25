/*
  The "tense in context" sets (GRAMMAR SPEC.md 12). Each set is one JSON file,
  data/fr/drills/<slug>.json, for a slug in DRILL_OUTLINE (src/languages/fr/grammar/drills.ts).

    node scripts/fr/grammar-drills.ts check                    checks every set written so far
    node scripts/fr/grammar-drills.ts check mixed-c1           checks one set
    node scripts/fr/grammar-drills.ts merge                    writes public/data/fr/drills.json
    (npm run check:drills, npm run build:drills)

  A set:
    {
      "slug": "...", "title": "...",     as in the outline
      "guide": "...",                    only when the outline has one
      "intro": "One or two sentences.",
      "items": [ at least 12 ]
    }
  An item:
    {
      "id": "pci-01",                    unique in the set; never change it (progress is saved under it)
      "sentence": "Quand je suis arrivé, il _____ (pleuvoir) à verse.",
      "verb": "pleuvoir",                the infinitive, as in the brackets ("se lever" for a reflexive verb)
      "person": "il",                    subject of the gap: je, tu, il, elle, nous, vous, ils, elles
      "tense": "imparfait",              the right tense (a slug from conjugate.ts)
      "others": ["passe-compose"],       1 to 3 wrong tenses, offered as choices
      "also": ["futur-proche"],          optional: tenses that are also right when typed
                                         (never offered as choices; the feedback names them)
      "en": "When I arrived, it was pouring.",
      "why": "One line: why this tense."
    }

  Writing items:
  - The French sentence itself should fix the tense: the learner also types it without the
    other choices. No "other" tense may be acceptable for the meaning in "en". When a second
    tense is just as right (the futur proche beside the futur simple, say), list it in "also"
    rather than lose the sentence; never list a tense that is only "less likely".
  - The gap holds the whole verb form, the reflexive pronoun included. Keep "que", "qu'il"
    and subject pronouns outside it.
  - With être in a compound tense, use il, elle, ils or elles, and make a noun subject's
    gender obvious. No item may depend on knowing a noun's gender.
  - No preceding direct object with avoir (the participle would agree), and no adverb or
    "pas" that belongs between the auxiliary and the participle.
  - With "je", the sentence says "je" or "j'", so every choice must elide in the same way.
*/
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { asDrillSet, checkDrillSet } from '../../src/languages/fr/grammar/drillCheck.ts'
import { DRILL_OUTLINE } from '../../src/languages/fr/grammar/drills.ts'
import type { DrillSet } from '../../src/lib/grammar/types.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const DRILL_DIR = join(ROOT, 'data/fr/drills')
const OUTPUT_FILE = join(ROOT, 'public/data/fr/drills.json')

const setPath = (slug: string) => join(DRILL_DIR, `${slug}.json`)
const written = () => DRILL_OUTLINE.map((set) => set.slug).filter((slug) => existsSync(setPath(slug)))

/** The checked sets. Stops with the list of problems if there is any. */
function readChecked(slugs: string[]): DrillSet[] {
  const problems: string[] = []
  const sets: DrillSet[] = []
  for (const slug of slugs) {
    let value: unknown
    try {
      value = JSON.parse(readFileSync(setPath(slug), 'utf8'))
    } catch (cause) {
      problems.push(`${slug}: cannot read data/fr/drills/${slug}.json: ${(cause as Error).message}`)
      continue
    }
    const report = checkDrillSet(slug, value)
    for (const warning of report.warnings) console.log(`  warning  ${warning}`)
    problems.push(...report.problems)
    if (report.problems.length === 0) sets.push(asDrillSet(value))
  }
  if (problems.length > 0) {
    for (const problem of problems) console.log(`  error    ${problem}`)
    console.log(`\n${problems.length} errors: fix them and run the check again.`)
    process.exit(1)
  }
  return sets
}

const summary = (set: DrillSet) => `${set.slug}: ${set.items.length} items`

function check(slug: string | undefined): void {
  const sets = readChecked(slug ? [slug] : written())
  for (const set of sets) console.log(summary(set))
  console.log(sets.length ? '\nNo errors.' : 'No sets written yet.')
}

/** Sets not written yet are left out. */
function merge(): void {
  const sets = readChecked(written())
  mkdirSync(dirname(OUTPUT_FILE), { recursive: true })
  writeFileSync(OUTPUT_FILE, `${JSON.stringify(sets)}\n`)
  for (const set of sets) console.log(summary(set))
  console.log(`\nWrote ${sets.length} of ${DRILL_OUTLINE.length} sets to public/data/fr/drills.json.`)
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
    console.log('Usage: node scripts/fr/grammar-drills.ts check [set] | merge')
    process.exit(2)
}
