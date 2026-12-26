/*
  Loading a language's grammar: the pack (a lazy chunk) and its written topics, drill sets and
  exercises (JSON files). Each is fetched once and kept.
*/
import type { LanguagePack } from '../../languages/index.ts'
import type { DrillSet, GrammarPack, GrammarTopic, TopicExercises } from './types.ts'

const packs = new Map<string, Promise<GrammarPack>>()

/** The language's grammar pack. The same promise every time, so it can be passed to use(). */
export function loadGrammarPack(language: LanguagePack & Required<Pick<LanguagePack, 'loadGrammar'>>): Promise<GrammarPack> {
  let promise = packs.get(language.code)
  if (!promise) {
    promise = language.loadGrammar().catch((error: unknown) => {
      packs.delete(language.code) // try again next time
      throw error
    })
    packs.set(language.code, promise)
  }
  return promise
}

/** public/data/<code>/grammar.json. No file yet (a 404) means no topics are written. */
export const fetchTopics = (code: string) => fetchList<GrammarTopic>(`${code}/grammar.json`, 'topics')

/** public/data/<code>/drills.json, in the same way. */
export const fetchDrills = (code: string) => fetchList<DrillSet>(`${code}/drills.json`, 'sets')

/** public/data/<code>/exercises.json, in the same way. */
export const fetchExercises = (code: string) => fetchList<TopicExercises>(`${code}/exercises.json`, 'topics')

async function fetchList<T>(path: string, key: string): Promise<T[]> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${path}`)
  if (response.status === 404) return []
  if (!response.ok) throw new Error(`Could not load ${path} (${response.status} ${response.statusText}).`)
  // The dev server answers a missing file with the app's HTML page instead of a 404.
  if (response.headers.get('content-type')?.includes('text/html')) return []
  const data = (await response.json()) as T[] | Record<string, T[]>
  return Array.isArray(data) ? data : data[key]
}
