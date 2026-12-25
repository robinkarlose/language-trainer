/*
  Writing and reading the app's word files, public/data/<code>/words/ (the layout is described in
  src/lib/wordFiles.ts): a language's merge step writes them, scripts/validate-words.ts reads them
  back and checks that the list and the details files fit together.
*/
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Word, WordDetail, WordListItem } from '../../src/lib/types.ts'
import { LIST_FILE, detailFileName, detailFileNumber, joinWord, listItem, wordDetail } from '../../src/lib/wordFiles.ts'
import type { Problem } from './word-checks.ts'

/** The words of each details file, by file number, in rank order. */
function groupByDetailFile(words: readonly Word[]): Map<number, Word[]> {
  const groups = new Map<number, Word[]>()
  for (const word of [...words].sort((a, b) => a.rank - b.rank)) {
    const number = detailFileNumber(word.rank)
    const group = groups.get(number)
    if (group) group.push(word)
    else groups.set(number, [word])
  }
  return groups
}

/**
 * Writes the list and the details files for these words, one word per line (small, and still
 * easy to read and compare). Any other JSON file in the folder is deleted, so a details file
 * whose words have left the list does not stay behind. Returns the names of the files written.
 */
export function writeWordFiles(folder: string, words: readonly Word[]): string[] {
  const files = new Map<string, string>()
  const sorted = [...words].sort((a, b) => a.rank - b.rank)
  files.set(LIST_FILE, `[\n${sorted.map((word) => JSON.stringify(listItem(word))).join(',\n')}\n]\n`)
  for (const [number, group] of groupByDetailFile(words)) {
    const lines = group.map((word) => `${JSON.stringify(word.id)}: ${JSON.stringify(wordDetail(word))}`)
    files.set(detailFileName(number), `{\n${lines.join(',\n')}\n}\n`)
  }
  mkdirSync(folder, { recursive: true })
  for (const name of readdirSync(folder)) if (name.endsWith('.json') && !files.has(name)) rmSync(join(folder, name))
  for (const [name, text] of files) writeFileSync(join(folder, name), text)
  return [...files.keys()]
}

function readJson(path: string): unknown {
  return JSON.parse(readFileSync(path, 'utf8'))
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

/**
 * Reads the word files back into whole words, for the checks in word-checks.ts. The problems
 * are the ways the files do not fit together: a missing or unreadable file, a word without
 * details or in the wrong file, details of no word, a wrong phrase count, a file left over.
 */
export function readWordFiles(folder: string): { words: Word[]; problems: Problem[] } {
  const problems: Problem[] = []
  const error = (id: string, message: string) => problems.push({ id, severity: 'error', message })
  const listPath = join(folder, LIST_FILE)
  if (!existsSync(listPath)) {
    error('(files)', `${LIST_FILE} is missing`)
    return { words: [], problems }
  }
  let list: unknown
  try {
    list = readJson(listPath)
  } catch (cause) {
    error('(files)', `${LIST_FILE} is not valid JSON: ${(cause as Error).message}`)
    return { words: [], problems }
  }
  if (!Array.isArray(list) || !list.every(isRecord)) {
    error('(files)', `${LIST_FILE} must be a list of words`)
    return { words: [], problems }
  }
  const items = list as WordListItem[]

  // The details files the list needs, read once each.
  const numbers = [...new Set(items.map((item) => detailFileNumber(item.rank)))]
  const details = new Map<number, Record<string, WordDetail>>()
  for (const number of numbers) {
    const name = detailFileName(number)
    if (!existsSync(join(folder, name))) {
      error('(files)', `${name} is missing`)
      continue
    }
    try {
      const file = readJson(join(folder, name))
      if (isRecord(file)) details.set(number, file as Record<string, WordDetail>)
      else error('(files)', `${name} must map word ids to their details`)
    } catch (cause) {
      error('(files)', `${name} is not valid JSON: ${(cause as Error).message}`)
    }
  }

  const words: Word[] = []
  const used = new Set<string>()
  for (const item of items) {
    const number = detailFileNumber(item.rank)
    const file = details.get(number)
    if (!file) continue // reported above
    const detail = file[item.id]
    if (!isRecord(detail)) {
      error(item.id, `no details in ${detailFileName(number)}`)
      continue
    }
    used.add(`${number}:${item.id}`)
    const word = joinWord(item, detail)
    if (item.phraseCount !== (Array.isArray(word.collocations) ? word.collocations.length : 0)) {
      error(item.id, `the list says ${item.phraseCount} phrases, ${detailFileName(number)} has ${word.collocations?.length ?? 0}`)
    }
    words.push(word)
  }
  for (const [number, file] of details) {
    for (const id of Object.keys(file)) {
      if (!used.has(`${number}:${id}`)) error(id, `has details in ${detailFileName(number)} but is not in the list with a rank of that file`)
    }
  }
  const needed = new Set([LIST_FILE, ...numbers.map(detailFileName)])
  for (const name of readdirSync(folder)) {
    if (name.endsWith('.json') && !needed.has(name)) error('(files)', `${name} is left over (no word in the list needs it): run the merge again`)
  }
  return { words, problems }
}
