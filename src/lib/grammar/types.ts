/*
  The grammar section as the language-neutral screens see it (GRAMMAR SPEC.md).
  A language with grammar gives a GrammarPack through LanguagePack.loadGrammar, which is
  lazy-loaded, so the vocabulary pages do not get slower to open.

  Text marked RichText uses two inline marks: **bold** (shown in the accent colour, e.g. the
  verb form in an example) and *italic* (words quoted in the explanation, e.g. *avoir*).
*/

import type { Rng } from '../quiz/random.ts'
import type { Question } from '../quiz/types.ts'

export type RichText = string

/** A conjugation item: one verb in one tense. */
export type ConjugationItem = { verbId: string; tense: string }

/** A choice of verbs on the practice page. */
export type PracticeVerbSet = { id: string; label: string; verbIds: readonly string[] }

/** A conjugation as the results screen lists it when it was missed. */
export type MissedConjugation = {
  /** The verb and the tense, as written */
  verb: string
  tense: string
  /** The right form, with its pronoun: "nous avons reçu" (for "which tense" questions, the form asked about) */
  form: string
  /** The verb page */
  to: string
}

/** 'choice': pick the form; 'type': type it; 'tense': name the tense of a form. */
export type PracticeKind = 'choice' | 'type' | 'tense'

export type PracticeQuestion = {
  question: Question
  missed: MissedConjugation
}

/** What the practice and review screens need from a language's conjugations. */
export type PracticeInfo = {
  /** The tenses selected to begin with */
  defaultTenses: readonly string[]
  /** Top 50 first (the default), then the groups */
  verbSets: readonly PracticeVerbSet[]
  /** The id a verb in a tense is scheduled under */
  itemId(verbId: string, tense: string): string
  /** Undefined for a word id, or a verb or tense this language does not have */
  parseItem(id: string): ConjugationItem | undefined
  /** False for tenses that are only recognised: they are asked as 'tense' questions and never scheduled */
  isScheduled(tense: string): boolean
  /** Does the verb have any form in this tense? */
  exists(item: ConjugationItem): boolean
  /** A question about the item, the person picked at random. Undefined when there is no form. */
  question(item: ConjugationItem, kind: PracticeKind, rng: Rng): PracticeQuestion | undefined
}

/** Everyday: learn to say it. Formal: mostly written. Literary: learn to recognise it. */
export type TenseTag = 'everyday' | 'formal' | 'literary'

/** A recipe line, shown as tiles: `j'ai` + `reçu` = `j'ai reçu`. */
export type Recipe = {
  /** The building blocks: ["j'ai", "reçu"]. One part is fine: ["recevoir"]. */
  parts: string[]
  /** What they make: "j'ai reçu" */
  result: string
  /** The sign before the result. Default "=". "recevoir → reçu" uses "→". */
  sign?: '=' | '→'
}

/** A French example with its English. The forms to highlight are in **bold** in `fr`. */
export type GrammarExample = {
  fr: RichText
  en: string
}

export type MoodInfo = {
  /** "indicatif", "subjonctif", "conditionnel", "imperatif", "infinitif", "participe", "construction" */
  id: string
  /** As shown: "Indicatif", ..., and "Also useful" for the constructions */
  name: string
}

export type TenseInfo = {
  /** Used in addresses: "passe-compose" */
  slug: string
  /** French name: "Passé composé" */
  name: string
  /** English name: "past (completed)" */
  english: string
  tag: TenseTag
  /** A MoodInfo id. The top 4 are "indicatif"; the four everyday constructions are "construction". */
  mood: string
  /** présent, passé composé, imparfait, futur simple */
  top4: boolean
  /** False for the tenses with one form instead of persons: infinitives, participles, gérondif */
  hasPersons: boolean
  recipe: Recipe
  when: RichText
  how: RichText
  /** Exactly 2 */
  examples: GrammarExample[]
  watchOut?: RichText
}

export type VerbInfo = {
  /** Used in addresses and item ids: "recevoir", "s-asseoir", "se-taire" */
  id: string
  /** As written: "s'asseoir" */
  infinitive: string
  meaning: string
  group: 1 | 2 | 3
  auxiliary: 'avoir' | 'être'
  /** For example: "avoir when it has a direct object" (descendre, monter, passer, rentrer, retourner, sortir) */
  auxiliaryNote?: string
  pastParticiple: string
  /** 1 to 50 for the top 50, 51 to 60 for the ten B2/C1 verbs, absent for the others */
  rank?: number
  /** For a "Same pattern" verb: the id of the verb it conjugates like (comprendre: "prendre") */
  familyOf?: string
  /** For a top-50 verb: the ids of its "Same pattern" verbs */
  family: string[]
  /** A difference from its model, e.g. "but vous interdisez" */
  note?: string
}

