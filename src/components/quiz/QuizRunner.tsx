/*
  Runs a quiz (spec sections 5 and 6): one question at a time, with feedback after each answer.
  Wrong answers come back at the end until they are right (see lib/quiz/session.ts).
  Only the first try of each question counts: onFirstAnswer is called once per question,
  so the caller can update the schedule straight away (nothing is lost if the learner leaves).

  Keys: 1 to 4 pick an option, Enter submits and continues.
*/
import { useEffect, useRef, useState, type RefObject } from 'react'
import { isCorrect, type AnswerResult } from '../../lib/answers.ts'
import { BLANK } from '../../lib/quiz/blank.ts'
import { answerCurrent, createSession, currentQuestion, isRetry, type QuizSession } from '../../lib/quiz/session.ts'
import type { Question } from '../../lib/quiz/types.ts'
import { speak } from '../../lib/speech.ts'
import type { Word } from '../../lib/types.ts'
import { spokenText } from '../../lib/words.ts'
import { plainText } from '../../lib/grammar/text.ts'
import { useLanguage, useSettings } from '../../state/index.ts'
import AccentBar from '../AccentBar.tsx'
import RichText from '../grammar/RichText.tsx'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../ui.ts'
import WordName from '../WordName.tsx'

type QuizRunnerProps = {
  questions: readonly Question[]
  /** The words the questions are about, to show them after an answer. */
  wordsById: ReadonlyMap<string, Word>
  /** Called once per question, when its first answer is final. */
  onFirstAnswer: (question: Question, correct: boolean) => void
  /** Called when every question has been answered correctly once. */
  onFinish: (session: QuizSession) => void
}

/** Question types whose main text is English (the rest show the language being learned). */
const ENGLISH_PROMPTS = new Set(['mc-word', 'type-word'])
/** Question types where the learner gives the word itself: say it after the answer. */
const SAY_AFTER = new Set(['mc-word', 'type-word'])

export default function QuizRunner({ questions, wordsById, onFirstAnswer, onFinish }: QuizRunnerProps) {
  const [session, setSession] = useState(() => createSession(questions))
  const [step, setStep] = useState(0)
  const question = currentQuestion(session)
  if (!question) return null

  const retry = isRetry(session)
  const firstPassDone = session.firstTries.length
  const progressLabel = retry
    ? `Once more: ${session.queue.length} to go`
    : `Question ${Math.min(firstPassDone + 1, session.total)} of ${session.total}`
  const solved = session.total - session.queue.length

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex items-center justify-between gap-3 text-sm text-fg-muted">
        <span>{progressLabel}</span>
        <span className="tabular-nums">
          {solved} / {session.total} right
        </span>
      </div>
      <div className="mb-6 h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className="h-full bg-accent transition-[width]" style={{ width: `${(solved / session.total) * 100}%` }} />
      </div>
      <QuestionCard
        key={step}
        question={question}
        word={wordsById.get(question.wordId)}
        retry={retry}
        onVerdict={(correct) => {
          if (!retry) onFirstAnswer(question, correct)
        }}
        onContinue={(correct) => {
          const next = answerCurrent(session, correct)
          if (next.queue.length === 0) onFinish(next)
          else {
            setSession(next)
            setStep((value) => value + 1)
          }
        }}
      />
    </div>
  )
}

type QuestionCardProps = {
  question: Question
  word: Word | undefined
  retry: boolean
  /** The answer is final (right or wrong). */
  onVerdict: (correct: boolean) => void
  onContinue: (correct: boolean) => void
}

