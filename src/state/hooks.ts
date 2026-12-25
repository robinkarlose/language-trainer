/*
  React hooks over the store. Each hook subscribes with useSyncExternalStore, so a change
  anywhere (grading a card, changing a setting) re-renders every screen that uses the data.
  Derived values (stats, due counts) are calculated with useMemo from the stored data,
  so they are recalculated only when the data changes.

  The app shows one language at a time (settings.language). The due, tricky and stats
  hooks look only at that language's items.
*/
import { use, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { getLanguage } from '../languages/index.ts'
import type { LanguagePack } from '../languages/index.ts'
import type { ItemProgress } from '../lib/srs.ts'
import {
  countDueItems,
  countStatuses,
  getProgress,
  selectDueItems,
  selectStats,
  selectSummary,
  selectTrickyItems,
} from '../lib/storage.ts'
import type { AppData, ItemKind, ProgressSummary, Settings, Stats, StatusCounts } from '../lib/storage.ts'
import type { Word, WordEntry } from '../lib/types.ts'
import { loadDetails, prefetchDetailFiles, withLoadedDetails } from '../lib/wordDetails.ts'
import { detailFileNumbers } from '../lib/wordFiles.ts'
import { loadWordList, type WordList } from '../lib/wordList.ts'
import { store } from './store.ts'

/** The whole data object. Prefer the smaller hooks below. */
export function useAppData(): AppData {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

// Selectors for useSyncExternalStore: a screen that reads only the settings (or only the progress)
// re-renders when that part changes, not on every graded card. Every change builds a new AppData
// but keeps the parts it did not touch (see store.ts).
const getSettings = () => store.getSnapshot().settings
const getProgressMap = () => store.getSnapshot().progress

/** Progress for every item: a map from item id to ItemProgress. */
export function useProgress(): Record<string, ItemProgress> {
  return useSyncExternalStore(store.subscribe, getProgressMap)
}

/** Progress for one item (a fresh "new" item if it was never studied). */
export function useItemProgress(id: string): ItemProgress {
  const data = useAppData()
  return useMemo(() => getProgress(data, id), [data, id])
}

/** The settings. Words and speaker buttons read the language here, so grading a card does not redraw them. */
export function useSettings(): Settings {
  return useSyncExternalStore(store.subscribe, getSettings)
}

/** The language being studied: its name, articles, special letters, voice and sources. */
export function useLanguage(): LanguagePack {
  return getLanguage(useSettings().language)
}

/**
 * The current language's words. The first call suspends while the file loads
 * (the layout shows a loading message), later calls return at once.
 */
export function useWordList(): WordList {
  return use(loadWordList(useSettings().language))
}

export type FullWords = {
  /** The words with their details: undefined while their files load. */
  words: readonly Word[] | undefined
  /** True when a file could not be loaded. */
  failed: boolean
  /** Loads the missing files again after a failure. */
  retry: () => void
}

/**
 * Entries from the word list as full words, with their example, phrases and note, which load
 * on first use (see wordDetails.ts). Words loaded before come at once. Pass the same array for
 * as long as the entries stay the same (state, or useMemo).
 */
export function useFullWords(entries: readonly WordEntry[]): FullWords {
  const { language } = useSettings()
  const ready = useMemo(() => withLoadedDetails(language, entries), [language, entries])
  const [loaded, setLoaded] = useState<{ entries: readonly WordEntry[]; words: readonly Word[] } | null>(null)
  const [failedFor, setFailedFor] = useState<readonly WordEntry[] | null>(null)
  const [attempt, setAttempt] = useState(0)
  const words = ready ?? (loaded?.entries === entries ? loaded.words : undefined)

  useEffect(() => {
    if (words) return
    let current = true
    loadDetails(language, entries).then(
      (result) => current && setLoaded({ entries, words: result }),
      () => current && setFailedFor(entries),
    )
    return () => {
      current = false
    }
  }, [language, entries, words, attempt])

  return {
    words,
    failed: !words && failedFor === entries,
    retry: () => {
      setFailedFor(null)
      setAttempt((count) => count + 1)
    },
  }
}

/**
 * Starts loading the details these entries need, without waiting (the screen does not change):
 * for words the learner is likely to open or study next.
 */
export function usePrefetchDetails(entries: readonly WordEntry[]): void {
  const { language } = useSettings()
  // The file numbers as text, so a new array with the same files starts nothing.
  const files = detailFileNumbers(entries).join(',')
  useEffect(() => {
    if (files) prefetchDetailFiles(language, files.split(',').map(Number))
  }, [language, files])
}

/** Word counts for the current language; streak and today's numbers for all languages. */
export function useStats(): Stats {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectStats(data, today, data.settings.language), [data, today])
}

/** The home page's numbers (stats, due counts, tricky words) in one pass over the progress. */
export function useSummary(): ProgressSummary {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectSummary(data, today, data.settings.language), [data, today])
}

/**
 * How many words (or conjugations, or grammar items) of the current language are due today. Pass the ids of
 * one section to count only that section.
 */
export function useDueCount(ids?: readonly string[], kind: ItemKind = 'word'): number {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => countDueItems(data, today, { ids, kind, language: data.settings.language }), [data, today, ids, kind])
}

/** Ids due today in the current language, oldest first, capped by that kind's review cap. Pass ids to limit to one section. */
export function useDueItems(ids?: readonly string[], kind: ItemKind = 'word'): string[] {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectDueItems(data, today, { ids, kind, language: data.settings.language }), [data, today, ids, kind])
}

/** Every id of one kind due today in the current language, not capped. */
export function useAllDueItems(kind: ItemKind): string[] {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectDueItems(data, today, { kind, language: data.settings.language, cap: Infinity }), [data, today, kind])
}

/** Ids of the current language's items forgotten most often, most lapses first. */
export function useTrickyItems(limit?: number): string[] {
  const data = useAppData()
  return useMemo(() => selectTrickyItems(data, { limit, language: data.settings.language }), [data, limit])
}

/** new / learning (includes review) / mastered / known counts for a list of ids. */
export function useStatusCounts(ids: readonly string[]): StatusCounts {
  const data = useAppData()
  return useMemo(() => countStatuses(data, ids), [data, ids])
}
