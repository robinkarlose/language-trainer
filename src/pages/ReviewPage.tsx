/*
  Reviews (spec section 7).
    /review                    Daily Review: every due word of the language, oldest due first,
                               capped by the review cap setting
    /review?section=general-3  only the due words of one section
    /review?tricky=1           the tricky words (forgotten most often), with a "drill these" button
  The Daily Review then asks the due conjugations, then the due grammar items (lesson
  questions, "tense in context" sentences and exercises), each with their own cap. The grammar
  files are loaded only when something of theirs is due, the exercises only when one of them is.
  A review is a quiz with one question per item; phrase questions are mixed in so words are
  practised in context. Answers update the schedule: wrong = Again, right = Good. The tricky
  drill is practice: right answers on words that are not due yet change nothing.
*/
import { Suspense, use, useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { FlameIcon } from '../components/icons.tsx'
import Loading, { LoadFailed } from '../components/Loading.tsx'
import PageHeader from '../components/PageHeader.tsx'
import QuizResults from '../components/quiz/QuizResults.tsx'
import QuizRunner from '../components/quiz/QuizRunner.tsx'
import SpeakButton from '../components/SpeakButton.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../components/ui.ts'
import WordName from '../components/WordName.tsx'
import { isConjugationId, isExerciseItemId, isGrammarItemId } from '../languages/codes.ts'
import type { LanguagePack } from '../languages/index.ts'
import { grammarReview, indexGrammarItems, orphanedIds } from '../lib/grammar/items.ts'
import { loadGrammarPack } from '../lib/grammar/load.ts'
import { focusPageHeading } from '../lib/keyboard.ts'
import { conjugationReview } from '../lib/grammar/practice.ts'
import type { GrammarPack } from '../lib/grammar/types.ts'
import { useGrammarContent, type GrammarContent } from '../lib/grammar/useGrammar.ts'
import { generateReviewQuiz } from '../lib/quiz/generate.ts'
import type { QuizSession } from '../lib/quiz/session.ts'
import { parseSectionKey, sectionKey, sectionPath, sectionTitle, type SectionRef } from '../lib/sections.ts'
import type { Word } from '../lib/types.ts'
import { spokenText } from '../lib/words.ts'
import {
  forgetItems,
  gradeConjugationAnswer,
  gradeGrammarAnswer,
  gradeQuizAnswer,
  useAllDueItems,
  useDueCount,
  useDueItems,
  useFullWords,
  useLanguage,
  usePrefetchDetails,
  useProgress,
  useSettings,
  useStats,
  useTrickyItems,
  useWordList,
} from '../state/index.ts'

type Extra = { conjugationIds: readonly string[]; grammarIds: readonly string[]; content?: GrammarContent }
type Run = Extra & { ids: readonly string[]; practice: boolean; number: number }

/** "32 words, 12 conjugations and 8 grammar questions", "1 word", "3 conjugations". */
function countLabel(words: number, conjugations: number, grammar = 0): string {
  const label = (count: number, noun: string) => count > 0 && `${count} ${noun}${count === 1 ? '' : 's'}`
  const parts = [label(words, 'word'), label(conjugations, 'conjugation'), label(grammar, 'grammar question')].filter(Boolean)
  return parts.length > 2 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts.join(' and ')
}

type Back = { to: string; label: string }
type Start = (ids: readonly string[], practice: boolean, extra?: Extra) => void

export default function ReviewPage() {
  const [params] = useSearchParams()
  const { wordCount } = useLanguage()
  const tricky = params.get('tricky') === '1'
  const sectionRef = tricky ? undefined : parseSectionKey(params.get('section'), wordCount)
  const [run, setRun] = useState<Run | null>(null)

  const title = tricky ? 'Tricky words' : sectionRef ? `Review: ${sectionTitle(sectionRef)}` : 'Daily review'
  const back = sectionRef ? { to: sectionPath(sectionRef), label: sectionTitle(sectionRef) } : { to: '/', label: 'Home' }
  const start: Start = (ids, practice, extra = { conjugationIds: [], grammarIds: [] }) =>
    setRun((current) => ({ ids, ...extra, practice, number: (current?.number ?? 0) + 1 }))

  // The due lists are worked out by ReviewHome, which is not there during a review: every
  // answer changes the progress, and working them out again each time would slow the answers.
  if (run) {
    return (
      <>
        <PageHeader title={title} subtitle={run.practice ? 'Drill · practice' : countLabel(run.ids.length, run.conjugationIds.length, run.grammarIds.length)} back={back} compact />
        <Suspense fallback={<Loading label="Loading the grammar…" />}>
          <ReviewRun
            key={run.number}
            run={run}
            onBack={() => {
              setRun(null)
              focusPageHeading()
            }}
          />
        </Suspense>
      </>
    )
  }
  return <ReviewHome tricky={tricky} sectionRef={sectionRef} title={title} back={back} start={start} />
}

type ReviewHomeProps = { tricky: boolean; sectionRef: SectionRef | undefined; title: string; back: Back; start: Start }

/** What is due (or the tricky words), with the button that starts the review. */
function ReviewHome({ tricky, sectionRef, title, back, start }: ReviewHomeProps) {
  const { loadGrammar } = useLanguage()
  const { conjugationReviewCap } = useSettings()
  const list = useWordList()
  const sectionIds = sectionRef ? list.idsOf(sectionRef) : undefined
  // Only words that are in the word list (all of them, once every batch is written).
  const dueIds = useDueItems(sectionIds).filter((id) => list.byId.has(id))
  const dueTotal = useDueCount(sectionIds)
  // Conjugations belong to no section, a language without grammar has none, and a cap of 0 leaves them out.
  const withConjugations = !sectionRef && loadGrammar !== undefined && conjugationReviewCap > 0
  const dueConjugations = useDueItems(undefined, 'conjugation')
  const conjugationTotal = useDueCount(undefined, 'conjugation')
  const conjugationIds = withConjugations ? dueConjugations : []
  const { grammar, grammarLoading, grammarFailed } = useDueGrammar(!tricky && !sectionRef && loadGrammar !== undefined)
  const trickyIds = useTrickyItems(20).filter((id) => list.byId.has(id))
  // The review needs these words' examples: load them while the learner reads this screen
  // (after the grammar, which the screen itself waits for).
  usePrefetchDetails(grammarLoading ? [] : (tricky ? trickyIds : dueIds).flatMap((id) => list.byId.get(id) ?? []))

  return (
    <>
      <PageHeader title={title} back={back} />
      {tricky ? (
        <TrickyWords ids={trickyIds} onDrill={() => start(trickyIds, true)} />
      ) : grammarLoading ? (
        <Loading label="Loading the grammar…" />
      ) : (
        <div className="space-y-8">
          {grammarFailed && (
            <p role="alert" className="text-bad">
              The grammar questions could not be loaded, so they are left out. Reload the page to try again.
            </p>
          )}
          <DueSummary
            dueNow={dueIds.length}
            dueTotal={dueTotal}
            conjugationsNow={conjugationIds.length}
            conjugationsTotal={withConjugations ? conjugationTotal : 0}
            grammarNow={grammar.ids.length}
            grammarTotal={grammar.total}
            inSection={sectionRef !== undefined}
            onStart={() => start(dueIds, false, { conjugationIds, grammarIds: grammar.ids, content: grammar.content })}
            learnLink={sectionRef ? `/study?section=${sectionKey(sectionRef)}` : '/general'}
            quizLink={sectionRef ? `/quiz?section=${sectionKey(sectionRef)}` : undefined}
          />
          {!sectionRef && trickyIds.length > 0 && <TrickyWords ids={trickyIds.slice(0, 5)} onDrill={() => start(trickyIds, true)} preview />}
        </div>
      )}
    </>
  )
}

/**
 * The due grammar items that still exist, capped. Ids whose question has been reworded or
 * removed are dropped from the progress.
 */
function useDueGrammar(wanted: boolean) {
  const language = useLanguage()
  const { grammarReviewCap } = useSettings()
  const due = useAllDueItems('grammar')
  const needed = wanted && grammarReviewCap > 0 && due.length > 0
  const { content, failed } = useGrammarContent(needed, due.some(isExerciseItemId))
  const index = useMemo(
    () => content && indexGrammarItems(language.code, content.topics, content.sets, content.exercises),
    [content, language],
  )
  const orphans = useMemo(
    () => (content && index ? orphanedIds(due, index, content.topics, content.sets, content.exercises) : []),
    [due, content, index],
  )
  useEffect(() => {
    if (orphans.length > 0) forgetItems(orphans)
  }, [orphans])

  const known = needed && index ? due.filter((id) => index.has(id)) : []
  return {
    grammar: { ids: known.slice(0, grammarReviewCap), total: known.length, content },
    grammarLoading: needed && !content && !failed,
    grammarFailed: needed && failed,
  }
}

type DueSummaryProps = {
  grammarNow: number
  grammarTotal: number
  dueNow: number
  dueTotal: number
  conjugationsNow: number
  conjugationsTotal: number
  inSection: boolean
  onStart: () => void
  learnLink: string
  quizLink?: string
}

function DueSummary(props: DueSummaryProps) {
  const { dueNow, dueTotal, conjugationsNow, conjugationsTotal, grammarNow, grammarTotal, inSection, onStart, learnLink, quizLink } = props
  const stats = useStats()
  const { reviewCap, conjugationReviewCap, grammarReviewCap } = useSettings()
  const now = dueNow + conjugationsNow + grammarNow
  return (
    <div className={`${surface} p-6 sm:p-8`}>
      {now > 0 ? (
        <>
          <p className="font-display text-5xl text-fg tabular-nums">{now}</p>
          <p className="mt-1 text-fg-muted">
            {countLabel(dueNow, conjugationsNow, grammarNow)} {now === 1 ? 'is' : 'are'} due for review{inSection ? ' in this section' : ''}.
            {dueTotal > dueNow && ` ${countLabel(dueTotal - dueNow, 0)} more wait for tomorrow (the review cap is ${reviewCap}).`}
            {conjugationsTotal > conjugationsNow &&
              ` ${countLabel(0, conjugationsTotal - conjugationsNow)} more wait for tomorrow (the conjugation cap is ${conjugationReviewCap}).`}
            {grammarTotal > grammarNow &&
              ` ${countLabel(0, 0, grammarTotal - grammarNow)} more wait for tomorrow (the grammar cap is ${grammarReviewCap}).`}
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

type RunProps = { run: Run; onBack: () => void }

function ReviewRun({ run, onBack }: RunProps) {
  const language = useLanguage()
  const list = useWordList()
  const grammar = useGrammarFor(language, run.conjugationIds.length > 0)
  // The words' examples and phrases, for the questions (loading since the review screen showed).
  const entries = useMemo(() => run.ids.flatMap((id) => list.byId.get(id) ?? []), [run.ids, list])
  const { words, failed, retry } = useFullWords(entries)
  if (failed) return <LoadFailed what="The words of this review" onRetry={retry} />
  if (!words) return <Loading />
  return <ReviewQuiz run={run} onBack={onBack} words={words} grammar={grammar} />
}

/** The review's questions and results, once everything they need is loaded. */
function ReviewQuiz({ run, onBack, words, grammar }: RunProps & { words: readonly Word[]; grammar: GrammarPack | undefined }) {
  const language = useLanguage()
  const list = useWordList()
  const progress = useProgress()
  const [quiz] = useState(() => {
    const { content } = run
    const questions =
      content &&
      grammarReview(
        content.pack,
        indexGrammarItems(language.code, content.topics, content.sets, content.exercises),
        run.grammarIds,
        progress,
        Math.random,
      )
    const forms = grammar && conjugationReview(grammar.practice, run.conjugationIds, progress, Math.random)
    return {
      // Words first, then conjugations, then grammar.
      questions: [...generateReviewQuiz(words, list.words, language), ...(forms?.questions ?? []), ...(questions?.questions ?? [])],
      conjugations: forms?.missed,
      grammar: questions?.missed,
    }
  })
  const [session, setSession] = useState<QuizSession | null>(null)

  if (session) {
    return (
      <QuizResults session={session} wordsById={list.byId} conjugations={quiz.conjugations} grammar={quiz.grammar}>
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
        else if (isGrammarItemId(question.wordId)) gradeGrammarAnswer(question.wordId, correct)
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
