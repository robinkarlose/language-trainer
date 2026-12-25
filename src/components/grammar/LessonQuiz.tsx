/*
  A lesson's quick practice (GRAMMAR SPEC.md 7.1): one question at a time, multiple choice or
  a typed blank, an explanation after each, a score at the end. Each answer is scheduled, so
  the question comes back in the Daily Review.
*/
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { plainText, sameAnswer } from '../../lib/grammar/text.ts'
import type { LessonQuestion } from '../../lib/grammar/types.ts'
import { shuffle } from '../../lib/quiz/random.ts'
import { gradeGrammarAnswer, useLanguage } from '../../state/index.ts'
import AccentBar from '../AccentBar.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../ui.ts'
import RichText from './RichText.tsx'

type LessonQuizProps = {
  questions: readonly LessonQuestion[]
  /** The id a question is scheduled under */
  itemId: (question: LessonQuestion) => string
  /** The lesson to offer after the last question */
  next?: { to: string; title: string }
}

export default function LessonQuiz({ questions, itemId, next }: LessonQuizProps) {
  const [index, setIndex] = useState(0)
  const [score, setScore] = useState(0)
  const [round, setRound] = useState(0)
  const question = questions[index]

  if (!question) {
    return (
      <div className={`${surface} p-5 sm:p-8`} aria-live="polite">
        <p className="font-display text-2xl text-fg">
          You got {score} of {questions.length}
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button
            type="button"
            className={buttonSecondary}
            onClick={() => {
              setIndex(0)
              setScore(0)
              setRound(round + 1)
            }}
          >
            Try again
          </button>
          {next && (
            <Link to={next.to} className={buttonPrimary}>
              Go to the next lesson
            </Link>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`${surface} p-5 sm:p-8`} data-lesson-quiz>
      <p className="mb-3 text-sm text-fg-muted tabular-nums">
        Question {index + 1} of {questions.length}
      </p>
      <Question
        key={`${round}:${index}`}
        question={question}
        focus={index > 0 || round > 0}
        last={index === questions.length - 1}
        onAnswer={(correct) => {
          gradeGrammarAnswer(itemId(question), correct)
          if (correct) setScore((value) => value + 1)
        }}
        onContinue={() => setIndex(index + 1)}
      />
    </div>
  )
}

type QuestionProps = {
  question: LessonQuestion
  /** Take the focus, for every question after the first (so opening the page does not scroll here). */
  focus: boolean
  last: boolean
  onAnswer: (correct: boolean) => void
  onContinue: () => void
}

function Question({ question, focus, last, onAnswer, onContinue }: QuestionProps) {
  const language = useLanguage()
  const [typed, setTyped] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const [correct, setCorrect] = useState<boolean | null>(null)
  const [options] = useState(() => (question.type === 'choice' ? shuffle(question.options, Math.random) : []))
  const inputRef = useRef<HTMLInputElement>(null)
  const promptRef = useRef<HTMLParagraphElement>(null)
  const continueRef = useRef<HTMLButtonElement>(null)
  const answered = correct !== null

  useEffect(() => {
    if (focus) (inputRef.current ?? promptRef.current)?.focus()
  }, [focus])

  // After answering, Enter continues.
  useEffect(() => {
    if (answered) continueRef.current?.focus()
  }, [answered])

  function answer(response: string) {
    if (answered) return
    const accepted = question.type === 'blank' ? [question.answer, ...(question.accept ?? [])] : [question.answer]
    const right = sameAnswer(response, accepted)
    setCorrect(right)
    onAnswer(right)
  }

  return (
    <div>
      <p ref={promptRef} tabIndex={-1} lang={language.code} className="text-xl leading-relaxed text-fg">
        <RichText text={question.prompt} />
      </p>
      {question.en && (
        <p className="mt-1 text-fg-muted">
          <RichText text={question.en} />
        </p>
      )}

      {question.type === 'choice' ? (
        <ul className="mt-5 grid gap-2 sm:grid-cols-2">
          {options.map((option) => {
            const state = !answered ? 'idle' : option === question.answer ? 'right' : option === chosen ? 'wrong' : 'other'
            return (
              <li key={option}>
                <button
                  type="button"
                  disabled={answered}
                  lang={language.code}
                  onClick={(event) => {
                    // The second click of a double click on "Next question", which was here before, is no answer.
                    if (event.detail > 1) return
                    setChosen(option)
                    answer(option)
                  }}
                  className={`min-h-12 w-full cursor-pointer rounded-xl border px-4 py-3 text-left text-lg transition-colors disabled:cursor-default ${
                    state === 'idle'
                      ? 'border-line bg-panel hover:border-accent/60'
                      : state === 'right'
                        ? 'border-good bg-good/10 text-fg'
                        : state === 'wrong'
                          ? 'border-bad bg-bad/10 text-fg'
                          : 'border-line bg-panel text-fg-muted opacity-60'
                  }`}
                >
                  {plainText(option)}
                </button>
              </li>
            )
          })}
        </ul>
      ) : (
        <form
          className="mt-5"
          onSubmit={(event) => {
            event.preventDefault()
            if (typed.trim() !== '') answer(typed)
          }}
        >
          <div className="flex gap-2">
            <input
              ref={inputRef}
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              readOnly={answered}
              lang={language.code}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              aria-label="Your answer"
              placeholder="Type your answer"
              className={`min-h-12 min-w-0 flex-1 rounded-xl border bg-panel px-4 text-lg text-fg placeholder:text-fg-muted/70 focus:outline-none ${
                !answered ? 'border-line focus:border-accent/70' : correct ? 'border-good' : 'border-bad'
              }`}
            />
            {!answered && (
              <button type="submit" className={buttonPrimary}>
                Check
              </button>
            )}
          </div>
          {!answered && (
            <div className="mt-3">
              <AccentBar language={language} value={typed} onChange={setTyped} inputRef={inputRef} />
            </div>
          )}
        </form>
      )}

      {answered && (
        <div className="mt-5 border-t border-line pt-4" aria-live="polite">
          <p className={`text-lg font-medium ${correct ? 'text-good' : 'text-bad'}`}>
            {correct ? 'Correct' : `Not quite. The answer is ${plainText(question.answer)}`}
          </p>
          <p className="mt-2 text-fg-muted">
            <RichText text={question.explanation} />
          </p>
          <button ref={continueRef} type="button" onClick={onContinue} className={`${buttonPrimary} mt-4 w-full sm:w-auto`}>
            {last ? 'See your score' : 'Next question'}
          </button>
        </div>
      )}
    </div>
  )
}
