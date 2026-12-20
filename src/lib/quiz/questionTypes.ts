/*
  The six question types from spec section 6.
  Each one is a QuestionType: it says whether a word can support it (canMake)
  and builds the Question (make). Grammar can add more later.
*/
import type { Word } from '../types.ts'
import { checkAnswer, type AnswerResult } from '../answers.ts'
import { blankOut } from './blank.ts'
import { pickDistractors } from './distractors.ts'
import { pickOne, shuffle } from './random.ts'
import type { MakeContext, Question, QuestionPrompt, QuestionType } from './types.ts'

const OPTION_COUNT = 4

// ---------- small helpers ----------

/** The noun without a leading article, in case the data has "la maison" as a lemma. */
function bareLemma(word: Word): string {
  return word.pos === 'noun' ? word.lemma.replace(/^(l'|l’|le |la |les |un |une )/i, '') : word.lemma
}

/** The first English meaning. */
const meaningOf = (word: Word) => word.meanings[0]

/** What to show for a French word as an option or answer, e.g. "la maison". */
const frenchOf = (word: Word) => word.display

/** "noun, masculine" for the gender hint of nouns. */
function genderHint(word: Word): string | undefined {
  if (word.pos !== 'noun' || !word.gender) return undefined
  const names = { m: 'masculine', f: 'feminine', 'm/f': 'masculine or feminine' }
  return `noun, ${names[word.gender]}`
}

/** Result for a multiple choice question: the chosen option text must equal the answer. */
function checkChoice(response: string, answer: string): AnswerResult {
  return { kind: response === answer ? 'correct' : 'wrong', expected: answer }
}

/** Builds a multiple choice question: the answer plus 3 distractors, shuffled. */
function makeChoiceQuestion(
  type: string,
  word: Word,
  context: MakeContext,
  prompt: QuestionPrompt,
  answer: string,
  distractorLabel: (candidate: Word) => string,
  forbidden: readonly string[] = [],
): Question {
  const distractors = pickDistractors(
    word,
    context.allWords,
    OPTION_COUNT - 1,
    context.rng,
    distractorLabel,
    [answer, ...forbidden],
  )
  const options = shuffle([answer, ...distractors.map(distractorLabel)], context.rng)
  return {
    id: `${type}:${word.id}`,
    type,
    wordId: word.id,
    prompt,
    input: 'choice',
    options,
    answer,
    check: (response) => checkChoice(response, answer),
  }
}

/** Builds a typed question. `checker` decides how the typed text is judged. */
function makeTypedQuestion(
  type: string,
  word: Word,
  prompt: QuestionPrompt,
  answer: string,
  checker: (typed: string) => AnswerResult,
): Question {
  return { id: `${type}:${word.id}`, type, wordId: word.id, prompt, input: 'text', options: [], answer, check: checker }
}

// ---------- the six types ----------

/** Multiple choice: French word (with audio) -> pick the English meaning. */
export const multipleChoiceFrEn: QuestionType = {
  type: 'mc-fr-en',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const prompt: QuestionPrompt = {
      instruction: 'Pick the meaning',
      text: frenchOf(word),
      speak: bareLemma(word),
    }
    // Never offer another meaning of this same word as a wrong option.
    return makeChoiceQuestion('mc-fr-en', word, context, prompt, meaningOf(word), meaningOf, word.meanings)
  },
}

/** Multiple choice: English meaning -> pick the French word. */
export const multipleChoiceEnFr: QuestionType = {
  type: 'mc-en-fr',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const prompt: QuestionPrompt = { instruction: 'Pick the French word', text: meaningOf(word), hint: genderHint(word) }
    return makeChoiceQuestion('mc-en-fr', word, context, prompt, frenchOf(word), frenchOf)
  },
}

/** Type the word: English meaning (plus a gender hint for nouns) -> type the French word. */
export const typeTheWord: QuestionType = {
  type: 'type-word',
  canMake: (word) => word.meanings.length > 0 && bareLemma(word) !== '',
  make(word) {
    const lemma = bareLemma(word)
    const gender = word.pos === 'noun' ? word.gender : undefined
    const prompt: QuestionPrompt = {
      instruction: 'Type the French word',
      text: word.meanings.join(', '),
      hint: genderHint(word),
    }
    const answer = gender ? frenchOf(word) : lemma
    return makeTypedQuestion('type-word', word, prompt, answer, (typed) => checkAnswer(typed, lemma, { gender }))
  },
}

/** Fill in the blank: the example sentence with the word blanked out, plus its English. */
export const fillInTheBlank: QuestionType = {
  type: 'cloze',
  canMake: (word) => blankOut(word.example, word.exampleClozeForm) !== null,
  make(word) {
    const prompt: QuestionPrompt = {
      instruction: 'Type the missing word',
      text: blankOut(word.example, word.exampleClozeForm) ?? word.example,
      translation: word.exampleEn,
    }
    const answer = word.exampleClozeForm
    return makeTypedQuestion('cloze', word, prompt, answer, (typed) => checkAnswer(typed, answer))
  },
}

/** The collocations of a word that can be blanked out. */
function usableCollocations(word: Word) {
  return word.collocations.filter((collocation) => blankOut(collocation.fr, collocation.blank) !== null)
}

/** Complete the phrase: a common phrase with the word blanked out, plus its English. */
export const completeThePhrase: QuestionType = {
  type: 'phrase',
  canMake: (word) => usableCollocations(word).length > 0,
  make(word, context) {
    const collocation = pickOne(usableCollocations(word), context.rng)
    const answer = collocation.blank
    const prompt: QuestionPrompt = {
      instruction: 'Complete the phrase',
      text: blankOut(collocation.fr, collocation.blank) ?? collocation.fr,
      translation: collocation.en,
    }
    if (context.phraseMode === 'choice') {
      return makeChoiceQuestion('phrase', word, context, prompt, answer, bareLemma)
    }
    return makeTypedQuestion('phrase', word, prompt, answer, (typed) => checkAnswer(typed, answer))
  },
}

/** Listening: audio only. Pick the French word or the meaning from 4 options. */
export const listening: QuestionType = {
  type: 'listening',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const pickFrench = context.rng() < 0.5
    const prompt: QuestionPrompt = {
      instruction: pickFrench ? 'Listen and pick the French word' : 'Listen and pick the meaning',
      speak: bareLemma(word),
      audioOnly: true,
    }
    if (pickFrench) {
      // Options are the display forms, e.g. "la maison".
      return makeChoiceQuestion('listening', word, context, prompt, frenchOf(word), frenchOf)
    }
    return makeChoiceQuestion('listening', word, context, prompt, meaningOf(word), meaningOf, word.meanings)
  },
}

/** All six types, in the order of spec section 6. */
export const defaultQuestionTypes: readonly QuestionType[] = [
  multipleChoiceFrEn,
  multipleChoiceEnFr,
  typeTheWord,
  fillInTheBlank,
  completeThePhrase,
  listening,
]

