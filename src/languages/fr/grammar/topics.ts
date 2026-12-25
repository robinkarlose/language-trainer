/*
  The ten grammar topics of GRAMMAR SPEC.md section 7, in order. Their lessons are JSON files in
  data/fr/grammar/, merged into public/data/fr/grammar.json.
*/
import type { TopicOutline } from '../../../lib/grammar/types.ts'

export const TOPIC_OUTLINE: readonly TopicOutline[] = [
  { slug: 'prepositions', title: 'Prepositions' },
  { slug: 'pronouns', title: 'Pronouns' },
  { slug: 'connectors', title: 'Connectors' },
  { slug: 'articles', title: 'Articles' },
  { slug: 'adjectives-adverbs', title: 'Adjectives and adverbs' },
  { slug: 'negatives', title: 'Negatives' },
  { slug: 'questions', title: 'Questions' },
  { slug: 'reflexive-verbs', title: 'Reflexive verbs' },
  { slug: 'passive-faire', title: 'Passive, on and faire' },
  { slug: 'reported-speech', title: 'Reported speech' },
]
