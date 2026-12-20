/*
  Shared data types. Every module codes against these.
  `Word` is exactly the shape in the spec (section 3.3), produced by the data pipeline.
*/
import type { Level } from './sections.ts'

export type { Level }

export type PartOfSpeech = 'noun' | 'verb' | 'adj' | 'adv' | 'pron' | 'prep' | 'conj' | 'det' | 'other'

export type Gender = 'm' | 'f' | 'm/f'

/** Theme of a word's example sentence (spec section 3.3). */
export type Topic = 'medieval' | 'renaissance' | 'baroque' | '19th-century' | 'modern' | 'art' | 'everyday'

/** A common phrase with the word, e.g. { fr: "prendre une décision", en: "to make a decision", blank: "décision" }. */
export type Collocation = {
  fr: string
  en: string
  /** The word's form inside the phrase, so it can be blanked out in quizzes. */
  blank: string
}

export type Word = {
  /** For example "prendre-v" */
  id: string
  /** 1 to 5000, by frequency */
  rank: number
  lemma: string
  pos: PartOfSpeech
  gender?: Gender
  /** "prendre", "la maison", "l'arbre (m)", "le/la collègue" */
  display: string
  /** 1 to 3 English meanings, most common first */
  meanings: string[]
  example: string
  exampleEn: string
  /** The exact form of the word used in the example sentence */
  exampleClozeForm: string
  collocations: Collocation[]
  notes?: string
  topic?: Topic
  level: Level
  levelEstimated: boolean
}

/** Learning status of any studied item (spec section 7). */
export type ItemStatus = 'new' | 'learning' | 'review' | 'mastered' | 'known'

/** Flashcard grades. Quiz answers map to them too: wrong = 'again', right = 'good'. */
export type Grade = 'again' | 'hard' | 'good' | 'easy'
