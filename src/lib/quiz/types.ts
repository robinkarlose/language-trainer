/*
  The shapes the quiz engine uses (spec section 10).

  A question is plain data: { type, prompt, answer, check() } plus the options for
  multiple choice. The UI only looks at these fields, so a new kind of question
  (grammar later) just needs to produce a Question and, to be generated, a QuestionType.
*/
import type { Word } from '../types.ts'
import type { AnswerResult } from '../answers.ts'
import type { Rng } from './random.ts'

/** What to show the learner. The UI decides how it looks. */
export type QuestionPrompt = {
  /** The instruction, e.g. "Pick the meaning". */
  instruction: string
  /** Main text, e.g. the French word or the sentence with a blank. Missing for audio-only questions. */
  text?: string
  /** Smaller text under the main one, e.g. the English translation. */
  translation?: string
  /** A hint, e.g. "noun, masculine". */
  hint?: string
  /** French text for the speaker button (speechSynthesis). Missing when there is no audio. */
  speak?: string
  /** True when the audio is the question: hide the text and auto-play. */
  audioOnly?: boolean
}

export type Question = {
  /** Unique within one quiz, used to track first-try results. */
  id: string
  /** Question type name, e.g. "cloze". */
  type: string
  /** The word this question practises (its schedule is updated from the answer). */
  wordId: string
  prompt: QuestionPrompt
  /** "choice": tap one of `options`. "text": type the answer. */
  input: 'choice' | 'text'
  /** The options for "choice" questions (already shuffled), otherwise empty. */
  options: string[]
  /** The right answer as it should be shown to the learner. */
  answer: string
  /** Checks what the learner chose or typed. For choices, pass the option text. */
  check(response: string): AnswerResult
}

/** Everything a question type needs to build a question. */
export type MakeContext = {
  /** The whole word list, used for wrong options. */
  allWords: readonly Word[]
  rng: Rng
  /** Complete-the-phrase: "choice" gives 4 options (brand new words), "typed" makes the learner type it. */
  phraseMode: 'choice' | 'typed'
}

/** A kind of question. Add a new one to the list passed to the generators to get a new question type. */
export type QuestionType = {
  /** Name, e.g. "mc-fr-en". */
  type: string
  /** False when the word cannot support this type (e.g. no collocations). */
  canMake(word: Word, context: MakeContext): boolean
  make(word: Word, context: MakeContext): Question
}
