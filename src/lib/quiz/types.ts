/*
  The shapes the quiz engine uses (spec section 10).

  A question is plain data: { type, prompt, answer, check() } plus the options for
  multiple choice. The UI only looks at these fields, so a new kind of question
  (grammar later) just needs to produce a Question and, to be generated, a QuestionType.
*/
import type { LanguagePack } from '../../languages/types.ts'
import type { Word, WordEntry } from '../types.ts'
import type { AnswerResult } from '../answers.ts'
import type { Rng } from './random.ts'

/** What to show the learner. The UI decides how it looks. */
export type QuestionPrompt = {
  /** The instruction, e.g. "Pick the meaning". */
  instruction: string
  /** What to do with the text, shown above it: "Start with « Bien que »." */
  task?: string
  /** Main text, e.g. the word being learned or the sentence with a blank. Missing for audio-only questions. */
  text?: string
  /** Smaller text under the main one, e.g. the English translation (may hold *italic* marks). */
  translation?: string
  /** A hint, e.g. "noun, masculine". */
  hint?: string
  /** Text to read aloud with the language's voice (speechSynthesis). Missing when there is no audio. */
  speak?: string
  /** True to set the text as a sentence even without a blank. */
  sentence?: boolean
  /** An English translation hidden until the learner asks for it. */
  reveal?: string
  /** True when the audio is the question: hide the text and auto-play. */
  audioOnly?: boolean
}

export type Question = {
  /** Unique within one quiz, used to track first-try results. */
  id: string
  /** Question type name, e.g. "cloze". */
  type: string
  /**
   * The item this question practises (its schedule is updated from the answer): a word id,
   * a conjugation id such as "fr:conj:recevoir:passe-compose", or a grammar item id.
   */
  wordId: string
  prompt: QuestionPrompt
  /**
   * "choice": tap one of `options`. "text": type the answer. "sentence": type a whole sentence
   * (a box that grows). "tiles": put `options` in order; the response is the tiles joined with spaces.
   */
  input: 'choice' | 'text' | 'sentence' | 'tiles'
  /** The options for "choice" questions and the tiles for "tiles" ones (already shuffled), otherwise empty. */
  options: string[]
  /** What the answer box starts with: the wrong sentence of a "fix the mistake" question */
  initial?: string
  /** The right answer as it should be shown to the learner. */
  answer: string
  /** What to show after the answer. Without it, the prompt's sentence is shown filled in. */
  feedback?: {
    /** The full sentence, the answer in **bold** */
    sentence?: string
    translation?: string
    /** Why this is the answer (may hold *italic* marks) */
    note?: string
  }
  /** Checks what the learner chose or typed. For choices, pass the option text. */
  check(response: string): AnswerResult
}

/** Everything a question type needs to build a question. */
export type MakeContext = {
  /** The language being learned: its name, articles and spelling rules. */
  language: LanguagePack
  /** The whole word list, used for wrong options (only their entries: no examples needed). */
  allWords: readonly WordEntry[]
  rng: Rng
  /** Complete-the-phrase: "choice" gives 4 options (brand new words), "typed" makes the learner type it. */
  phraseMode: 'choice' | 'typed'
}

/** A kind of question. Add a new one to the list passed to the generators to get a new question type. */
export type QuestionType = {
  /** Name, e.g. "mc-meaning". */
  type: string
  /** False when the word cannot support this type (e.g. no collocations). */
  canMake(word: Word, context: MakeContext): boolean
  make(word: Word, context: MakeContext): Question
}
