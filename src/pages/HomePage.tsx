import { Link } from 'react-router'
import { buttonPrimary, interactiveSurface, surface } from '../components/ui.ts'
import { useDocumentTitle } from '../lib/useDocumentTitle.ts'

// Real numbers arrive with progress tracking (step 9). Nothing is learned yet, so all are 0.
const STATS = [
  { label: 'Words learned', value: 0 },
  { label: 'Mastered', value: 0 },
  { label: 'Day streak', value: 0 },
  { label: 'Reviews today', value: 0 },
]

export default function HomePage() {
  useDocumentTitle()

  return (
    <div className="space-y-12">
      <section>
        <p className="font-display text-lg text-accent italic">Bonjour&nbsp;!</p>
        <h1 className="mt-1 max-w-3xl font-display text-4xl leading-tight text-fg sm:text-5xl">
          The 5,000 most useful French words
        </h1>
        <p className="mt-4 max-w-2xl text-fg-muted">
          Study ten words at a time, practise them with flashcards and quizzes, and let spaced
          repetition bring each word back just before you would forget it.
        </p>
        <Link to="/review" className={`${buttonPrimary} mt-6`}>
          Review
          <span className="rounded-full bg-accent-fg/15 px-2 py-0.5 text-xs font-semibold">0 due</span>
        </Link>
      </section>

      <section aria-labelledby="browse-heading">
        <h2 id="browse-heading" className="sr-only">
          Browse the words
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Link to="/general" className={`${interactiveSurface} p-6`}>
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">General</p>
            <h3 className="mt-2 font-display text-2xl text-fg">By frequency</h3>
            <p className="mt-2 text-fg-muted">Words 1 to 5,000, most common first, in 10 sections of 500.</p>
          </Link>
          <Link to="/levels" className={`${interactiveSurface} p-6`}>
            <p className="text-xs font-semibold tracking-widest text-accent uppercase">Official levels</p>
            <h3 className="mt-2 font-display text-2xl text-fg">A1 to C2</h3>
            <p className="mt-2 text-fg-muted">The same words grouped by CEFR level, from beginner to proficient.</p>
          </Link>
        </div>
      </section>

      <section aria-labelledby="stats-heading">
        <h2 id="stats-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
          Your progress
        </h2>
        <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATS.map((stat) => (
            <div key={stat.label} className={`${surface} p-4`}>
              <dt className="text-sm text-fg-muted">{stat.label}</dt>
              <dd className="mt-1 font-display text-3xl text-fg">{stat.value}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  )
}
