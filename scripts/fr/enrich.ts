/*
  Step 3 of the build (spec section 3.3): English meanings, an example sentence and common
  phrases for every French word, written in batches of 100 words.

  The words come from data/fr/wordlist.raw.json (step 2). Each batch is written by Claude,
  following scripts/fr/ENRICH.md, to data/fr/enriched/batch-NNN.json, so the work can stop
  and resume at any batch. Batches are matched to words by id, not by position.

    node scripts/fr/enrich.ts status            which batches are done
    node scripts/fr/enrich.ts input 7           the 100 words of batch 7 (ranks 601 to 700)
    node scripts/fr/enrich.ts check 7           checks batch-007.json ("check all" checks every batch)
    node scripts/fr/enrich.ts merge             writes the app's word files, public/data/fr/words/, from all batches
    node scripts/fr/enrich.ts merge --partial   the same, leaving out words with no batch yet (for development)
    node scripts/fr/enrich.ts todo              words with no entry in any batch (after the word list was rebuilt)
    node scripts/fr/enrich.ts prune             deletes entries for words no longer in the word list
*/
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { french } from '../../src/languages/fr.ts'
import type { Gender, Topic, Word } from '../../src/lib/types.ts'
import { WORDS_FOLDER } from '../../src/lib/wordFiles.ts'
import { checkWord, checkWordList, printProblems, themedShare, THEMED_TARGET, TOPICS, type Problem } from '../lib/word-checks.ts'
import { readWordFiles, writeWordFiles } from '../lib/word-files.ts'
import type { RawWord } from './pipeline.ts'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..')
const RAW_FILE = join(ROOT, 'data/fr/wordlist.raw.json')
const BATCH_DIR = join(ROOT, 'data/fr/enriched')
/** The list and details files the app loads (see src/lib/wordFiles.ts) */
const OUTPUT_FOLDER = join(ROOT, 'public/data/fr', WORDS_FOLDER)
/** The single file the app loaded before the words were split: deleted by merge. */
const OLD_OUTPUT_FILE = join(ROOT, 'public/data/fr/words.json')
export const BATCH_SIZE = 100

/** One word as written in a batch file. See scripts/fr/ENRICH.md. */
type Entry = {
  id: string
  gender?: Gender
  display?: string
  meanings: string[]
  example: string
  exampleEn: string
  cloze: string
  /** [phrase, English, blank] */
  phrases: [string, string, string][]
  topic: Topic
  notes?: string
  /** Doubts about the word itself (not a real word, wrong part of speech...). Not copied into the app. */
  flag?: string
}
const ENTRY_KEYS = new Set(['id', 'gender', 'display', 'meanings', 'example', 'exampleEn', 'cloze', 'phrases', 'topic', 'notes', 'flag'])

const rawWords: RawWord[] = JSON.parse(readFileSync(RAW_FILE, 'utf8'))
const rawById = new Map(rawWords.map((word) => [word.id, word]))
const batchCount = Math.ceil(rawWords.length / BATCH_SIZE)

const batchName = (batch: number) => `batch-${String(batch).padStart(3, '0')}.json`
const batchPath = (batch: number) => join(BATCH_DIR, batchName(batch))
const wordsOfBatch = (batch: number) => rawWords.filter((word) => Math.ceil(word.rank / BATCH_SIZE) === batch)

// ---------- turning an entry into a Word ----------

/** Trims, collapses spaces and uses straight apostrophes. */
const clean = (text: string) => text.replace(/[’ʼ]/g, "'").replace(/\s+/g, ' ').trim()
/** French typography: a non-breaking space before ? ! : ; and inside « ». */
const frenchText = (text: string) =>
  clean(text).replace(/\s+([?!:;»])/g, '\u00a0$1').replace(/«\s*/g, '«\u00a0')

