/*
  A language's word list: public/data/<code>/words.json, built by scripts/<code>/enrich.ts.
  It is fetched once per language and kept in memory, with indexes the screens need
  (by id, by frequency section, by level). Screens get it from useWordList() in src/state.
*/
import type { LanguageCode } from '../languages/codes.ts'
import type { SectionRef } from './sections.ts'
import type { Word } from './types.ts'

export type WordList = {
  language: LanguageCode
  /** Every word, most frequent first */
  words: readonly Word[]
  byId: ReadonlyMap<string, Word>
  /** The words of a section or level, most frequent first. Same array every time, so it works as a React dependency. */
  wordsOf(ref: SectionRef): readonly Word[]
  /** The ids of wordsOf(ref), also the same array every time */
  idsOf(ref: SectionRef): readonly string[]
}

/** Builds the indexes for a list of words (sorted by rank here, whatever the order given). */
export function makeWordList(language: LanguageCode, unsorted: readonly Word[]): WordList {
  const words = [...unsorted].sort((a, b) => a.rank - b.rank)
  const byId = new Map(words.map((word) => [word.id, word]))

  // Lists are built on first use and kept, so each section always gets the same array.
  const lists = new Map<string, readonly Word[]>()
  const wordsOf = (ref: SectionRef): readonly Word[] => {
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
  const ids = new Map<readonly Word[], readonly string[]>()
  const idsOf = (ref: SectionRef): readonly string[] => {
    const list = wordsOf(ref)
    let result = ids.get(list)
    if (!result) {
      result = list.map((word) => word.id)
      ids.set(list, result)
    }
    return result
  }

  return { language, words, byId, wordsOf, idsOf }
}

const loading = new Map<LanguageCode, Promise<WordList>>()

/** Fetches a language's words (once; later calls get the same promise). */
export function loadWordList(language: LanguageCode): Promise<WordList> {
  let promise = loading.get(language)
  if (!promise) {
    promise = fetch(`${import.meta.env.BASE_URL}data/${language}/words.json`)
      .then((response) => {
        if (!response.ok) throw new Error(`Could not load the word list (${response.status} ${response.statusText}).`)
        return response.json() as Promise<Word[]>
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
