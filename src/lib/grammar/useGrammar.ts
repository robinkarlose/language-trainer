/*
  React hooks over the grammar pack and its written files: topics, drill sets and exercises.
*/
import { use, useEffect, useState } from 'react'
import { useLanguage } from '../../state/index.ts'
import { loadGrammarPack } from './load.ts'
import type { DrillSet, GrammarPack, GrammarTopic, TopicExercises } from './types.ts'

/**
 * The current language's grammar. Suspends while it loads. Only call it below GrammarSection,
 * which shows "not found" for a language without grammar.
 */
export function useGrammar(): GrammarPack {
  const language = useLanguage()
  const { loadGrammar } = language
  if (!loadGrammar) throw new Error(`${language.name} has no grammar section.`)
  return use(loadGrammarPack({ ...language, loadGrammar }))
}

/** One written file per pack: loaded once, kept, and tried again after a failure. */
function loader<T>(load: (pack: GrammarPack) => Promise<T>) {
  const loads = new WeakMap<GrammarPack, Promise<T>>()
  return (pack: GrammarPack): Promise<T> => {
    let promise = loads.get(pack)
    if (!promise) {
      promise = load(pack).catch((error: unknown) => {
        loads.delete(pack)
        throw error
      })
      loads.set(pack, promise)
    }
    return promise
  }
}

const topicsOf = loader((pack) => pack.loadTopics())
const drillsOf = loader((pack) => pack.loadDrills())
const exercisesOf = loader((pack) => pack.loadExercises())

type Loaded<T> = { value: T | undefined; failed: boolean }

/** A written file of the pack. It does not suspend, so the menu and pages show at once. */
function useLoaded<T>(pack: GrammarPack, load: (pack: GrammarPack) => Promise<T>): Loaded<T> {
  const [state, setState] = useState<Loaded<T>>({ value: undefined, failed: false })
  useEffect(() => {
    let current = true
    load(pack).then(
      (value) => current && setState({ value, failed: false }),
      () => current && setState({ value: undefined, failed: true }),
    )
    return () => {
      current = false
    }
  }, [pack, load])
  return state
}

export type TopicsState = {
  /** Undefined while loading */
  topics: GrammarTopic[] | undefined
  failed: boolean
}

/** The written topics. */
export function useTopics(pack: GrammarPack): TopicsState {
  const { value, failed } = useLoaded(pack, topicsOf)
  return { topics: value, failed }
}

/** The written "tense in context" sets. */
export function useDrills(pack: GrammarPack): { sets: DrillSet[] | undefined; failed: boolean } {
  const { value, failed } = useLoaded(pack, drillsOf)
  return { sets: value, failed }
}

/** The written exercises (a larger file, loaded only by the pages that use it). */
export function useExercises(pack: GrammarPack): { exercises: TopicExercises[] | undefined; failed: boolean } {
  const { value, failed } = useLoaded(pack, exercisesOf)
  return { exercises: value, failed }
}

export type GrammarContent = {
  pack: GrammarPack
  topics: GrammarTopic[]
  sets: DrillSet[]
  /** Empty unless they were asked for: only items of loaded exercises are asked or ever dropped as gone */
  exercises: TopicExercises[]
}

/**
 * Content loaded before, by language and whether it has the exercises: the review screen comes
 * back after a review and shows it at once.
 */
const loadedContent = new Map<string, GrammarContent>()
const contentKey = (code: string, withExercises: boolean) => `${code}:${withExercises ? 'exercises' : 'lessons'}`
const loadedFor = (code: string, withExercises: boolean) =>
  loadedContent.get(contentKey(code, true)) ?? (withExercises ? undefined : loadedContent.get(contentKey(code, false)))

type ContentState = { content: GrammarContent | undefined; failed: boolean; key: string }

/**
 * Everything grammar items are made from, for the Daily Review (which is outside the grammar
 * pages). Loaded only when `needed`; the exercises, a larger file, only `withExercises` (when one
 * of them is due), so a review without them stays fast. If only the exercises fail to load, the
 * review goes on without them (none is asked or dropped) and they are tried again next time.
 */
export function useGrammarContent(needed: boolean, withExercises = false): { content: GrammarContent | undefined; failed: boolean } {
  const language = useLanguage()
  const key = contentKey(language.code, withExercises)
  const [state, setState] = useState<ContentState>(() => ({ content: loadedFor(language.code, withExercises), failed: false, key }))
  useEffect(() => {
    const { loadGrammar } = language
    if (!needed || !loadGrammar) return
    let current = true
    loadGrammarPack({ ...language, loadGrammar })
      .then(async (pack) => {
        const [topics, sets, exercises] = await Promise.all([
          topicsOf(pack),
          drillsOf(pack),
          withExercises ? exercisesOf(pack).catch(() => undefined) : [],
        ])
        return { content: { pack, topics, sets, exercises: exercises ?? [] }, complete: exercises !== undefined }
      })
      .then(
        ({ content, complete }) => {
          // Kept for the next visit only when nothing is missing, so failed exercises are tried again
          if (complete) loadedContent.set(key, content)
          if (current) setState({ content, failed: false, key })
        },
        () => current && setState({ content: undefined, failed: true, key }),
      )
    return () => {
      current = false
    }
  }, [language, needed, withExercises, key])
  if (!needed) return { content: undefined, failed: false }
  // Until the load for what is needed now has come, what was loaded before for it (if anything).
  return state.key === key ? state : { content: loadedFor(language.code, withExercises), failed: false }
}