function toWord(raw: RawWord, entry: Entry): Word {
  const gender = raw.pos === 'noun' ? (entry.gender ?? raw.gender) : undefined
  const display = entry.display ?? (raw.pos === 'noun' && gender ? french.nounDisplay(raw.lemma, gender) : raw.lemma)
  const phrases = Array.isArray(entry.phrases) ? entry.phrases : []
  return {
    id: raw.id,
    rank: raw.rank,
    lemma: raw.lemma,
    pos: raw.pos,
    ...(gender ? { gender } : {}),
    display: clean(String(display)),
    meanings: Array.isArray(entry.meanings) ? entry.meanings.map((meaning) => clean(String(meaning))) : [],
    example: frenchText(String(entry.example ?? '')),
    exampleEn: clean(String(entry.exampleEn ?? '')),
    exampleClozeForm: clean(String(entry.cloze ?? '')),
    collocations: phrases.map((phrase) => ({
      phrase: frenchText(String(phrase?.[0] ?? '')),
      en: clean(String(phrase?.[1] ?? '')),
      blank: clean(String(phrase?.[2] ?? '')),
    })),
    ...(entry.notes ? { notes: clean(entry.notes) } : {}),
    topic: entry.topic,
    level: raw.level,
    levelEstimated: raw.levelEstimated,
  }
}

// ---------- reading and checking batches ----------

type BatchResult = { batch: number; exists: boolean; words: Word[]; problems: Problem[]; flags: string[] }

/** Ids found in every batch file except `skip`, to catch a word written twice. */
function idsInOtherBatches(skip: number): Map<string, number> {
  const found = new Map<string, number>()
  if (!existsSync(BATCH_DIR)) return found
  for (const file of readdirSync(BATCH_DIR)) {
    const match = /^batch-(\d{3})\.json$/.exec(file)
    if (!match || Number(match[1]) === skip) continue
    try {
      const entries: unknown = JSON.parse(readFileSync(join(BATCH_DIR, file), 'utf8'))
      if (Array.isArray(entries)) {
        for (const entry of entries) if (entry && typeof entry.id === 'string') found.set(entry.id, Number(match[1]))
      }
    } catch {
      // a broken file is reported when that batch is checked
    }
  }
  return found
}

function readBatch(batch: number, others = idsInOtherBatches(batch)): BatchResult {
  const result: BatchResult = { batch, exists: false, words: [], problems: [], flags: [] }
  const path = batchPath(batch)
  const error = (id: string, message: string) => result.problems.push({ id, severity: 'error', message })
  const warn = (id: string, message: string) => result.problems.push({ id, severity: 'warning', message })
  if (!existsSync(path)) return result
  result.exists = true

  let entries: unknown
  try {
    entries = JSON.parse(readFileSync(path, 'utf8'))
  } catch (cause) {
    error('(file)', `not valid JSON: ${(cause as Error).message}`)
    return result
  }
  if (!Array.isArray(entries)) {
    error('(file)', 'the file must be a JSON array of words')
    return result
  }

  const seen = new Set<string>()
  for (const [index, value] of entries.entries()) {
    const entry = value as Entry
    const id = entry && typeof entry.id === 'string' ? entry.id : `(entry ${index + 1})`
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      error(id, 'each word must be a JSON object')
      continue
    }
    const raw = rawById.get(entry.id)
    if (!raw) {
      error(id, 'not in the word list (check the id)')
      continue
    }
    if (seen.has(entry.id)) error(id, 'written twice in this batch')
    seen.add(entry.id)
    const otherBatch = others.get(entry.id)
    if (otherBatch !== undefined) error(id, `also written in ${batchName(otherBatch)}`)

    for (const key of Object.keys(entry)) if (!ENTRY_KEYS.has(key)) error(id, `unknown field "${key}"`)
    if (raw.pos !== 'noun' && entry.gender !== undefined) error(id, 'only nouns get a gender')
    if (raw.pos === 'noun' && entry.gender === undefined) error(id, 'nouns need "gender"')
    if (!Array.isArray(entry.phrases)) error(id, '"phrases" must be a list (it may be empty)')
    else if (!entry.phrases.every((phrase) => Array.isArray(phrase) && phrase.length === 3)) {
      error(id, 'each phrase must be [phrase, English, blank]')
    }
    if (!TOPICS.includes(entry.topic)) error(id, `"topic" must be one of: ${TOPICS.join(', ')}`)

    // things to look at again, not errors
    if (raw.pos === 'noun' && entry.gender && raw.gender && raw.gender !== 'm/f' && entry.gender !== raw.gender) {
      warn(id, `gender changed from the word list's "${raw.gender}" to "${entry.gender}"`)
    }
    if (raw.pos === 'noun' && entry.gender === 'm/f') warn(id, 'gender kept as m/f: is the noun really used with both le and la?')
    if (entry.display !== undefined && raw.pos === 'noun' && entry.gender) {
      if (clean(entry.display) === french.nounDisplay(raw.lemma, entry.gender)) warn(id, '"display" is the same as the automatic one, so it is not needed')
    }
    if (entry.flag) result.flags.push(`${id}: ${entry.flag}`)

    const word = toWord(raw, entry)
    result.words.push(word)
    result.problems.push(...checkWord(word, french))
  }

  for (const raw of wordsOfBatch(batch)) {
    if (!seen.has(raw.id) && !others.has(raw.id)) error(raw.id, 'missing from this batch')
  }
  const share = themedShare(result.words)
  if (result.words.length > 0 && share < THEMED_TARGET) {
    warn('(batch)', `${Math.round(share * 100)}% of the examples are on the history and art theme (aim for at least ${THEMED_TARGET * 100}%)`)
  }
  return result
}

