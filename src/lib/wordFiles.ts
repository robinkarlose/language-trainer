/*
  How a language's finished words are stored for the app, in public/data/<code>/words/:
    list.json        every word, most frequent first, with what lists, search and multiple choice
                     need (a WordListItem per line)
    details-N.json   the example, phrases, note and topic of 500 words by rank, by id: details-1.json
                     holds ranks 1 to 500, details-2.json 501 to 1000, and so on
  The list is small enough to load at once; a word's details load when it is opened, studied or
  reviewed. Written by scripts/<code>/enrich.ts merge, checked by scripts/validate-words.ts.
  No browser or Node features here: the app and the scripts share it.
*/
import type { Word, WordDetail, WordEntry, WordListItem } from './types.ts'

export const WORDS_FOLDER = 'words'
export const LIST_FILE = 'list.json'
export const DETAIL_FILE_SIZE = 500

/** Which details file holds the word of this rank: 1 for ranks 1 to 500, 2 for 501 to 1000... */
export const detailFileNumber = (rank: number) => Math.ceil(rank / DETAIL_FILE_SIZE)

export const detailFileName = (number: number) => `details-${number}.json`

/** The details files these words need, in order. */
export function detailFileNumbers(words: readonly Pick<WordEntry, 'rank'>[]): number[] {
  return [...new Set(words.map((word) => detailFileNumber(word.rank)))].sort((a, b) => a - b)
}

/** The list part of a finished word. */
export function listItem(word: Word): WordListItem {
  const { id, rank, lemma, pos, gender, display, meanings, level, levelEstimated } = word
  return { id, rank, lemma, pos, ...(gender === undefined ? {} : { gender }), display, meanings, level, levelEstimated, phraseCount: word.collocations.length }
}

/** The details part of a finished word. */
export function wordDetail(word: Word): WordDetail {
  const { example, exampleEn, exampleClozeForm, collocations, notes, topic } = word
  return { example, exampleEn, exampleClozeForm, collocations, ...(notes === undefined ? {} : { notes }), ...(topic === undefined ? {} : { topic }) }
}

/** An entry and its details as one word (without the list file's phrase count). */
export function joinWord(entry: WordEntry, detail: WordDetail): Word {
  const { phraseCount: _count, ...rest } = entry as WordEntry & { phraseCount?: number }
  return { ...rest, ...detail }
}
