/*
  React hooks over the grammar pack and its topics.
*/
import { use, useEffect, useState } from 'react'
import { useLanguage } from '../../state/index.ts'
import { loadGrammarPack } from './load.ts'
import type { GrammarPack, GrammarTopic } from './types.ts'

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

const topicLoads = new WeakMap<GrammarPack, Promise<GrammarTopic[]>>()

export type TopicsState = {
  /** Undefined while loading */
  topics: GrammarTopic[] | undefined
  failed: boolean
}

/** The written topics. It does not suspend, so the menu and pages show at once. */
export function useTopics(pack: GrammarPack): TopicsState {
  const [state, setState] = useState<TopicsState>({ topics: undefined, failed: false })
  useEffect(() => {
    let current = true
    let load = topicLoads.get(pack)
    if (!load) {
      load = pack.loadTopics()
      topicLoads.set(pack, load)
    }
    load.then(
      (topics) => current && setState({ topics, failed: false }),
      () => {
        topicLoads.delete(pack)
        if (current) setState({ topics: undefined, failed: true })
      },
    )
    return () => {
      current = false
    }
  }, [pack])
  return state
}