/** Every batch on disk, read once. */
function readAllBatches(): BatchResult[] {
  return Array.from({ length: batchCount }, (_, i) => readBatch(i + 1))
}

// ---------- commands ----------

function parseBatchNumber(text: string | undefined): number {
  const batch = Number(text)
  if (!Number.isInteger(batch) || batch < 1 || batch > batchCount) {
    console.error(`Give a batch number from 1 to ${batchCount}.`)
    process.exit(2)
  }
  return batch
}

function showInput(batch: number): void {
  const words = wordsOfBatch(batch)
  console.log(`# Batch ${batch}: ranks ${words[0].rank} to ${words.at(-1)!.rank}. Write data/fr/enriched/${batchName(batch)} (rules: scripts/fr/ENRICH.md)`)
  console.log('# rank | id | lemma | part of speech | gender in the word list | CEFR level')
  for (const word of words) {
    console.log([word.rank, word.id, word.lemma, word.pos, word.gender ?? '', word.level].join(' | '))
  }
}

function showTodo(): void {
  const written = idsInOtherBatches(0) // every batch file: there is no batch 0
  const words = rawWords.filter((word) => !written.has(word.id))
  if (words.length === 0) {
    console.log('Every word in the list has an entry.')
    return
  }
  console.log(`# ${words.length} words have no entry in any batch yet (rules: scripts/fr/ENRICH.md)`)
  console.log('# rank | id | lemma | part of speech | gender in the word list | CEFR level')
  for (const word of words) {
    console.log([word.rank, word.id, word.lemma, word.pos, word.gender ?? '', word.level].join(' | '))
  }
}

/** After the word list is rebuilt, removes the entries of words that left it. */
function prune(): void {
  let removed = 0
  for (let batch = 1; batch <= batchCount; batch++) {
    const path = batchPath(batch)
    if (!existsSync(path)) continue
    const entries: Entry[] = JSON.parse(readFileSync(path, 'utf8'))
    const kept = entries.filter((entry) => rawById.has(entry.id))
    if (kept.length === entries.length) continue
    for (const entry of entries) if (!rawById.has(entry.id)) console.log(`${batchName(batch)}: removed ${entry.id}`)
    removed += entries.length - kept.length
    writeFileSync(path, `[\n${kept.map((entry) => JSON.stringify(entry)).join(',\n')}\n]\n`)
  }
  console.log(removed ? `\nRemoved ${removed} entries.` : 'Every entry is still in the word list.')
}

