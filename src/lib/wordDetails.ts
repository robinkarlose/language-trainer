/*
  The words' details (example sentence, common phrases, note): public/data/<code>/words/details-N.json,
  500 words per file by rank (see wordFiles.ts). A file is fetched the first time one of its words
  is opened, studied or reviewed, then kept; a failed fetch is tried again next time.
  Screens use useFullWords (src/state/hooks.ts), which turns entries from the word list into full words.
*/
import type { LanguageCode } from '../languages/codes.ts'
import type { Word, WordDetail, WordEntry } from './types.ts'
import { WORDS_FOLDER, detailFileName, detailFileNumber, detailFileNumbers, joinWord } from './wordFiles.ts'

type DetailFile = ReadonlyMap<string, WordDetail>

const fileKey = (language: LanguageCode, number: number) => `${language}:${number}`
const loading = new Map<string, Promise<DetailFile>>()
const loaded = new Map<string, DetailFile>()
/** One full word per entry, so a word keeps the same object (memoised rows, React dependencies). */
const fullWords = new WeakMap<WordEntry, Word>()

function loadDetailFile(language: LanguageCode, number: number): Promise<DetailFile> {
  const key = fileKey(language, number)
  let promise = loading.get(key)
  if (!promise) {
    promise = fetch(`${import.meta.env.BASE_URL}data/${language}/${WORDS_FOLDER}/${detailFileName(number)}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load the examples (${response.status} ${response.statusText}).`)
        return response.json() as Promise<Record<string, WordDetail>>
      })
      .then((details) => {
        const file: DetailFile = new Map(Object.entries(details))
        loaded.set(key, file)
        return file
      })
      .catch((error: unknown) => {
        loading.delete(key) // try again next time
        throw error
      })
    loading.set(key, promise)
  }
  return promise
}

/** The entry with its details, if its file is loaded and has it. */
function fullWord(language: LanguageCode, entry: WordEntry): Word | undefined {
  let word = fullWords.get(entry)
  if (!word) {
    const detail = loaded.get(fileKey(language, detailFileNumber(entry.rank)))?.get(entry.id)
    if (!detail) return undefined
    word = joinWord(entry, detail)
    fullWords.set(entry, word)
  }
  return word
}

/** The entries as full words if every file they need is loaded (at once, no waiting), otherwise undefined. */
export function withLoadedDetails(language: LanguageCode, entries: readonly WordEntry[]): Word[] | undefined {
  const words: Word[] = []
  for (const entry of entries) {
    const word = fullWord(language, entry)
    if (!word) return undefined
    words.push(word)
  }
  return words
}

/** Loads the files the entries need, then gives them as full words. Fails if a file cannot be loaded. */
export async function loadDetails(language: LanguageCode, entries: readonly WordEntry[]): Promise<Word[]> {
  await Promise.all(detailFileNumbers(entries).map((number) => loadDetailFile(language, number)))
  const words = withLoadedDetails(language, entries)
  if (!words) throw new Error('Some words have no examples in their file.')
  return words
}

/** Starts loading these files without waiting for them; a failure is left for when they are needed. */
export function prefetchDetailFiles(language: LanguageCode, numbers: readonly number[]): void {
  for (const number of numbers) loadDetailFile(language, number).catch(() => {})
}
