/*
  React hooks over the store. Each hook subscribes with useSyncExternalStore, so a change
  anywhere (grading a card, changing a setting) re-renders every screen that uses the data.
  Derived values (stats, due counts) are calculated with useMemo from the stored data,
  so they are recalculated only when the data changes.

  The app shows one language at a time (settings.language). The due, tricky and stats
  hooks look only at that language's items.
*/
import { use, useMemo, useSyncExternalStore } from 'react'
import { getLanguage } from '../languages/index.ts'
import type { LanguagePack } from '../languages/index.ts'
import type { ItemProgress } from '../lib/srs.ts'
import {
  countDueItems,
  countStatuses,
  getProgress,
  selectDueItems,
  selectStats,
  selectTrickyItems,
} from '../lib/storage.ts'
import type { AppData, ItemKind, Settings, Stats, StatusCounts } from '../lib/storage.ts'
import { loadWordList, type WordList } from '../lib/wordList.ts'
import { store } from './store.ts'

/** The whole data object. Prefer the smaller hooks below. */
export function useAppData(): AppData {
  return useSyncExternalStore(store.subscribe, store.getSnapshot)
}

/** Progress for every item: a map from item id to ItemProgress. */
export function useProgress(): Record<string, ItemProgress> {
  return useAppData().progress
}

/** Progress for one item (a fresh "new" item if it was never studied). */
export function useItemProgress(id: string): ItemProgress {
  const data = useAppData()
  return useMemo(() => getProgress(data, id), [data, id])
}

export function useSettings(): Settings {
  return useAppData().settings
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

/** Word counts for the current language; streak and today's numbers for all languages. */
export function useStats(): Stats {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectStats(data, today, data.settings.language), [data, today])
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
