/*
  Conjugation practice (GRAMMAR SPEC.md 9.1): choose tenses and verbs, then a quiz of 15.
  Links from the grammar pages preselect the choice: ?tense=, ?tenses=a,b, ?verb= or ?group=.
  Answers go to the scheduler like word quizzes; formal and literary tenses are never scheduled.
*/
import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import Section from '../../components/grammar/Section.tsx'
import TagPill from '../../components/grammar/TagPill.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import QuizResults from '../../components/quiz/QuizResults.tsx'
import QuizRunner from '../../components/quiz/QuizRunner.tsx'
import { buttonPrimary, buttonSecondary } from '../../components/ui.ts'
import { conjugationPractice, type ConjugationQuiz } from '../../lib/grammar/practice.ts'
import { focusPageHeading } from '../../lib/keyboard.ts'
import type { TenseInfo } from '../../lib/grammar/types.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { verbsById } from '../../lib/grammar/verbPage.ts'
import type { QuizSession } from '../../lib/quiz/session.ts'
import { gradeConjugationAnswer, store, useLanguage } from '../../state/index.ts'

const ONE_VERB = 'one'
const NO_WORDS = new Map<string, never>()

const chipClass = (on: boolean) =>
  `inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 transition-colors ${
    on ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-panel text-fg hover:border-accent/60'
  }`

export default function PracticePage() {
  const [params] = useSearchParams()
  // A link to another choice starts over.
  return <Practice key={params.toString()} params={params} />
}

type Run = ConjugationQuiz & { number: number }

