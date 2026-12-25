/*
  React hooks over the grammar pack and its topics.
*/
import { use, useEffect, useState } from 'react'
import { useLanguage } from '../../state/index.ts'
import { loadGrammarPack } from './load.ts'
import type { DrillSet, GrammarPack, GrammarTopic } from './types.ts'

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

export type GrammarContent = { pack: GrammarPack; topics: GrammarTopic[]; sets: DrillSet[] }

/** Content loaded before, by language: the review screen comes back after a review and shows it at once. */
const loadedContent = new Map<string, GrammarContent>()

/**
 * Everything grammar items are made from, for the Daily Review (which is outside the grammar
 * pages). Loaded only when `needed`.
 */
export function useGrammarContent(needed: boolean): { content: GrammarContent | undefined; failed: boolean } {
  const language = useLanguage()
  const [state, setState] = useState<{ content: GrammarContent | undefined; failed: boolean }>(() => ({
    content: loadedContent.get(language.code),
    failed: false,
  }))
  useEffect(() => {
    const { loadGrammar } = language
    if (!needed || !loadGrammar) return
    let current = true
    loadGrammarPack({ ...language, loadGrammar })
      .then(async (pack) => ({ pack, topics: await topicsOf(pack), sets: await drillsOf(pack) }))
      .then(
        (content) => {
          loadedContent.set(language.code, content)
          if (current) setState({ content, failed: false })
        },
        () => current && setState({ content: undefined, failed: true }),
      )
    return () => {
      current = false
    }
  }, [language, needed])
  return needed ? state : { content: undefined, failed: false }
}
