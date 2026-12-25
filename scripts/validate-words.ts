/*
  The validation script (spec section 3.3): checks every language's finished word files,
  public/data/<code>/words/ (a list and details files, see src/lib/wordFiles.ts). The files must
  fit together (every word of the list has its details in the right file, and nothing is left
  over), every word needs a meaning, nouns a gender, the example must contain its cloze form and
  each phrase its blank (exactly once, as the quizzes need), and ranks must run from 1 to the
  language's word count with no gaps or repeats.

    npm run validate:words            errors and a summary
    npm run validate:words -- --all   warnings too

  Exits with an error code if anything is wrong, so it can guard a build.
*/
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LANGUAGES } from '../src/languages/index.ts'
import { LIST_FILE, WORDS_FOLDER } from '../src/lib/wordFiles.ts'
import { checkWordList, printProblems, themedShare } from './lib/word-checks.ts'
import { readWordFiles } from './lib/word-files.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const showWarnings = process.argv.includes('--all')
let totalErrors = 0

for (const language of Object.values(LANGUAGES)) {
  const folder = join(ROOT, `public/data/${language.code}/${WORDS_FOLDER}`)
  if (!existsSync(join(folder, LIST_FILE))) {
    console.log(`${language.name}: no word files yet (${folder})`)
    totalErrors++
    continue
  }
  const { words, problems: fileProblems } = readWordFiles(folder)
  const problems = [...fileProblems, ...checkWordList(words, language)]
  // The single file the app loaded before the split would be published for nothing.
  if (existsSync(join(ROOT, `public/data/${language.code}/words.json`))) {
    problems.push({ id: '(files)', severity: 'error', message: `public/data/${language.code}/words.json is no longer used: delete it (the merge does)` })
  }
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
