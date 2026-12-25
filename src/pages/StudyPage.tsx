/*
  One study round (spec section 5): 10 new words from a section.
    1. study list: all 10 words on one screen
    2. flashcards, graded Again / Hard / Good / Easy
    3. a quiz of 10 to 15 mixed questions (wrong ones come back at the end)
    4. results, with Next 10 or Back to section
  The URL says which section: /study?section=general-3 or /study?section=level-b1.
*/
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import Loading, { LoadFailed } from '../components/Loading.tsx'
import PageHeader from '../components/PageHeader.tsx'
import QuizResults from '../components/quiz/QuizResults.tsx'
import QuizRunner from '../components/quiz/QuizRunner.tsx'
import SpeakButton from '../components/SpeakButton.tsx'
import Flashcards from '../components/study/Flashcards.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../components/ui.ts'
import WordDetails from '../components/WordDetails.tsx'
import WordName from '../components/WordName.tsx'
import { focusPageHeading } from '../lib/keyboard.ts'
import { generateRoundQuiz } from '../lib/quiz/generate.ts'
import type { QuizSession } from '../lib/quiz/session.ts'
import { parseSectionKey, sectionKey, sectionPath, sectionTitle, type SectionRef } from '../lib/sections.ts'
import type { Word } from '../lib/types.ts'
import { POS_NAMES, spokenText, statusOf } from '../lib/words.ts'
import { gradeQuizAnswer, recordNewWordsLearned, useFullWords, useLanguage, useProgress, useWordList } from '../state/index.ts'

const ROUND_SIZE = 10
type Stage = 'list' | 'cards' | 'quiz' | 'results'
const STAGES: { stage: Stage; label: string }[] = [
  { stage: 'list', label: 'Study' },
  { stage: 'cards', label: 'Flashcards' },
  { stage: 'quiz', label: 'Quiz' },
  { stage: 'results', label: 'Results' },
]

export default function StudyPage() {
  const [params] = useSearchParams()
  const { wordCount } = useLanguage()
  const sectionRef = parseSectionKey(params.get('section'), wordCount)
  const [round, setRound] = useState(1)

  if (!sectionRef) {
    return (
      <>
        <PageHeader title="Study" subtitle="Pick a section to learn from first." back={{ to: '/', label: 'Home' }} />
        <div className="flex flex-wrap gap-3">
          <Link to="/general" className={buttonPrimary}>
            By frequency
          </Link>
          <Link to="/levels" className={buttonSecondary}>
            By level
          </Link>
        </div>
      </>
    )
  }
  // A new key per round, so "Next 10" starts a fresh round.
  return (
    <StudyRound
      key={`${sectionKey(sectionRef)}:${round}`}
      sectionRef={sectionRef}
      onNextRound={() => {
        setRound((value) => value + 1)
        focusPageHeading()
      }}
    />
  )
}

type RoundProps = { sectionRef: SectionRef; onNextRound: () => void }

function StudyRound({ sectionRef, onNextRound }: RoundProps) {
  const list = useWordList()
  const progress = useProgress()
  // The round's words are fixed when it starts.
  const [entries] = useState(() =>
    list.wordsOf(sectionRef).filter((word) => statusOf(progress[word.id]) === 'new').slice(0, ROUND_SIZE),
  )
  // Their examples and phrases, for the study list, the cards and the quiz (loaded at once if the section page did).
  const { words, failed, retry } = useFullWords(entries)
  const title = sectionTitle(sectionRef)
  const back = { to: sectionPath(sectionRef), label: title }

  if (entries.length === 0) {
    return (
      <>
        <PageHeader title="Study" subtitle={title} back={back} />
        <p className="text-fg-muted">You have started every word in this section. Keep them fresh with reviews and quizzes.</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to={`/review?section=${sectionKey(sectionRef)}`} className={buttonPrimary}>
            Review this section
          </Link>
          <Link to={`/quiz?section=${sectionKey(sectionRef)}`} className={buttonSecondary}>
            Quiz me
          </Link>
        </div>
      </>
    )
  }
  if (failed) {
    return (
      <>
        <PageHeader title="Study" subtitle={title} back={back} />
        <LoadFailed what="The words of this round" onRetry={retry} />
      </>
    )
  }
  if (!words) return <Loading />
  return <Round words={words} sectionRef={sectionRef} onNextRound={onNextRound} />
}

