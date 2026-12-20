/*
  The validation script (spec section 3.3): checks every language's finished word file,
  public/data/<code>/words.json. Every word needs a meaning, nouns a gender, the example must
  contain its cloze form and each phrase its blank (exactly once, as the quizzes need), and
  ranks must run from 1 to the language's word count with no gaps or repeats.

    npm run validate:words            errors and a summary
    npm run validate:words -- --all   warnings too

  Exits with an error code if anything is wrong, so it can guard a build.
*/
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LANGUAGES } from '../src/languages/index.ts'
import type { Word } from '../src/lib/types.ts'
import { checkWordList, printProblems, themedShare } from './lib/word-checks.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const showWarnings = process.argv.includes('--all')
let totalErrors = 0

for (const language of Object.values(LANGUAGES)) {
  const path = join(ROOT, `public/data/${language.code}/words.json`)
  if (!existsSync(path)) {
    console.log(`${language.name}: no word file yet (${path})`)
    totalErrors++
    continue
  }
  const words: Word[] = JSON.parse(readFileSync(path, 'utf8'))
  const problems = checkWordList(words, language)
  const errors = problems.filter((problem) => problem.severity === 'error').length
  const warnings = problems.length - errors
  const nouns = words.filter((word) => word.pos === 'noun')
  const phrases = words.reduce((sum, word) => sum + word.collocations.length, 0)
  console.log(
    `${language.name}: ${words.length} words, ${errors} errors, ${warnings} warnings. ` +
      `${nouns.length} nouns, ${phrases} phrases, ${Math.round(themedShare(words) * 100)}% of examples on the history and art theme.`,
  )
  totalErrors += printProblems(problems, { showWarnings })
}

if (totalErrors > 0) {
  console.log(`\n${totalErrors} errors.`)
  process.exit(1)
}
console.log('\nAll word files are valid.')
