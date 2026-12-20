/*
  "Quiz me on this section": up to 15 words already being learned in a section (or anywhere,
  without ?section=), words that are due first. One question per word, phrases mixed in.
  It is practice: a wrong answer counts as Again, but a right answer on a word that is not due
  yet does not push its next review further away (see gradeQuizAnswer in the store).
*/
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import QuizResults from '../components/quiz/QuizResults.tsx'
import QuizRunner from '../components/quiz/QuizRunner.tsx'
import { buttonPrimary, buttonSecondary } from '../components/ui.ts'
import { generateReviewQuiz } from '../lib/quiz/generate.ts'
import { shuffle } from '../lib/quiz/random.ts'
import type { QuizSession } from '../lib/quiz/session.ts'
import { parseSectionKey, sectionKey, sectionPath, sectionTitle, type SectionRef } from '../lib/sections.ts'
import { isDue } from '../lib/srs.ts'
import { gradeQuizAnswer, store, useLanguage, useProgress, useWordList } from '../state/index.ts'

const QUIZ_SIZE = 15

export default function QuizPage() {
  const [params] = useSearchParams()
  const { wordCount } = useLanguage()
  const sectionRef = parseSectionKey(params.get('section'), wordCount)
  const [round, setRound] = useState(1)
  return (
    <PracticeQuiz
      key={`${sectionRef ? sectionKey(sectionRef) : 'all'}:${round}`}
      sectionRef={sectionRef}
      onAgain={() => setRound((value) => value + 1)}
    />
  )
}

function PracticeQuiz({ sectionRef, onAgain }: { sectionRef?: SectionRef; onAgain: () => void }) {
  const language = useLanguage()
  const list = useWordList()
  const progress = useProgress()
  const [words] = useState(() => {
    const today = store.getToday()
    const pool = (sectionRef ? list.wordsOf(sectionRef) : list.words).filter((word) => {
      const status = progress[word.id]?.status
      return status === 'learning' || status === 'review' || status === 'mastered'
    })
    const due = pool.filter((word) => isDue(progress[word.id], today))
    const notDue = shuffle(pool.filter((word) => !isDue(progress[word.id], today)), Math.random)
    return shuffle([...due, ...notDue].slice(0, QUIZ_SIZE), Math.random)
  })
  const [questions] = useState(() => generateReviewQuiz(words, list.words, language))
  const [session, setSession] = useState<QuizSession | null>(null)
  const title = sectionRef ? sectionTitle(sectionRef) : 'All your words'
  const back = sectionRef ? { to: sectionPath(sectionRef), label: title } : { to: '/', label: 'Home' }

  return (
    <>
      <PageHeader title="Quiz" subtitle={`${title} · practice`} back={back} compact />
      {words.length === 0 ? (
        <>
          <p className="text-fg-muted">There is nothing to quiz you on yet: learn some words here first.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            {sectionRef ? (
              <Link to={`/study?section=${sectionKey(sectionRef)}`} className={buttonPrimary}>
                Learn 10 words
              </Link>
            ) : (
              <Link to="/general" className={buttonPrimary}>
                Choose words to learn
              </Link>
            )}
          </div>
        </>
      ) : session ? (
        <QuizResults session={session} wordsById={list.byId}>
          <button type="button" onClick={onAgain} className={buttonPrimary}>
            Another quiz
          </button>
          <Link to={back.to} className={buttonSecondary}>
            {sectionRef ? 'Back to section' : 'Home'}
          </Link>
        </QuizResults>
      ) : (
        <QuizRunner
          questions={questions}
          wordsById={list.byId}
          onFirstAnswer={(question, correct) => gradeQuizAnswer(question.wordId, correct, true)}
          onFinish={setSession}
        />
      )}
    </>
  )
}