function check(batchText: string | undefined): void {
  const batches = batchText === 'all' ? readAllBatches().filter((result) => result.exists) : [readBatch(parseBatchNumber(batchText))]
  let errors = 0
  for (const result of batches) {
    if (!result.exists) {
      console.log(`${batchName(result.batch)} does not exist yet.`)
      errors++
      continue
    }
    const errorCount = result.problems.filter((problem) => problem.severity === 'error').length
    const warningCount = result.problems.length - errorCount
    console.log(`${batchName(result.batch)}: ${result.words.length} words, ${errorCount} errors, ${warningCount} warnings, ${Math.round(themedShare(result.words) * 100)}% themed`)
    errors += printProblems(result.problems)
    for (const flag of result.flags) console.log(`  flag     ${flag}`)
  }
  if (errors > 0) {
    console.log(`\n${errors} errors: fix them and run the check again.`)
    process.exit(1)
  }
  console.log('\nNo errors.')
}

function status(): void {
  const results = readAllBatches()
  const done = results.filter((result) => result.exists)
  const lines = results.map((result) => {
    if (!result.exists) return `${batchName(result.batch)}  missing`
    const errorCount = result.problems.filter((problem) => problem.severity === 'error').length
    return `${batchName(result.batch)}  ${result.words.length} words${errorCount ? `, ${errorCount} errors` : ''}`
  })
  console.log(lines.join('\n'))
  const wordTotal = done.reduce((sum, result) => sum + result.words.length, 0)
  console.log(`\n${done.length} of ${batchCount} batches written, ${wordTotal} of ${rawWords.length} words.`)
  const missing = results.filter((result) => !result.exists).map((result) => result.batch)
  if (missing.length) console.log(`Batches still to write: ${missing.join(', ')}`)
}

function merge(partial: boolean): void {
  const results = readAllBatches()
  const wordsById = new Map<string, Word>()
  const problems: Problem[] = []
  for (const result of results) {
    problems.push(...result.problems.filter((problem) => !(partial && problem.message === 'missing from this batch')))
    for (const word of result.words) wordsById.set(word.id, word)
  }
  const words = rawWords.flatMap((raw) => wordsById.get(raw.id) ?? [])
  const missing = rawWords.length - words.length
  if (!partial) problems.push(...checkWordList(words, french).filter((problem) => problem.id === '(list)'))

  const errors = printProblems(problems, { showWarnings: false })
  const warnings = problems.length - errors
  if (errors > 0) {
    console.log(`\n${errors} errors (and ${warnings} warnings): nothing written. Run "check" on the batches to see the details.`)
    process.exit(1)
  }
  const files = writeWordFiles(OUTPUT_FOLDER, words)
  rmSync(OLD_OUTPUT_FILE, { force: true })
  // Read back, so a mistake in the split shows here rather than in the app.
  const readBack = readWordFiles(OUTPUT_FOLDER)
  if (printProblems(readBack.problems) > 0 || readBack.words.length !== words.length) {
    console.log('\nThe files written do not read back as the same words.')
    process.exit(1)
  }
  console.log(
    `Wrote ${words.length} words to public/data/fr/${WORDS_FOLDER}/ (${files.length} files)` +
      `${missing ? ` (${missing} words have no batch yet and were left out)` : ''}. ${warnings} warnings.`,
  )
}

const [command, argument] = process.argv.slice(2)
switch (command) {
  case 'status':
    status()
    break
  case 'input':
    showInput(parseBatchNumber(argument))
    break
  case 'check':
    check(argument)
    break
  case 'merge':
    merge(argument === '--partial')
    break
  case 'todo':
    showTodo()
    break
  case 'prune':
    prune()
    break
  default:
    console.log('Usage: node scripts/fr/enrich.ts status | input <batch> | check <batch|all> | merge [--partial] | todo | prune')
    process.exit(2)
}
