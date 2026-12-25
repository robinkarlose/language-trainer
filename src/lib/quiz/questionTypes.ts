/*
  The six question types from spec section 6.
  Each one is a QuestionType: it says whether a word can support it (canMake)
  and builds the Question (make). Grammar can add more later.
  Language-specific parts (the language's name, articles, spelling rules) come from context.language.
*/
import type { Word, WordEntry } from '../types.ts'
import { checkAnswer, checkAnswerForms, normalise, type AnswerResult } from '../answers.ts'
import { answerForms, bareLemma, GENDER_NAMES, spokenText } from '../words.ts'
import { blankOut } from './blank.ts'
import { pickDistractors } from './distractors.ts'
import { pickOne, shuffle } from './random.ts'
import type { MakeContext, Question, QuestionPrompt, QuestionType } from './types.ts'

const OPTION_COUNT = 4

// ---------- small helpers ----------

/** The first English meaning. */
const meaningOf = (word: WordEntry) => word.meanings[0]

/** What to show for a word as an option or answer, e.g. "la maison". */
const shownWord = (word: WordEntry) => word.display

/** "noun, masculine" for the gender hint of nouns. */
function genderHint(word: WordEntry): string | undefined {
  if (word.pos !== 'noun' || !word.gender) return undefined
  return `noun, ${GENDER_NAMES[word.gender]}`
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
  distractorLabel: (candidate: WordEntry) => string,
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

/** Multiple choice: the word (with audio) -> pick the English meaning. */
export const pickTheMeaning: QuestionType = {
  type: 'mc-meaning',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const prompt: QuestionPrompt = {
      instruction: 'Pick the meaning',
      text: shownWord(word),
      speak: spokenText(word),
    }
    // Never offer another meaning of this same word as a wrong option.
    return makeChoiceQuestion('mc-meaning', word, context, prompt, meaningOf(word), meaningOf, word.meanings)
  },
}

/** Multiple choice: English meaning -> pick the word. */
export const pickTheWord: QuestionType = {
  type: 'mc-word',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const prompt: QuestionPrompt = {
      instruction: `Pick the ${context.language.name} word`,
      text: meaningOf(word),
      hint: genderHint(word),
    }
    return makeChoiceQuestion('mc-word', word, context, prompt, shownWord(word), shownWord)
  },
}

/** Type the word: English meaning (plus a gender hint for nouns) -> type the word. */
export const typeTheWord: QuestionType = {
  type: 'type-word',
  canMake: (word, context) => word.meanings.length > 0 && answerForms(word, context.language).length > 0,
  make(word, context) {
    const { language } = context
    const forms = answerForms(word, language)
    const gender = word.pos === 'noun' ? word.gender : undefined
    const prompt: QuestionPrompt = {
      instruction: `Type the ${language.name} word`,
      text: word.meanings.join(', '),
      hint: genderHint(word),
    }
    // Accept the dictionary form and the form the app shows ("vacance" or "vacances", "souvenir" or "se souvenir").
    const answer = shownWord(word)
    return makeTypedQuestion('type-word', word, prompt, answer, (typed) => checkAnswerForms(typed, forms, answer, language, { gender }))
  },
}

/** Fill in the blank: the example sentence with the word blanked out, plus its English. */
export const fillInTheBlank: QuestionType = {
  type: 'cloze',
  canMake: (word) => blankOut(word.example, word.exampleClozeForm) !== null,
  make(word, context) {
    const prompt: QuestionPrompt = {
      instruction: 'Type the missing word',
      text: blankOut(word.example, word.exampleClozeForm) ?? word.example,
      translation: word.exampleEn,
    }
    const answer = word.exampleClozeForm
    return makeTypedQuestion('cloze', word, prompt, answer, (typed) => checkAnswer(typed, answer, context.language))
  },
}

/** The collocations of a word that can be blanked out. */
function usableCollocations(word: Word) {
  return word.collocations.filter((collocation) => blankOut(collocation.phrase, collocation.blank) !== null)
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
      text: blankOut(collocation.phrase, collocation.blank) ?? collocation.phrase,
      translation: collocation.en,
    }
    // Options are other words' dictionary forms, so offer them only when the answer is one too
    // (otherwise a conjugated answer like "souviens" would stand out): type the rest.
    const answerIsLemma = normalise(answer) === normalise(bareLemma(word, context.language))
    if (context.phraseMode === 'choice' && answerIsLemma) {
      return makeChoiceQuestion('phrase', word, context, prompt, answer, (candidate) => bareLemma(candidate, context.language))
    }
    return makeTypedQuestion('phrase', word, prompt, answer, (typed) => checkAnswer(typed, answer, context.language))
  },
}

/** Listening: audio only. Pick the word or the meaning from 4 options. */
export const listening: QuestionType = {
  type: 'listening',
  canMake: (word) => word.meanings.length > 0,
  make(word, context) {
    const pickWord = context.rng() < 0.5
    const prompt: QuestionPrompt = {
      instruction: pickWord ? `Listen and pick the ${context.language.name} word` : 'Listen and pick the meaning',
      speak: spokenText(word),
      audioOnly: true,
    }
    if (pickWord) {
      // Options are the display forms, e.g. "la maison".
      return makeChoiceQuestion('listening', word, context, prompt, shownWord(word), shownWord)
    }
    return makeChoiceQuestion('listening', word, context, prompt, meaningOf(word), meaningOf, word.meanings)
  },
}

/** All six types, in the order of spec section 6. */
export const defaultQuestionTypes: readonly QuestionType[] = [
  pickTheMeaning,
  pickTheWord,
  typeTheWord,
  fillInTheBlank,
  completeThePhrase,
  listening,
]
