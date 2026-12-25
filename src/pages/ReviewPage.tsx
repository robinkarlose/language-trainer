/*
  Reviews (spec section 7).
    /review                    Daily Review: every due word of the language, oldest due first,
                               capped by the review cap setting
    /review?section=general-3  only the due words of one section
    /review?tricky=1           the tricky words (forgotten most often), with a "drill these" button
  The Daily Review then asks the due conjugations, with their own cap. The grammar pack is
  loaded only when some are due.
  A review is a quiz with one question per item; phrase questions are mixed in so words are
  practised in context. Answers update the schedule: wrong = Again, right = Good. The tricky
  drill is practice: right answers on words that are not due yet change nothing.
*/
import { Suspense, use, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FlameIcon } from '../components/icons.tsx'
import Loading from '../components/Loading.tsx'
import PageHeader from '../components/PageHeader.tsx'
import QuizResults from '../components/quiz/QuizResults.tsx'
import QuizRunner from '../components/quiz/QuizRunner.tsx'
import SpeakButton from '../components/SpeakButton.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../components/ui.ts'
import WordName from '../components/WordName.tsx'
import { isConjugationId, type LanguagePack } from '../languages/index.ts'
import { loadGrammarPack } from '../lib/grammar/load.ts'
import { conjugationReview } from '../lib/grammar/practice.ts'
import { generateReviewQuiz } from '../lib/quiz/generate.ts'
import type { QuizSession } from '../lib/quiz/session.ts'
import { parseSectionKey, sectionKey, sectionPath, sectionTitle } from '../lib/sections.ts'
import { spokenText } from '../lib/words.ts'
import {
  gradeConjugationAnswer,
  gradeQuizAnswer,
  useDueCount,
  useDueItems,
  useLanguage,
  useProgress,
  useSettings,
  useStats,
  useTrickyItems,
  useWordList,
} from '../state/index.ts'

type Run = { ids: readonly string[]; conjugationIds: readonly string[]; practice: boolean; number: number }

/** "32 words and 12 conjugations", "1 word", "3 conjugations". */
function countLabel(words: number, conjugations: number): string {
  const label = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
  return [words > 0 && label(words, 'word'), conjugations > 0 && label(conjugations, 'conjugation')]
    .filter(Boolean)
    .join(' and ')
}

export default function ReviewPage() {
  const [params] = useSearchParams()
  const { wordCount, loadGrammar } = useLanguage()
  const list = useWordList()
  const tricky = params.get('tricky') === '1'
  const sectionRef = tricky ? undefined : parseSectionKey(params.get('section'), wordCount)
  const sectionIds = sectionRef ? list.idsOf(sectionRef) : undefined
  // Only words that are in the word list (all of them, once every batch is written).
  const dueIds = useDueItems(sectionIds).filter((id) => list.byId.has(id))
  const dueTotal = useDueCount(sectionIds)
  // Conjugations belong to no section, and a language without grammar has none.
  const withConjugations = !sectionRef && loadGrammar !== undefined
  const dueConjugations = useDueItems(undefined, 'conjugation')
  const conjugationTotal = useDueCount(undefined, 'conjugation')
  const conjugationIds = withConjugations ? dueConjugations : []
  const trickyIds = useTrickyItems(20).filter((id) => list.byId.has(id))
  const [run, setRun] = useState<Run | null>(null)

  const title = tricky ? 'Tricky words' : sectionRef ? `Review: ${sectionTitle(sectionRef)}` : 'Daily review'
  const back = sectionRef ? { to: sectionPath(sectionRef), label: sectionTitle(sectionRef) } : { to: '/', label: 'Home' }
  const start = (ids: readonly string[], practice: boolean, conjugations: readonly string[] = []) =>
    setRun((current) => ({ ids, conjugationIds: conjugations, practice, number: (current?.number ?? 0) + 1 }))

  if (run) {
    return (
      <>
        <PageHeader title={title} subtitle={run.practice ? 'Drill · practice' : countLabel(run.ids.length, run.conjugationIds.length)} back={back} compact />
        <Suspense fallback={<Loading label="Loading the grammar…" />}>
          <ReviewRun key={run.number} run={run} onBack={() => setRun(null)} />
        </Suspense>
      </>
    )
  }

  return (
    <>
      <PageHeader title={title} back={back} />
      {tricky ? (
        <TrickyWords ids={trickyIds} onDrill={() => start(trickyIds, true)} />
      ) : (
        <div className="space-y-8">
          <DueSummary
            dueNow={dueIds.length}
            dueTotal={dueTotal}
            conjugationsNow={conjugationIds.length}
            conjugationsTotal={withConjugations ? conjugationTotal : 0}
            inSection={sectionRef !== undefined}
            onStart={() => start(dueIds, false, conjugationIds)}
            learnLink={sectionRef ? `/study?section=${sectionKey(sectionRef)}` : '/general'}
            quizLink={sectionRef ? `/quiz?section=${sectionKey(sectionRef)}` : undefined}
          />
          {!sectionRef && trickyIds.length > 0 && <TrickyWords ids={trickyIds.slice(0, 5)} onDrill={() => start(trickyIds, true)} preview />}
        </div>
      )}
    </>
  )
}

type DueSummaryProps = {
  dueNow: number
  dueTotal: number
  conjugationsNow: number
  conjugationsTotal: number
  inSection: boolean
  onStart: () => void
  learnLink: string
  quizLink?: string
}

