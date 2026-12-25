/*
  A language's word list: public/data/<code>/words/list.json (see wordFiles.ts), built by
  scripts/<code>/enrich.ts. It is fetched once per language and kept in memory, with indexes the
  screens need (by id, by frequency section, by level). Screens get it from useWordList() in
  src/state. The words' examples and phrases are in separate files: see wordDetails.ts.
*/
import type { LanguageCode } from '../languages/codes.ts'
import type { SectionRef } from './sections.ts'
import type { WordEntry, WordListItem } from './types.ts'
import { LIST_FILE, WORDS_FOLDER } from './wordFiles.ts'

export type WordList = {
  language: LanguageCode
  /** Every word, most frequent first */
  words: readonly WordEntry[]
  byId: ReadonlyMap<string, WordEntry>
  /** The words of a section or level, most frequent first. Same array every time, so it works as a React dependency. */
  wordsOf(ref: SectionRef): readonly WordEntry[]
  /** The ids of wordsOf(ref), also the same array every time */
  idsOf(ref: SectionRef): readonly string[]
  /** How many common phrases the words of a section or level have (before their details are loaded) */
  phraseCountOf(ref: SectionRef): number
}

/** Builds the indexes for a list of words (sorted by rank here, whatever the order given). */
export function makeWordList(language: LanguageCode, unsorted: readonly WordListItem[]): WordList {
  const items = [...unsorted].sort((a, b) => a.rank - b.rank)
  const words: readonly WordEntry[] = items
  const byId = new Map(words.map((word) => [word.id, word]))
  const phraseCounts = new Map(items.map((item) => [item.id, item.phraseCount]))

  // Lists are built on first use and kept, so each section always gets the same array.
  const lists = new Map<string, readonly WordEntry[]>()
  const wordsOf = (ref: SectionRef): readonly WordEntry[] => {
    const key = ref.kind === 'rank' ? `rank:${ref.section.firstRank}-${ref.section.lastRank}` : `level:${ref.level}`
    let list = lists.get(key)
    if (!list) {
      list = ref.kind === 'rank'
        ? words.filter((word) => word.rank >= ref.section.firstRank && word.rank <= ref.section.lastRank)
        : words.filter((word) => word.level === ref.level)
      lists.set(key, list)
    }
    return list
  }
  const ids = new Map<readonly WordEntry[], readonly string[]>()
  const idsOf = (ref: SectionRef): readonly string[] => {
    const list = wordsOf(ref)
    let result = ids.get(list)
    if (!result) {
      result = list.map((word) => word.id)
      ids.set(list, result)
    }
    return result
  }
  const phraseTotals = new Map<readonly string[], number>()
  const phraseCountOf = (ref: SectionRef): number => {
    const list = idsOf(ref)
    let total = phraseTotals.get(list)
    if (total === undefined) {
      total = list.reduce((sum, id) => sum + (phraseCounts.get(id) ?? 0), 0)
      phraseTotals.set(list, total)
    }
    return total
  }

  return { language, words, byId, wordsOf, idsOf, phraseCountOf }
}

const loading = new Map<LanguageCode, Promise<WordList>>()

/** Fetches a language's words (once; later calls get the same promise). */
export function loadWordList(language: LanguageCode): Promise<WordList> {
  let promise = loading.get(language)
  if (!promise) {
    promise = fetch(`${import.meta.env.BASE_URL}data/${language}/${WORDS_FOLDER}/${LIST_FILE}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load the word list (${response.status} ${response.statusText}).`)
        return response.json() as Promise<WordListItem[]>
      })
      .then((words) => makeWordList(language, words))
      .catch((error: unknown) => {
        loading.delete(language) // try again next time
        throw error
      })
    loading.set(language, promise)
  }
  return promise
}

/** The word list if it is loaded or loading (undefined if no screen has asked for it yet). */
export function wordListLoad(language: LanguageCode): Promise<WordList> | undefined {
  return loading.get(language)
}
