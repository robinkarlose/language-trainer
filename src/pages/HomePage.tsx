import { Suspense, useMemo } from 'react'
import { Link } from 'react-router'
import { ChevronIcon, FlameIcon } from '../components/icons.tsx'
import { buttonPrimary, buttonSecondary, interactiveSurface, surface } from '../components/ui.ts'
import { RANK_SECTION_SIZE, rankSectionKey, rankSections, type RankSection } from '../lib/sections.ts'
import { useDocumentTitle } from '../lib/useDocumentTitle.ts'
import { TRICKY_LIMIT } from '../lib/storage.ts'
import { spokenText, statusOf } from '../lib/words.ts'
import { useLanguage, useProgress, useSettings, useSummary, useWordList } from '../state/index.ts'

export default function HomePage() {
  useDocumentTitle()
  const language = useLanguage()
  // One pass over the progress for every number here (it holds thousands of items after a year).
  const { stats, due: dueByKind, tricky } = useSummary()
  const { conjugationReviewCap, grammarReviewCap } = useSettings()
  // A language without grammar has no conjugations or grammar questions to review, and a cap of 0 leaves a kind out.
  const dueInGrammar = (conjugationReviewCap > 0 ? dueByKind.conjugation : 0) + (grammarReviewCap > 0 ? dueByKind.grammar : 0)
  const due = dueByKind.word + (language.loadGrammar ? dueInGrammar : 0)
  const trickyCount = Math.min(tricky, TRICKY_LIMIT)
  const wordCount = language.wordCount.toLocaleString('en')
  const sectionCount = rankSections(language.wordCount).length
  const goal = stats.dailyNewGoal
  const goalShare = goal > 0 ? Math.min(1, stats.newWordsToday / goal) : 1

  const statCards = [
    { label: 'Words learned', value: stats.wordsLearned },
    { label: 'Mastered', value: stats.mastered },
    { label: 'Day streak', value: stats.streak },
    { label: 'Reviews today', value: stats.reviewsToday },
  ]

  return (
    <div className="space-y-12">
      <section>
        <p lang={language.code} className="font-display text-lg text-accent italic">
          {language.greeting}
        </p>
        <h1 tabIndex={-1} className="mt-1 max-w-3xl font-display text-4xl leading-tight text-fg sm:text-5xl">
          The {wordCount} most useful {language.name} words
        </h1>
        <p className="mt-4 max-w-2xl text-fg-muted">
          Study ten words at a time, practise them with flashcards and quizzes, and let spaced
          repetition bring each word back just before you would forget it.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/review" className={buttonPrimary}>
            Review
            <span className="rounded-full bg-accent-fg/15 px-2 py-0.5 text-xs font-semibold tabular-nums">{due} due</span>
          </Link>
          {trickyCount > 0 && (
            <Link to="/review?tricky=1" className={buttonSecondary}>
              Tricky words
              <span className="text-sm text-fg-muted tabular-nums">{trickyCount}</span>
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="browse-heading">
        <h2 id="browse-heading" className="sr-only">
          Browse the words
        </h2>
        {/* Waits for the word list on its own, so the rest of the page shows at once. */}
        <Suspense fallback={<ContinueCardSpace />}>
          <ContinueCard />
        </Suspense>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link to="/general" className={`${interactiveSurface} p-6`}>
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">General</p>
            <h3 className="mt-2 font-display text-2xl text-fg">By frequency</h3>
            <p className="mt-2 text-fg-muted">
              Words 1 to {wordCount}, most common first, in {sectionCount} sections of {RANK_SECTION_SIZE}.
            </p>
          </Link>
          <Link to="/levels" className={`${interactiveSurface} p-6`}>
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">Official levels</p>
            <h3 className="mt-2 font-display text-2xl text-fg">A1 to C2</h3>
            <p className="mt-2 text-fg-muted">The same words grouped by CEFR level, from beginner to proficient.</p>
          </Link>
          {language.loadGrammar && (
            <Link to="/grammar" className={`${interactiveSurface} p-6 sm:col-span-2`}>
              <p className="text-xs font-semibold tracking-widest text-accent uppercase">Grammar</p>
              <h3 className="mt-2 font-display text-2xl text-fg">Tenses, verbs and the rest</h3>
              <p className="mt-2 text-fg-muted">How to form each tense and when to use it, starting with the four you need most.</p>
            </Link>
          )}
        </div>
      </section>

      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
          Your progress
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {statCards.map((stat) => (
            <div key={stat.label} className={`${surface} p-4`}>
              <dt className="text-sm text-fg-muted">{stat.label}</dt>
              <dd className="mt-1 flex items-center gap-2 font-display text-3xl text-fg tabular-nums">
                {stat.value}
                {stat.label === 'Day streak' && stat.value > 0 && <FlameIcon className="h-6 w-6 text-accent" />}
              </dd>
            </div>
          ))}
        </dl>

        <div className={`${surface} mt-3 p-4`}>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-fg">Today’s goal</p>
            <p className="text-sm text-fg-muted">
              <span className="text-fg tabular-nums">{stats.newWordsToday}</span> of {goal} new words
              {due > 0 ? ` · ${due} reviews waiting` : ' · reviews done'}
            </p>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line" aria-hidden="true">
            <div className="h-full rounded-full bg-accent" style={{ width: `${goalShare * 100}%` }} />
          </div>
        </div>
      </section>
    </div>
  )
}

/** The next 10 new words, in frequency order: one tap to start a round. */
function ContinueCard() {
  const language = useLanguage()
  const list = useWordList()
  const progress = useProgress()
  const next = useMemo(() => {
    for (const section of rankSections(language.wordCount)) {
      const fresh = list.wordsOf({ kind: 'rank', section }).filter((word) => statusOf(progress[word.id]) === 'new')
      if (fresh.length > 0) return { section, preview: fresh.slice(0, 4) }
    }
    return undefined
  }, [list, progress, language])
  if (!next) return null
  return <ContinueCardView section={next.section} preview={next.preview.map(spokenText).join(', ')} />
}

/**
 * The card's place, kept while the word list loads: the cards below do not jump down when it comes.
 * Invisible, so it shows nothing and has no Tab stops.
 */
function ContinueCardSpace() {
  const { wordCount } = useLanguage()
  return (
    <div aria-hidden="true" className="invisible">
      <ContinueCardView section={rankSections(wordCount)[0]} preview="…" />
    </div>
  )
}

function ContinueCardView({ section, preview }: { section: RankSection; preview: string }) {
  const language = useLanguage()
  return (
    <div className="mb-4">
      <Link to={`/study?section=${rankSectionKey(section)}`} className={`${interactiveSurface} flex items-center gap-4 p-5 sm:p-6`}>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-widest text-accent uppercase">Continue learning</p>
          <p className="mt-2 font-display text-2xl text-fg">The next 10 words of <span className="whitespace-nowrap">{section.label}</span></p>
          <p lang={language.code} className="mt-1 truncate text-fg-muted">
            {preview}…
          </p>
        </div>
        <ChevronIcon className="h-6 w-6 shrink-0 text-fg-muted" />
      </Link>
      <p className="mt-2 px-1 text-sm text-fg-muted">
        Know a lot of these already?{' '}
        <Link to={`/general/${section.number}`} className="text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent">
          Sort them quickly first
        </Link>
        .
      </p>
    </div>
  )
}
