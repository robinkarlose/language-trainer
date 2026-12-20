/*
  React hooks over the store. Each hook subscribes with useSyncExternalStore, so a change
  anywhere (grading a card, changing a setting) re-renders every screen that uses the data.
  Derived values (stats, due counts) are calculated with useMemo from the stored data,
  so they are recalculated only when the data changes.
*/
import { useMemo, useSyncExternalStore } from 'react'
import type { ItemProgress } from '../lib/srs.ts'
import {
  countDueItems,
  countStatuses,
  getProgress,
  selectDueItems,
  selectStats,
  selectTrickyItems,
} from '../lib/storage.ts'
import type { AppData, Settings, Stats, StatusCounts } from '../lib/storage.ts'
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

export function useStats(): Stats {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectStats(data, today), [data, today])
}

/** How many items are due today. Pass the ids of one section to count only that section. */
export function useDueCount(ids?: readonly string[]): number {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => countDueItems(data, today, ids), [data, today, ids])
}

/** Ids due today, oldest first, capped by the review cap. Pass ids to limit to one section. */
export function useDueItems(ids?: readonly string[]): string[] {
  const data = useAppData()
  const today = store.getToday()
  return useMemo(() => selectDueItems(data, today, { ids }), [data, today, ids])
}

/** Ids of the items forgotten most often, most lapses first. */
export function useTrickyItems(limit?: number): string[] {
  const data = useAppData()
  return useMemo(() => selectTrickyItems(data, limit), [data, limit])
}

/** new / learning (includes review) / mastered / known counts for a list of ids. */
export function useStatusCounts(ids: readonly string[]): StatusCounts {
  const data = useAppData()
  return useMemo(() => countStatuses(data, ids), [data, ids])
}
