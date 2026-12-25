/*
  The "tense in context" sets, in order. Their sentences are JSON files in data/fr/drills/,
  checked and merged into public/data/fr/drills.json by scripts/fr/grammar-drills.ts.
*/
import type { DrillOutline } from '../../../lib/grammar/types.ts'

export const DRILL_OUTLINE: readonly DrillOutline[] = [
  { slug: 'passe-compose-imparfait', title: 'Passé composé or imparfait?', guide: 'passe-compose-ou-imparfait' },
  { slug: 'subjonctif-indicatif', title: 'Subjunctive or indicative?', guide: 'subjonctif-ou-indicatif' },
  { slug: 'phrases-avec-si', title: 'Sentences with si', guide: 'phrases-avec-si' },
  { slug: 'futur-anterieur', title: 'Future and future perfect' },
  { slug: 'plus-que-parfait', title: 'Telling a story in the past' },
  { slug: 'conditionnel', title: 'The conditional: polite, hypothetical, reported' },
  { slug: 'depuis-il-y-a', title: 'Depuis, il y a, pendant: which tense?' },
  { slug: 'mixed-c1', title: 'Mixed tenses: C1 challenge' },
]
