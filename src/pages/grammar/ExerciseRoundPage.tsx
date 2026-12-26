/*
  A round of exercises (written after the spec):
    /grammar/exercises/<topic>/<kind>            the whole topic (its lessons take turns)
    /grammar/exercises/<topic>/<lesson>/<kind>   one lesson
    /grammar/exercises/mixed                     everything due, then new, across the topics
  Kinds: translate, fix, rewrite, listen. Rounds of 10 like the drills: due first, then new, then
  practice. Answers are scheduled, except "listen", which is practice only.
*/
import { useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import Loading from '../../components/Loading.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import QuizResults from '../../components/quiz/QuizResults.tsx'
import QuizRunner from '../../components/quiz/QuizRunner.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../../components/ui.ts'
import { drillCounts } from '../../lib/grammar/drills.ts'
import {
  exerciseIds,
  exerciseRound,
  indexExercises,
  isRoundKind,
  KIND_LABELS,
  mixedIds,
  type ExerciseEntry,
  type ExerciseRound,
  type ExerciseScope,
} from '../../lib/grammar/exercises.ts'
import type { ExerciseRoundKind, GrammarPack } from '../../lib/grammar/types.ts'
import { useExercises, useGrammar, useTopics } from '../../lib/grammar/useGrammar.ts'
import { focusPageHeading } from '../../lib/keyboard.ts'
import type { QuizSession } from '../../lib/quiz/session.ts'
import { useVoiceName } from '../../lib/useVoice.ts'
import { gradeGrammarAnswer, store, useLanguage, useProgress } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

const NO_WORDS = new Map<string, never>()
const EXERCISES = { to: '/grammar/exercises', label: 'Exercises' }

/** What each kind of round is, under its title. */
const ABOUT: Record<ExerciseRoundKind | 'mixed', string> = {
  translate:
    'Translate the English. New sentences are built from word tiles; once answered, they come back in your Daily Review and you type the whole sentence.',
  fix: 'Each sentence has one grammar mistake: correct it in the box, which starts with the sentence as it is.',
  rewrite: 'Rewrite each sentence as asked.',
  listen: 'Listen to a sentence and write it down. This is practice only: it never changes your reviews.',
  mixed: 'Whatever is due first, then new exercises, starting with the lessons you have studied.',
}

export default function ExerciseRoundPage({ mixed = false }: { mixed?: boolean }) {
  const params = useParams()
  const { pathname } = useLocation()
  const pack = useGrammar()
  const { topics, failed: topicsFailed } = useTopics(pack)
  const { exercises, failed } = useExercises(pack)
  const language = useLanguage()
  const index = useMemo(
    () => topics && exercises && indexExercises(language.code, topics, exercises),
    [language, topics, exercises],
  )

  // Only /grammar/exercises/mixed is the mixed round: "mixed" in a topic's or lesson's address is no kind.
  const kind = mixed ? 'mixed' : isRoundKind(params.kind) ? params.kind : undefined
  const outline = pack.topicOutline.find((entry) => entry.slug === params.topic)
  if (!kind || (kind !== 'mixed' && !outline)) return <NotFoundPage />
  const topic = topics?.find((entry) => entry.slug === params.topic)
  const lesson = params.lesson === undefined ? undefined : topic?.lessons.find((entry) => entry.slug === params.lesson)
  // A lesson that is not in its topic, once the topics are there
  if (topics && params.lesson !== undefined && !lesson) return <NotFoundPage />

  const title = kind === 'mixed' ? 'Mixed round' : `${KIND_LABELS[kind]}: ${lesson?.title ?? outline?.title}`
  const back = lesson ? { to: `/grammar/topics/${params.topic}/${lesson.slug}`, label: lesson.title } : EXERCISES

  if (!index) {
    return (
      <div className="max-w-3xl">
        <PageHeader title={title} back={back} />
        {failed || topicsFailed ? (
          <p role="alert" className="text-bad">
            The exercises could not be loaded. Reload the page to try again.
          </p>
        ) : (
          <Loading label="Loading the exercises…" />
        )}
      </div>
    )
  }
  return (
    <Round
      key={pathname}
      pack={pack}
      index={index}
      topic={kind === 'mixed' ? undefined : params.topic}
      lesson={params.lesson}
      kind={kind}
      title={title}
      back={back}
    />
  )
}

type Run = ExerciseRound & { number: number }

type RoundProps = ExerciseScope & {
  pack: GrammarPack
  index: ReadonlyMap<string, ExerciseEntry>
  kind: ExerciseRoundKind | 'mixed'
  title: string
  back: { to: string; label: string }
}

function Round({ pack, index, topic, lesson, kind, title, back }: RoundProps) {
  const language = useLanguage()
  const progress = useProgress()
  const canListen = useVoiceName(language.speechLang) !== undefined
  const [run, setRun] = useState<Run | null>(null)
  const ids = useMemo(() => (kind === 'mixed' ? [...index.keys()] : exerciseIds(index, { topic, lesson }, kind)), [index, topic, lesson, kind])
  const { due, fresh } = drillCounts(ids, progress, store.getToday())

  function start() {
    const now = store.getSnapshot().progress
    const order = kind === 'mixed' ? mixedIds(language.code, index, now, Math.random) : ids
    const round = exerciseRound(index, order, kind, now, store.getToday(), pack.sentenceRules, Math.random)
    setRun((current) => ({ ...round, number: (current?.number ?? 0) + 1 }))
  }

  if (run) {
    return (
      <>
        <PageHeader title={title} subtitle={`${run.questions.length} ${run.questions.length === 1 ? 'sentence' : 'sentences'}`} back={back} compact />
        <RoundRun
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
      <PageHeader title={title} subtitle={ABOUT[kind]} back={back} />
      <div className={`${surface} p-6`}>
        {ids.length === 0 ? (
          <p className="text-fg-muted">Nothing to practise here yet.</p>
        ) : kind === 'listen' && !canListen ? (
          <p className="text-fg-muted">
            Your browser has no {language.name} voice, so there is nothing to listen to. Another browser, or a voice added in your
            device’s settings, will bring it.
          </p>
        ) : (
          <>
            <p className="text-fg-muted tabular-nums">
              {ids.length} {ids.length === 1 ? 'sentence' : 'sentences'}
              {kind !== 'listen' && ` · ${due} due · ${fresh} new`}
            </p>
            {kind !== 'listen' && (
              <p className="mt-1 text-sm text-fg-muted">
                A typed sentence that is not the model answer is shown beside it, word by word: you decide whether yours was right too.
              </p>
            )}
            <div className="mt-4 flex flex-wrap gap-3">
              <button type="button" onClick={start} className={buttonPrimary}>
                Start
              </button>
              {topic && !lesson && (
                <Link to={`/grammar/topics/${topic}`} className={buttonSecondary}>
                  See the lessons
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function RoundRun({ run, onAgain, onBack }: { run: Run; onAgain: () => void; onBack: () => void }) {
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
      onFirstAnswer={(question, correct) => {
        if (run.graded) gradeGrammarAnswer(question.wordId, correct)
      }}
      onFinish={setSession}
    />
  )
}