function Practice({ params }: { params: URLSearchParams }) {
  const pack = useGrammar()
  const language = useLanguage()
  const { practice } = pack
  const [tenses, setTenses] = useState<readonly string[]>(() => {
    const asked = (params.get('tenses') ?? params.get('tense') ?? '').split(',')
    const known = pack.tenses.filter((tense) => asked.includes(tense.slug)).map((tense) => tense.slug)
    return known.length > 0 ? known : practice.defaultTenses
  })
  const linkedVerb = pack.verbs.find((verb) => verb.id === params.get('verb'))
  const [set, setSet] = useState(() => {
    if (linkedVerb) return ONE_VERB
    const group = `group-${params.get('group')}`
    return practice.verbSets.some((entry) => entry.id === group) ? group : practice.verbSets[0].id
  })
  const [verbId, setVerbId] = useState(linkedVerb?.id ?? pack.defaultVerb)
  const [run, setRun] = useState<Run | null>(null)
  const [empty, setEmpty] = useState(false)

  function start() {
    const verbIds = set === ONE_VERB ? [verbId] : (practice.verbSets.find((entry) => entry.id === set)?.verbIds ?? [])
    const quiz = conjugationPractice(practice, {
      // In menu order, so the top 4 come first.
      tenses: pack.tenses.filter((tense) => tenses.includes(tense.slug)).map((tense) => tense.slug),
      verbIds,
      progress: store.getSnapshot().progress,
      today: store.getToday(),
      rng: Math.random,
    })
    setEmpty(quiz.questions.length === 0)
    if (quiz.questions.length > 0) setRun((current) => ({ ...quiz, number: (current?.number ?? 0) + 1 }))
  }

  if (run) {
    return (
      <>
        <PageHeader title="Conjugation practice" subtitle={`${run.questions.length} questions`} compact />
        <PracticeRun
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

  const toggle = (slug: string) => {
    setEmpty(false)
    setTenses((current) => (current.includes(slug) ? current.filter((entry) => entry !== slug) : [...current, slug]))
  }
  const chips = (list: readonly TenseInfo[]) => (
    <ul className="flex flex-wrap gap-2">
      {list.map((tense) => (
        <li key={tense.slug}>
          <button type="button" aria-pressed={tenses.includes(tense.slug)} onClick={() => toggle(tense.slug)} className={chipClass(tenses.includes(tense.slug))}>
            <span lang={language.code}>{tense.name}</span>
            {tense.tag !== 'everyday' && <TagPill tag={tense.tag} />}
          </button>
        </li>
      ))}
    </ul>
  )
  const choice = (id: string, label: string): ReactNode => (
    <li key={id}>
      <button
        type="button"
        aria-pressed={set === id}
        onClick={() => {
          setSet(id)
          setEmpty(false)
        }}
        className={chipClass(set === id)}
      >
        {label}
      </button>
    </li>
  )
  const others = pack.tenses.filter((tense) => !tense.top4)

  return (
    <div className="max-w-3xl space-y-8">
      <PageHeader title="Conjugation practice" subtitle="Choose the tenses and the verbs, then answer 15 questions." />

      <Section title="Tenses">
        {chips(pack.tenses.filter((tense) => tense.top4))}
        <details className="mt-3" open={tenses.some((slug) => others.some((tense) => tense.slug === slug))}>
          <summary className="flex min-h-11 cursor-pointer items-center text-fg">More tenses</summary>
          <div className="space-y-4 pt-2">
            {pack.moods.map((mood) => {
              const list = others.filter((tense) => tense.mood === mood.id)
              if (list.length === 0) return null
              return (
                <div key={mood.id}>
                  <h3 className="mb-2 text-sm text-fg-muted">{mood.name}</h3>
                  {chips(list)}
                </div>
              )
            })}
          </div>
          {tenses.some((slug) => !practice.isScheduled(slug)) && (
            <p className="mt-3 text-sm text-fg-muted">
              Formal and literary tenses (and the infinitive) are only asked as “which tense is this?” and never come back in your reviews.
            </p>
          )}
        </details>
      </Section>

      <Section title="Verbs">
        <ul className="flex flex-wrap gap-2">
          {practice.verbSets.map((entry) => choice(entry.id, entry.label))}
          {choice(ONE_VERB, 'One verb')}
        </ul>
        {set === ONE_VERB && <VerbSelect value={verbId} onChange={setVerbId} />}
      </Section>

      <div>
        <button type="button" onClick={start} disabled={tenses.length === 0} className={`${buttonPrimary} disabled:cursor-default disabled:opacity-50`}>
          Start
        </button>
        {tenses.length === 0 && <p className="mt-2 text-sm text-fg-muted">Choose at least one tense.</p>}
        {empty && (
          <p role="status" className="mt-2 text-warn">
            These verbs have no forms in the chosen tenses. Choose other tenses or verbs.
          </p>
        )}
      </div>
    </div>
  )
}

function VerbSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const pack = useGrammar()
  const language = useLanguage()
  const sorted = verbsById(pack, pack.verbs.map((verb) => verb.id)).sort((a, b) => a.infinitive.localeCompare(b.infinitive, language.code))
  return (
    <label className="mt-3 block">
      <span className="text-sm text-fg-muted">Which verb</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        lang={language.code}
        className="mt-1 block min-h-11 w-full max-w-sm rounded-xl border border-line-strong bg-panel px-3 text-fg focus:border-accent focus:outline-none"
      >
        {sorted.map((verb) => (
          <option key={verb.id} value={verb.id}>
            {verb.infinitive} · {verb.meaning}
          </option>
        ))}
      </select>
    </label>
  )
}

function PracticeRun({ run, onAgain, onBack }: { run: Run; onAgain: () => void; onBack: () => void }) {
  const [session, setSession] = useState<QuizSession | null>(null)

  if (session) {
    return (
      <QuizResults session={session} wordsById={NO_WORDS} conjugations={run.missed}>
        <button type="button" onClick={onAgain} className={buttonPrimary}>
          Another round
        </button>
        <button type="button" onClick={onBack} className={buttonSecondary}>
          Change tenses or verbs
        </button>
      </QuizResults>
    )
  }
  return (
    <QuizRunner
      questions={run.questions}
      wordsById={NO_WORDS}
      onFirstAnswer={(question, correct) => {
        // Only the item's first question is scheduled, so a second one cannot grade it twice.
        if (run.scheduled.has(question.wordId) && question === run.questions.find((other) => other.wordId === question.wordId)) {
          gradeConjugationAnswer(question.wordId, correct)
        }
      }}
      onFinish={setSession}
    />
  )
}