/** The round itself, once its words are loaded. */
function Round({ words, sectionRef, onNextRound }: RoundProps & { words: readonly Word[] }) {
  const language = useLanguage()
  const list = useWordList()
  const progress = useProgress()
  const [questions] = useState(() => generateRoundQuiz(words, list.words, language))
  const [stage, setStage] = useState<Stage>('list')
  const [session, setSession] = useState<QuizSession | null>(null)
  const title = sectionTitle(sectionRef)
  const back = { to: sectionPath(sectionRef), label: title }
  const moreToLearn = list.wordsOf(sectionRef).some((word) => statusOf(progress[word.id]) === 'new' && !words.some((studied) => studied.id === word.id))

  return (
    <>
      <PageHeader title="Study" subtitle={`${title} · ${words.length} new words`} back={back} compact={stage !== 'list'} />
      <ol className="mb-6 flex flex-wrap gap-x-5 gap-y-2 text-sm" aria-label="Steps">
        {STAGES.map((item, index) => {
          const current = STAGES.findIndex((entry) => entry.stage === stage)
          return (
            <li key={item.stage} aria-current={item.stage === stage ? 'step' : undefined} className={index === current ? 'text-accent' : index < current ? 'text-fg' : 'text-fg-muted'}>
              {index + 1}. {item.label}
            </li>
          )
        })}
      </ol>

      {stage === 'list' && <StudyList words={words} onStart={() => setStage('cards')} />}

      {stage === 'cards' && (
        <Flashcards
          words={words}
          onDone={() => {
            recordNewWordsLearned(words.length)
            setStage('quiz')
          }}
        />
      )}

      {stage === 'quiz' && (
        <QuizRunner
          questions={questions}
          wordsById={list.byId}
          onFirstAnswer={(question, correct) => gradeQuizAnswer(question.wordId, correct)}
          onFinish={(finished) => {
            setSession(finished)
            setStage('results')
          }}
        />
      )}

      {stage === 'results' && session && (
        <QuizResults session={session} wordsById={list.byId}>
          {moreToLearn && (
            <button type="button" onClick={onNextRound} className={buttonPrimary}>
              Next 10
            </button>
          )}
          <Link to={back.to} className={moreToLearn ? buttonSecondary : buttonPrimary}>
            Back to section
          </Link>
        </QuizResults>
      )}
    </>
  )
}

function StudyList({ words, onStart }: { words: readonly Word[]; onStart: () => void }) {
  return (
    <div className="mx-auto max-w-3xl">
      {/* The list holds dozens of Tab stops: keyboard users can start from here (shown when focused). */}
      <div className="sr-only focus-within:not-sr-only">
        <button type="button" onClick={onStart} className={`${buttonPrimary} mb-4`}>
          Start flashcards
        </button>
      </div>
      <p className="text-fg-muted">Read through the words at your own pace and listen to them. Then try them as flashcards.</p>
      <ol className="mt-6 space-y-4">
        {words.map((word, index) => (
          <li key={word.id} className={`${surface} p-5 sm:p-6`}>
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs text-fg-muted">
                  {index + 1} · {POS_NAMES[word.pos]} · {word.level}
                </p>
                <WordName word={word} className="mt-1 font-display text-3xl text-fg" />
              </div>
              <SpeakButton text={spokenText(word)} size="lg" />
            </div>
            <div className="mt-3">
              <WordDetails word={word} />
            </div>
          </li>
        ))}
      </ol>
      <div className="sticky bottom-0 mt-6 bg-gradient-to-t from-canvas via-canvas/95 to-transparent pt-6 pb-4">
        <button type="button" onClick={onStart} className={`${buttonPrimary} w-full sm:w-auto`}>
          Start flashcards
        </button>
      </div>
    </div>
  )
}