/** One row of a conjugation table. */
export type ConjugationRow = {
  /** Who the row is for, for screen readers: "il, elle" */
  label: string
  /** Shown before the form: "je ", "j'", "que tu ", "qu'il ", "" for the imperative */
  prefix: string
  /** The form to show: "reçois", "ai reçu", "m'assieds" */
  form: string
  /** Other accepted spellings of the form, shown small: ["paye"], ["assois"] */
  alternatives: string[]
  /** Not what the group's regular pattern would give: shown in the accent colour on verb pages */
  irregular: boolean
}

/**
 * What a tense looks like for one verb. Persons that do not exist are left out
 * (falloir has only "il"; the imperative only tu, nous, vous). A tense marked "no imp."
 * gives rows: [] and the screens show a dash.
 */
export type ConjugationTable =
  | { kind: 'persons'; rows: ConjugationRow[] }
  | { kind: 'single'; form: string | null; alternatives: string[]; irregular: boolean }

/** A table in a group page or a guide. */
export type GrammarTable = {
  head: string[]
  rows: RichText[][]
}

export type VerbGroupInfo = {
  number: 1 | 2 | 3
  /** "Group 1: infinitive in -er" */
  title: string
  /** How to recognise the group, as written in the spec */
  intro: RichText[]
  /** Verb id of the model shown in the top 4 tenses: parler, finir, attendre */
  model: string
  /** The common verbs listed for the group (ids) */
  verbs: string[]
  /** Group 1: the spelling changes. Group 3: the small patterns. */
  table?: GrammarTable
  /** Notes under the table, e.g. the footnote on protéger */
  notes?: RichText[]
}

export type GuideBlock =
  | { type: 'points'; items: RichText[] }
  | { type: 'table'; table: GrammarTable }

export type GuideInfo = {
  /** "etre-ou-avoir" */
  slug: string
  /** "Être or avoir?" */
  title: string
  blocks: GuideBlock[]
  /** The tenses the "Try it" link opens in practice */
  tryTenses: string[]
}

/** A question in a lesson's quick practice (not scheduled for review). */
export type LessonQuestion =
  | {
      type: 'choice'
      /** The question, often a sentence with _____ for the gap */
      prompt: RichText
      /** Its English, if it helps */
      en?: RichText
      options: string[]
      /** Exactly one of the options */
      answer: string
      /** One line, shown after answering */
      explanation: RichText
    }
  | {
      type: 'blank'
      /** A sentence with _____ for the gap */
      prompt: RichText
      en?: RichText
      /** The right answer, shown first */
      answer: string
      /** Other spellings that also count */
      accept?: string[]
      explanation: RichText
    }

export type GrammarLesson = {
  /** Used in addresses: "verbs-with-a-de" */
  slug: string
  title: string
  /** The rule in one sentence */
  answer: RichText
  /** 2 to 5 short points, with a table when there are forms to compare */
  points: RichText[]
  table?: GrammarTable
  /** Exactly 3 */
  examples: GrammarExample[]
  mistake: { wrong: string; right: string; why: string }
  /** Exactly 8 */
  questions: LessonQuestion[]
}

export type GrammarTopic = {
  /** Used in addresses: "prepositions" */
  slug: string
  title: string
  /** One or two sentences for the topic page */
  intro: RichText
  lessons: GrammarLesson[]
}

/** The topics in order, before their lessons are written. */
export type TopicOutline = {
  slug: string
  title: string
  /** 'c1' for the topics past the spec's ten: shown under "Toward C1" */
  level?: 'c1'
}

/** A "tense in context" sentence: one gap, the learner chooses or types the verb form. */
export type DrillItem = {
  /** Unique in the set and never changed (progress is saved under it): "pci-01" */
  id: string
  /** Exactly one _____ followed by the infinitive in brackets: "Hier, il _____ (pleuvoir)." */
  sentence: string
  /** The infinitive, as in the brackets */
  verb: string
  /** The subject of the gap: je, tu, il, elle, nous, vous, ils or elles */
  person: string
  /** The right tense's slug */
  tense: string
  /** 1 to 3 wrong tenses offered as choices */
  others: string[]
  /**
   * Tenses that are also right here when the form is typed, e.g. ["futur-proche"] beside the
   * futur simple. Never offered as choices; the feedback names their forms.
   */
  also?: string[]
  en: string
  /** One line: why this tense */
  why: string
}

export type DrillSet = {
  slug: string
  title: string
  /** One or two sentences for the drill page */
  intro: string
  /** The guide this set practises, if any */
  guide?: string
  items: DrillItem[]
}

/** The drill sets in order, before they are written. */
export type DrillOutline = {
  slug: string
  title: string
  guide?: string
}

/** A lesson question, drill sentence or exercise as the results screen lists it when it was missed. */
export type MissedGrammar = {
  /** The sentence or question, with the answer filled in */
  text: string
  /** Where it comes from: the lesson or the set */
  detail: string
  /** The lesson or set page */
  to: string
}

export type DrillQuestion = {
  question: Question
  missed: MissedGrammar
}

