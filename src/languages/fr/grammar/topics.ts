/*
  The grammar topics, in order. Their lessons are JSON files in data/fr/grammar/, merged into
  public/data/fr/grammar.json.

  The first ten are the topics of GRAMMAR SPEC.md section 7. The ten after them were added on the
  learner's request, to take a strong B2 to C1 (subjunctive in depth, concession, emphasis, register...).
*/
import type { TopicOutline } from '../../../lib/grammar/types.ts'

const OUTLINE: readonly TopicOutline[] = [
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
  // Toward C1
  { slug: 'subjunctive', title: 'The subjunctive in depth' },
  { slug: 'time-condition', title: 'Time and condition' },
  { slug: 'concession', title: 'Concession and contrast' },
  { slug: 'emphasis', title: 'Emphasis and word order' },
  { slug: 'participles', title: 'Participles and the gérondif' },
  { slug: 'relatives-advanced', title: 'Relative pronouns: the hard cases' },
  { slug: 'register', title: 'Formal and everyday French' },
  { slug: 'verb-constructions', title: 'Verbs with tricky constructions' },
  { slug: 'adjective-noun-prepositions', title: 'Prepositions after adjectives and nouns' },
  { slug: 'verb-phrases', title: 'About to, just done, start and stop' },
]

/** The topics after the tenth are the C1 ones. */
export const TOPIC_OUTLINE: readonly TopicOutline[] = OUTLINE.map((topic, index) => (index < 10 ? topic : { ...topic, level: 'c1' }))
