/*
  French grammar as one GrammarPack (GRAMMAR SPEC.md), loaded lazily by french.loadGrammar.
  It assembles the content modules and turns the engine's forms into ready-to-show tables.
*/
import { fetchDrills, fetchExercises, fetchTopics } from '../../../lib/grammar/load.ts'
import type { ConjugationRow, ConjugationTable, GrammarPack } from '../../../lib/grammar/types.ts'
import { conjugate, isIrregular, isTenseSlug, withPronoun, type Person, type TenseSlug } from './conjugate.ts'
import { drillQuestion } from './drillQuestions.ts'
import { DRILL_OUTLINE } from './drills.ts'
import { GROUPS } from './groups.ts'
import { GUIDES } from './guides.ts'
import { practice } from './practice.ts'
import { SENTENCE_RULES } from './sentenceRules.ts'
import { COUNT_NOTE, MOODS, TENSES } from './tenses.ts'
import { TOPIC_OUTLINE } from './topics.ts'
import { MORE_VERBS, TOP_50, VERBS, findVerb, type VerbData } from './verbs.ts'

/** The parts of conjugate.ts a table is built from (passed in, so tests can fake them). */
export type Engine = {
  conjugate: typeof conjugate
  withPronoun: typeof withPronoun
  isIrregular: typeof isIrregular
}

/** Persons in table order. il/elle and ils/elles share a row when their forms are the same. */
const ROWS: { persons: Person[]; label: string }[] = [
  { persons: ['je'], label: 'je' },
  { persons: ['tu'], label: 'tu' },
  { persons: ['il', 'elle'], label: 'il, elle' },
  { persons: ['nous'], label: 'nous' },
  { persons: ['vous'], label: 'vous' },
  { persons: ['ils', 'elles'], label: 'ils, elles' },
]

/** The same participle with other agreement endings: parti, partie, partis, parties. */
function isAgreementVariant(a: string, b: string): boolean {
  const bases = (text: string) => {
    const plain = text.replace(/û/g, 'u')
    return [plain, plain.replace(/s$/, ''), plain.replace(/e$/, ''), plain.replace(/es$/, '')]
  }
  const other = new Set(bases(b))
  return bases(a).some((base) => other.has(base))
}

/**
 * The other accepted spellings to list under a form. For je, tu, nous, vous (and one-form tenses)
 * a compound form's other agreements (suis parti / suis partie) are not listed.
 */
function alternativesOf(forms: readonly string[], hideAgreement: boolean): string[] {
  const [first, ...rest] = forms
  if (!hideAgreement || !first.includes(' ')) return rest
  return rest.filter((form) => !isAgreementVariant(first, form))
}

function buildRows(engine: Engine, verb: VerbData, tense: TenseSlug, forms: Record<Person, string[] | null>): ConjugationRow[] {
  const row = (person: Person, label: string): ConjugationRow | null => {
    const accepted = forms[person]
    if (!accepted || accepted.length === 0) return null
    const form = accepted[0]
    const full = engine.withPronoun(person, form, tense, verb)
    const third = person === 'il' || person === 'elle' || person === 'ils' || person === 'elles'
    return {
      label,
      prefix: full.endsWith(form) ? full.slice(0, full.length - form.length) : '',
      form,
      alternatives: alternativesOf(accepted, !third),
      irregular: engine.isIrregular(verb, tense, person),
    }
  }

  return ROWS.flatMap(({ persons, label }) => {
    const [first, second] = persons
    const a = row(first, second ? first : label)
    if (!second) return a ? [a] : []
    const b = row(second, second)
    if (a && b && a.form === b.form) {
      // "il " becomes "il/elle ", "qu'ils " becomes "qu'ils/elles "
      return [{ ...a, label, prefix: a.prefix.replace(new RegExp(`${first} $`), `${first}/${second} `) }]
    }
    return [a, b].filter((entry) => entry !== null)
  })
}

export function buildTable(engine: Engine, verbId: string, tenseSlug: string): ConjugationTable {
  const none: ConjugationTable = { kind: 'persons', rows: [] }
  const verb = findVerb(verbId)
  if (!verb || !isTenseSlug(tenseSlug)) return none
  try {
    const result = engine.conjugate(verb, tenseSlug)
    if (result.kind === 'persons') return { kind: 'persons', rows: buildRows(engine, verb, tenseSlug, result.forms) }
    const forms = result.forms
    if (!forms || forms.length === 0) return { kind: 'single', form: null, alternatives: [], irregular: false }
    return {
      kind: 'single',
      form: forms[0],
      alternatives: alternativesOf(forms, true),
      irregular: engine.isIrregular(verb, tenseSlug, null),
    }
  } catch {
    return none
  }
}

const engine: Engine = { conjugate, withPronoun, isIrregular }

export const frenchGrammar: GrammarPack = {
  tenses: TENSES,
  moods: MOODS,
  countNote: COUNT_NOTE,
  verbs: VERBS,
  top50: TOP_50,
  moreVerbs: MORE_VERBS,
  quickVerbs: ['parler', 'finir', 'attendre', 'être', 'avoir', 'aller', 'faire', 'recevoir'],
  defaultVerb: 'recevoir',
  table: (verbId, tenseSlug) => buildTable(engine, verbId, tenseSlug),
  groups: GROUPS,
  guides: GUIDES,
  topicOutline: TOPIC_OUTLINE,
  loadTopics: () => fetchTopics('fr'),
  drillOutline: DRILL_OUTLINE,
  loadDrills: () => fetchDrills('fr'),
  drillQuestion,
  loadExercises: () => fetchExercises('fr'),
  sentenceRules: SENTENCE_RULES,
  practice,
}
