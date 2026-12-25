/*
  One "tense in context" set: sessions of 10 sentences, due ones first, then new ones.
  A new sentence is a choice between forms; a started one is typed.
*/
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import Loading from '../../components/Loading.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import QuizResults from '../../components/quiz/QuizResults.tsx'
import QuizRunner from '../../components/quiz/QuizRunner.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../../components/ui.ts'
import { drillItemId } from '../../languages/codes.ts'
import { drillCounts, drillSession } from '../../lib/grammar/drills.ts'
import type { DrillSet, MissedGrammar } from '../../lib/grammar/types.ts'
import { focusPageHeading } from '../../lib/keyboard.ts'
import { useDrills, useGrammar } from '../../lib/grammar/useGrammar.ts'
import type { QuizSession } from '../../lib/quiz/session.ts'
import type { Question } from '../../lib/quiz/types.ts'
import { gradeGrammarAnswer, store, useLanguage, useProgress } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

const NO_WORDS = new Map<string, never>()
const BACK = { to: '/grammar/drills', label: 'Tense in context' }

type Run = { questions: Question[]; missed: Map<string, MissedGrammar>; number: number }

export default function DrillPage() {
  const { set: slug } = useParams()
  const pack = useGrammar()
  const { sets, failed } = useDrills(pack)
  const outline = pack.drillOutline.find((entry) => entry.slug === slug)
  if (!outline) return <NotFoundPage />
  const set = sets?.find((entry) => entry.slug === slug)
  if (set) return <Drill key={set.slug} set={set} />

  return (
    <div className="max-w-3xl">
      <PageHeader title={outline.title} back={BACK} />
      {failed ? (
        <p role="alert" className="text-bad">
          The sentences could not be loaded. Reload the page to try again.
        </p>
      ) : !sets ? (
        <Loading label="Loading the sentences…" />
      ) : (
        <p className="text-fg-muted">Coming soon.</p>
      )}
    </div>
  )
}

function Drill({ set }: { set: DrillSet }) {
  const pack = useGrammar()
  const language = useLanguage()
  const progress = useProgress()
  const [run, setRun] = useState<Run | null>(null)
  const ids = set.items.map((item) => drillItemId(language.code, set.slug, item.id))
  const { due, fresh } = drillCounts(ids, progress, store.getToday())

  function start() {
    const picks = drillSession(ids, store.getSnapshot().progress, store.getToday(), Math.random)
    const built = picks.flatMap((pick) => pack.drillQuestion(set, set.items[ids.indexOf(pick.id)]!, pick.kind, Math.random) ?? [])
    setRun((current) => ({
      questions: built.map((entry) => entry.question),
      missed: new Map(built.map((entry) => [entry.question.wordId, entry.missed])),
      number: (current?.number ?? 0) + 1,
    }))
  }

  if (run) {
    return (
      <>
        <PageHeader title={set.title} subtitle={`${run.questions.length} sentences`} back={BACK} compact />
        <DrillRun
          key={run.number}
          run={run}
          onAgain={start}
          onBack={() => {
            setRun(null)
            focusPageHeading()
          }}
        />
      </>
    )
  }

  return (
    <div className="max-w-3xl">
      <PageHeader title={set.title} subtitle={set.intro} back={BACK} />
      <div className={`${surface} p-6`}>
        <p className="text-fg-muted tabular-nums">
          {set.items.length} sentences · {due} due · {fresh} new
        </p>
        <p className="mt-1 text-sm text-fg-muted">New sentences are multiple choice; once answered, they come back in your Daily Review and you type the form.</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="button" onClick={start} className={buttonPrimary}>
            Start
          </button>
          {set.guide && (
            <Link to={`/grammar/guides/${set.guide}`} className={buttonSecondary}>
              Read the guide
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

function DrillRun({ run, onAgain, onBack }: { run: Run; onAgain: () => void; onBack: () => void }) {
  const [session, setSession] = useState<QuizSession | null>(null)

  if (session) {
    return (
      <QuizResults session={session} wordsById={NO_WORDS} grammar={run.missed}>
        <button type="button" onClick={onAgain} className={buttonPrimary}>
          Another round
        </button>
        <button type="button" onClick={onBack} className={buttonSecondary}>
          Done
        </button>
      </QuizResults>
    )
  }
  return (
    <QuizRunner
      questions={run.questions}
      wordsById={NO_WORDS}
      onFirstAnswer={(question, correct) => gradeGrammarAnswer(question.wordId, correct)}
      onFinish={setSession}
    />
  )
}