function QuestionCard({ question, word, retry, onVerdict, onContinue }: QuestionCardProps) {
  const language = useLanguage()
  const { audioAutoplay } = useSettings()
  const [typed, setTyped] = useState('')
  const [chosen, setChosen] = useState<string | null>(null)
  const [result, setResult] = useState<AnswerResult | null>(null)
  const [verdict, setVerdict] = useState<boolean | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const continueRef = useRef<HTMLButtonElement>(null)
  const { prompt } = question

  // For scripts/dev/check-pages.mjs: development builds show the answer to the test driver.
  useEffect(() => {
    if (import.meta.env.DEV) (window as Window & { __quizAnswer?: string }).__quizAnswer = question.answer
  }, [question])

  // Audio questions play at once; the word itself plays if audio is on.
  useEffect(() => {
    if (prompt.speak && (prompt.audioOnly || (audioAutoplay && question.type === 'mc-meaning'))) {
      speak(prompt.speak, language.speechLang)
    }
  }, [prompt, question.type, audioAutoplay, language])

  function settle(correct: boolean) {
    setVerdict(correct)
    onVerdict(correct)
    if (audioAutoplay && word && SAY_AFTER.has(question.type)) speak(spokenText(word), language.speechLang)
    requestAnimationFrame(() => continueRef.current?.focus())
  }

  function answer(response: string) {
    if (result) return
    const checked = question.check(response)
    setResult(checked)
    if (checked.kind !== 'almost') settle(isCorrect(checked))
  }

  // 1-4 pick an option
  useEffect(() => {
    if (question.input !== 'choice' || result) return
    function onKey(event: KeyboardEvent) {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const index = Number(event.key) - 1
      if (Number.isInteger(index) && index >= 0 && index < question.options.length) {
        event.preventDefault()
        setChosen(question.options[index])
        answer(question.options[index])
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const promptIsEnglish = ENGLISH_PROMPTS.has(question.type)
  const promptText = prompt.text ?? ''
  const isSentence = prompt.sentence || promptText.includes(BLANK)

  return (
    <div className={`${surface} p-5 sm:p-8`}>
      <p className="text-xs font-semibold tracking-widest text-accent uppercase">
        {prompt.instruction}
        {retry && <span className="ml-2 text-fg-muted normal-case">· one you missed</span>}
      </p>

      <div className="mt-4 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {prompt.audioOnly ? (
            <p className="text-fg-muted">Listen, then pick an answer.</p>
          ) : (
            <p
              lang={promptIsEnglish ? 'en' : language.code}
              className={isSentence ? 'text-xl leading-relaxed text-fg sm:text-2xl' : 'font-display text-3xl text-fg sm:text-4xl'}
            >
              {promptText}
            </p>
          )}
          {prompt.translation && (
            <p className="mt-2 text-fg-muted">
              <RichText text={prompt.translation} />
            </p>
          )}
          {prompt.hint && <p className="mt-2 text-sm text-fg-muted">{prompt.hint}</p>}
          {prompt.reveal && !result && (
            <details className="mt-1 text-fg-muted">
              <summary className="flex min-h-11 cursor-pointer items-center text-sm">Show the English</summary>
              <p>{prompt.reveal}</p>
            </details>
          )}
        </div>
        {prompt.speak && <SpeakButton text={prompt.speak} size="lg" className="-mt-2" />}
      </div>

      <div className="mt-6">
        {question.input === 'choice' ? (
          <ul className="grid gap-2 sm:grid-cols-2">
            {question.options.map((option, index) => {
              const isAnswer = option === question.answer
              const state = !result ? 'idle' : isAnswer ? 'right' : option === chosen ? 'wrong' : 'other'
              return (
                <li key={option}>
                  <button
                    type="button"
                    disabled={result !== null}
                    onClick={(event) => {
                      // The second click of a double click on the button that was here before (Continue) is no answer.
                      if (event.detail > 1) return
                      setChosen(option)
                      answer(option)
                    }}
                    lang={question.type === 'mc-meaning' || (question.type === 'listening' && question.answer === word?.meanings[0]) ? 'en' : language.code}
                    className={`flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 text-left text-lg transition-colors disabled:cursor-default ${
                      state === 'idle'
                        ? 'border-line bg-panel hover:border-accent/60'
                        : state === 'right'
                          ? 'border-good bg-good/10 text-fg'
                          : state === 'wrong'
                            ? 'border-bad bg-bad/10 text-fg'
                            : 'border-line bg-panel text-fg-muted opacity-60'
                    }`}
                  >
                    <span className="hidden w-5 shrink-0 text-sm text-fg-muted tabular-nums sm:inline">{index + 1}</span>
                    <span className="min-w-0">{option}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              if (typed.trim() !== '') answer(typed)
            }}
          >
            <div className="flex gap-2">
              <input
                ref={inputRef}
                autoFocus
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                readOnly={result !== null}
                lang={language.code}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                aria-label="Your answer"
                placeholder="Type your answer"
                className={`min-h-12 min-w-0 flex-1 rounded-xl border bg-panel px-4 text-lg text-fg placeholder:text-fg-muted/70 focus:outline-none ${
                  !result ? 'border-line focus:border-accent/70' : verdict === false ? 'border-bad' : verdict ? 'border-good' : 'border-warn'
                }`}
              />
              {!result && (
                <button type="submit" className={buttonPrimary}>
                  Check
                </button>
              )}
            </div>
            {!result && (
              <AccentBar language={language} value={typed} onChange={setTyped} inputRef={inputRef} />
            )}
          </form>
        )}
      </div>

      {result && (
        <Feedback
          result={result}
          question={question}
          word={word}
          verdict={verdict}
          onDecide={settle}
          onContinue={() => verdict !== null && onContinue(verdict)}
          continueRef={continueRef}
        />
      )}
    </div>
  )
}

type FeedbackProps = {
  result: AnswerResult
  question: Question
  word: Word | undefined
  verdict: boolean | null
  onDecide: (correct: boolean) => void
  onContinue: () => void
  continueRef: RefObject<HTMLButtonElement | null>
}

/** On phones the answer buttons stay at the bottom of the screen, under the thumb. */
const stickyBar =
  'sticky bottom-0 z-10 -mx-5 mt-5 border-t border-line/60 bg-panel/95 px-5 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none'

function Feedback({ result, question, word, verdict, onDecide, onContinue, continueRef }: FeedbackProps) {
  const language = useLanguage()
  const { feedback } = question
  const filled = !feedback && question.prompt.text?.includes(BLANK) ? question.prompt.text.replace(BLANK, question.answer) : null

  let headline: { text: string; tone: string }
  switch (result.kind) {
    case 'correct':
      headline = { text: 'Correct', tone: 'text-good' }
      break
    case 'accent':
      headline = { text: `Correct, but mind the accents: ${result.expected}`, tone: 'text-warn' }
      break
    case 'almost':
      headline = { text: `Almost! The answer is ${result.expected}`, tone: 'text-warn' }
      break
    case 'gender':
      headline = { text: `Right word, wrong article: ${result.expected}`, tone: 'text-bad' }
      break
    case 'wrong':
      headline = { text: `Not quite. The answer is ${result.expected}`, tone: 'text-bad' }
      break
  }

  return (
    <div className="mt-6 border-t border-line pt-5" aria-live="polite">
      <p className={`text-lg font-medium ${headline.tone}`}>{headline.text}</p>

      {filled && (
        <p lang={language.code} className="mt-2 text-fg">
          {filled}
        </p>
      )}
      {feedback?.sentence && (
        <div className="mt-2 flex items-start gap-2">
          <p lang={language.code} className="min-w-0 flex-1 text-lg text-fg">
            <RichText text={feedback.sentence} />
          </p>
          <SpeakButton text={plainText(feedback.sentence)} />
        </div>
      )}
      {feedback?.translation && <p className="mt-1 text-fg-muted">{feedback.translation}</p>}
      {feedback?.note && (
        <p className="mt-2 text-fg-muted">
          <RichText text={feedback.note} />
        </p>
      )}
      {word && (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-fg-muted">
          <WordName word={word} className="text-fg" />
          <span>— {word.meanings[0]}</span>
        </p>
      )}

      {result.kind === 'almost' && verdict === null ? (
        <div className={`${stickyBar} flex flex-wrap gap-3`}>
          <p className="basis-full text-sm text-fg-muted">Was it just a typo?</p>
          <button type="button" onClick={() => onDecide(true)} className={buttonPrimary}>
            I was right
          </button>
          <button type="button" onClick={() => onDecide(false)} className={buttonSecondary}>
            Count it wrong
          </button>
        </div>
      ) : (
        <div className={stickyBar}>
          <button ref={continueRef} type="button" onClick={onContinue} className={`${buttonPrimary} w-full sm:w-auto`}>
            Continue
          </button>
        </div>
      )}
    </div>
  )
}
