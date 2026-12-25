/*
  Which tenses and verbs a screen shows, worked out from the pack.
*/
import type { GrammarPack, TenseInfo, VerbInfo } from './types.ts'

/** A verb page's three blocks. The four constructions are not part of the 21. */
export function tenseBlocks(tenses: readonly TenseInfo[]) {
  const counted = tenses.filter((tense) => tense.mood !== 'construction')
  return {
    top4: counted.filter((tense) => tense.top4),
    everyday: counted.filter((tense) => !tense.top4 && tense.tag === 'everyday'),
    folded: counted.filter((tense) => !tense.top4 && tense.tag !== 'everyday'),
  }
}

/** The verbs for these ids, in order; unknown ids are left out. */
export function verbsById(pack: GrammarPack, ids: readonly string[]): VerbInfo[] {
  const byId = new Map(pack.verbs.map((verb) => [verb.id, verb]))
  return ids.flatMap((id) => byId.get(id) ?? [])
}

/** "Conjugates the same way": a model's family; for a family verb, its model and the rest of the family. */
export function relatedVerbs(pack: GrammarPack, verb: VerbInfo): VerbInfo[] {
  if (!verb.familyOf) return verbsById(pack, verb.family)
  const [model] = verbsById(pack, [verb.familyOf])
  if (!model) return []
  return [model, ...verbsById(pack, model.family.filter((id) => id !== verb.id))]
}
