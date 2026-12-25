/*
  Shared data types. Every module codes against these.
  `Word` is the shape in the spec (section 3.3), produced by the data pipeline, with two
  changes so the same shape works for every language: ids start with the language code
  ("fr:prendre-v"), and a collocation's phrase is in `phrase` (the spec calls it `fr`).
*/
import type { Level } from './sections.ts'

export type { Level }

export type PartOfSpeech = 'noun' | 'verb' | 'adj' | 'adv' | 'pron' | 'prep' | 'conj' | 'det' | 'other'

/** Noun gender. 'm/f' means either (le/la collègue). German will add 'n' (neuter). */
export type Gender = 'm' | 'f' | 'm/f'

/** Theme of a word's example sentence (spec section 3.3). */
export type Topic = 'medieval' | 'renaissance' | 'baroque' | '19th-century' | 'modern' | 'art' | 'everyday'

/** A common phrase with the word, e.g. { phrase: "prendre une décision", en: "to make a decision", blank: "décision" }. */
export type Collocation = {
  /** The phrase in the language being learned */
  phrase: string
  en: string
  /** The word's form inside the phrase, so it can be blanked out in quizzes. */
  blank: string
}

export type Word = {
  /** The language code, a colon, then the word's own id: "fr:prendre-v" */
  id: string
  /** 1 is the most frequent word; the last is the language's word count (5,000 for French) */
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

/**
 * The part of a word every screen needs: lists, search, flashcard fronts, multiple-choice
 * options. The app loads all of them at once (see wordFiles.ts). A full Word is one too.
 */
export type WordEntry = Pick<Word, 'id' | 'rank' | 'lemma' | 'pos' | 'gender' | 'display' | 'meanings' | 'level' | 'levelEstimated'>

/** The rest of a word: loaded when the word is opened, studied or reviewed. */
export type WordDetail = Pick<Word, 'example' | 'exampleEn' | 'exampleClozeForm' | 'collocations' | 'notes' | 'topic'>

/** A line of the list file: the entry, and how many phrases its details hold (for the Phrases tab's count). */
export type WordListItem = WordEntry & { phraseCount: number }

/** Learning status of any studied item (spec section 7). */
export type ItemStatus = 'new' | 'learning' | 'review' | 'mastered' | 'known'

/** Flashcard grades. Quiz answers map to them too: wrong = 'again', right = 'good'. */
export type Grade = 'again' | 'hard' | 'good' | 'easy'