export type GrammarPack = {
  /** Conjugation practice */
  practice: PracticeInfo
  /** All tense pages in menu order: the top 4, the other 17 by mood, then the four constructions */
  tenses: readonly TenseInfo[]
  /** The moods in menu order, "construction" last */
  moods: readonly MoodInfo[]
  /** The small print about counting 21 tenses, for the Grammar home */
  countNote: string
  /** Every verb the screens can show: sections 4 and 5 of the spec, "Same pattern" verbs included */
  verbs: readonly VerbInfo[]
  /** The top 50 verb ids in frequency order, then the ten optional ones */
  top50: readonly string[]
  moreVerbs: readonly string[]
  /** The tense page's quick choices (parler, finir, attendre, être, avoir, aller, faire, recevoir) and default */
  quickVerbs: readonly string[]
  defaultVerb: string
  /** A conjugation table, ready to show. Unknown verb or tense: kind "persons" with no rows. */
  table(verbId: string, tenseSlug: string): ConjugationTable
  groups: readonly VerbGroupInfo[]
  guides: readonly GuideInfo[]
  /** The topics in order, for the menu before the lessons have loaded */
  topicOutline: readonly TopicOutline[]
  /** Loads the written topics (public/data/<code>/grammar.json) */
  loadTopics(): Promise<GrammarTopic[]>
  /** The "tense in context" sets in order */
  drillOutline: readonly DrillOutline[]
  /** Loads the written sets (public/data/<code>/drills.json) */
  loadDrills(): Promise<DrillSet[]>
  /** 'choice': pick the form; 'type': type it. Undefined when the item has no form. */
  drillQuestion(set: DrillSet, item: DrillItem, kind: 'choice' | 'type', rng: Rng): DrillQuestion | undefined
  /** Loads the written exercises (public/data/<code>/exercises.json) */
  loadExercises(): Promise<TopicExercises[]>
  /** How typed sentences are compared in the exercises */
  sentenceRules: SentenceRules
}

/**
 * Words that differ only in gender, which they take from a noun: determiners (French le / la /
 * l') and the pronouns that stand for a noun (celui / celle). A typed sentence that differs
 * from an accepted one only by such swaps counts as right (with a note): the learner picks up
 * genders by feel and never loses a point for one. Adjective and participle endings are not
 * swaps: their agreement is what lessons teach.
 */
export type GenderSwap = {
  /** In lower case. A form of several words has them as typed: "de la", "de l'", "la mienne". */
  forms: readonly string[]
  /** Words after which these forms are not determiners: French le, la, l' after je, il, ne... are object pronouns */
  notAfter?: readonly string[]
  /** A pronoun stands for its noun, so the note names it alone ("celle"); a determiner's note adds its noun ("la table") */
  pronoun?: boolean
}

export type SentenceRules = {
  genderSwaps: readonly GenderSwap[]
  /**
   * True when two words that differ only in accents are different grammar, not a slip: French
   * a / à, ou / où, parle / parlé, fut / fût. Such a sentence is compared, not counted right.
   * Both words are in lower case. Without it, every accent-only difference is a slip.
   */
  accentMatters?: (typed: string, model: string) => boolean
}

/*
  Extra practice for a lesson (written after the spec): translate from English, fix a mistake,
  rewrite a sentence. One JSON file per topic, data/<code>/exercises/<topic>.json, merged into
  public/data/<code>/exercises.json. The format and the writing rules are in
  scripts/fr/grammar-exercises.ts. An item's progress is saved under exerciseItemId
  (src/languages/codes.ts); src/lib/grammar/exercises.ts turns items into questions.
*/

/** Translate an English sentence. The learner types the whole sentence. */
export type TranslateItem = {
  /** "t01": unique in the lesson and never changed (progress is saved under it) */
  id: string
  en: string
  /** A short pointer shown under the English when it alone is ambiguous: "tu", "a woman speaking" */
  hint?: string
  /** The model answer */
  fr: string
  /** Other translations that are just as right */
  also?: string[]
  /** One line on the point practised, shown after the answer */
  note: RichText
}

/** A sentence with exactly one grammar mistake. The learner types it corrected. */
export type FixItem = {
  /** "f01" */
  id: string
  wrong: string
  right: string
  /** Other corrections that are just as right */
  also?: string[]
  /** One line: what was wrong and why */
  why: RichText
}

/** Rewrite a sentence as told: "Start with Il faut que…". */
export type RewriteItem = {
  /** "r01" */
  id: string
  /** The instruction, in English */
  task: string
  /** The sentence to rewrite */
  from: string
  /** The model answer */
  fr: string
  also?: string[]
  note: RichText
}

export type LessonExercises = {
  /** The lesson's slug, as in the topic */
  lesson: string
  translate: TranslateItem[]
  fix: FixItem[]
  /** Empty when the lesson has no natural rewrite */
  rewrite: RewriteItem[]
}

export type TopicExercises = {
  /** The topic's slug */
  topic: string
  /** In the topic's lesson order */
  lessons: LessonExercises[]
}

/** The scheduled kinds of exercise. */
export type ExerciseKind = 'translate' | 'fix' | 'rewrite'

/** What a round practises: a kind of exercise, or "listen" (dictation of translate sentences, never scheduled). */
export type ExerciseRoundKind = ExerciseKind | 'listen'