function DueSummary({ dueNow, dueTotal, conjugationsNow, conjugationsTotal, inSection, onStart, learnLink, quizLink }: DueSummaryProps) {
  const stats = useStats()
  const { reviewCap, conjugationReviewCap } = useSettings()
  const now = dueNow + conjugationsNow
  return (
    <div className={`${surface} p-6 sm:p-8`}>
      {now > 0 ? (
        <>
          <p className="font-display text-5xl text-fg tabular-nums">{now}</p>
          <p className="mt-1 text-fg-muted">
            {countLabel(dueNow, conjugationsNow)} {now === 1 ? 'is' : 'are'} due for review{inSection ? ' in this section' : ''}.
            {dueTotal > dueNow && ` ${countLabel(dueTotal - dueNow, 0)} more wait for tomorrow (the review cap is ${reviewCap}).`}
            {conjugationsTotal > conjugationsNow &&
              ` ${countLabel(0, conjugationsTotal - conjugationsNow)} more wait for tomorrow (the conjugation cap is ${conjugationReviewCap}).`}
          </p>
          <button type="button" onClick={onStart} className={`${buttonPrimary} mt-6`}>
            Start the review
          </button>
        </>
      ) : (
        <>
          <p className="font-display text-2xl text-fg">Nothing to review{inSection ? ' here' : ''} right now</p>
          <p className="mt-2 text-fg-muted">
            Words come back here when they are due. {stats.newWordsToday < stats.dailyNewGoal ? 'A good moment to learn some new ones.' : 'You have reached today’s goal for new words.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to={learnLink} className={buttonPrimary}>
              Learn new words
            </Link>
            {quizLink && (
              <Link to={quizLink} className={buttonSecondary}>
                Quiz me anyway
              </Link>
            )}
          </div>
        </>
      )}
      {stats.streak > 0 && (
        <p className="mt-6 inline-flex items-center gap-2 text-sm text-fg-muted">
          <FlameIcon className="h-4 w-4 text-accent" /> {stats.streak}-day streak
        </p>
      )}
    </div>
  )
}

function TrickyWords({ ids, onDrill, preview = false }: { ids: readonly string[]; onDrill: () => void; preview?: boolean }) {
  const list = useWordList()
  const progress = useProgress()
  if (ids.length === 0) {
    return <p className="text-fg-muted">No tricky words yet. Words you forget after learning them show up here.</p>
  }
  return (
    <section aria-labelledby="tricky-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="tricky-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
            {preview ? 'Tricky words' : `${ids.length} words you forgot most often`}
          </h2>
          {!preview && <p className="mt-1 text-sm text-fg-muted">A drill is practice: right answers don’t push a word’s next review further away.</p>}
        </div>
        <div className="flex gap-3">
          {preview && (
            <Link to="/review?tricky=1" className={buttonSecondary}>
              See all
            </Link>
          )}
          <button type="button" onClick={onDrill} className={preview ? buttonSecondary : buttonPrimary}>
            Drill these
          </button>
        </div>
      </div>
      <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
        {ids.flatMap((id) => {
          const word = list.byId.get(id)
          if (!word) return []
          const lapses = progress[id]?.lapses ?? 0
          return [
            <li key={id} className="flex items-center gap-2 pr-1 pl-4">
              <div className="min-w-0 flex-1 py-3">
                <WordName word={word} className="text-lg text-fg" />
                <p className="truncate text-sm text-fg-muted">{word.meanings[0]}</p>
              </div>
              <span className="shrink-0 text-sm text-fg-muted tabular-nums">forgotten {lapses}×</span>
              <SpeakButton text={spokenText(word)} />
            </li>,
          ]
        })}
      </ul>
    </section>
  )
}

function ReviewRun({ run, onBack }: { run: Run; onBack: () => void }) {
  const language = useLanguage()
  const list = useWordList()
  const grammar = useGrammarFor(language, run.conjugationIds.length > 0)
  const progress = useProgress()
  const [quiz] = useState(() => {
    const words = run.ids.flatMap((id) => list.byId.get(id) ?? [])
    const forms = grammar && conjugationReview(grammar.practice, run.conjugationIds, progress, Math.random)
    return {
      // Words first, then conjugations.
      questions: [...generateReviewQuiz(words, list.words, language), ...(forms?.questions ?? [])],
      conjugations: forms?.missed,
    }
  })
  const [session, setSession] = useState<QuizSession | null>(null)

  if (session) {
    return (
      <QuizResults session={session} wordsById={list.byId} conjugations={quiz.conjugations}>
        <button type="button" onClick={onBack} className={buttonPrimary}>
          Done
        </button>
        <Link to="/" className={buttonSecondary}>
          Home
        </Link>
      </QuizResults>
    )
  }
  return (
    <QuizRunner
      questions={quiz.questions}
      wordsById={list.byId}
      onFirstAnswer={(question, correct) => {
        if (isConjugationId(question.wordId)) gradeConjugationAnswer(question.wordId, correct)
        else gradeQuizAnswer(question.wordId, correct, run.practice)
      }}
      onFinish={setSession}
    />
  )
}

/** The grammar pack, or undefined when the run has no conjugations. Suspends while it loads. */
function useGrammarFor(language: LanguagePack, needed: boolean) {
  const { loadGrammar } = language
  return needed && loadGrammar ? use(loadGrammarPack({ ...language, loadGrammar })) : undefined
}
