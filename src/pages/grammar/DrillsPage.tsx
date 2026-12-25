/*
  "Tense in context" (GRAMMAR SPEC.md 12): the sets of sentences, with what is due and new.
*/
import { Link } from 'react-router'
import Loading from '../../components/Loading.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { interactiveSurface, surface } from '../../components/ui.ts'
import { drillItemId } from '../../languages/codes.ts'
import { drillCounts } from '../../lib/grammar/drills.ts'
import { useDrills, useGrammar } from '../../lib/grammar/useGrammar.ts'
import { store, useLanguage, useProgress } from '../../state/index.ts'

export default function DrillsPage() {
  const pack = useGrammar()
  const language = useLanguage()
  const progress = useProgress()
  const { sets, failed } = useDrills(pack)
  const today = store.getToday()

  return (
    <div className="max-w-3xl">
      <PageHeader title="Tense in context" subtitle="Whole sentences: decide which tense fits, then give the form." />
      {failed ? (
        <p role="alert" className="text-bad">
          The sentences could not be loaded. Reload the page to try again.
        </p>
      ) : !sets ? (
        <Loading label="Loading the sentences…" />
      ) : (
        <ul className="space-y-3">
          {pack.drillOutline.map((outline) => {
            const set = sets.find((entry) => entry.slug === outline.slug)
            if (!set) {
              return (
                <li key={outline.slug} className={`${surface} p-5`}>
                  <p className="font-display text-xl text-fg-muted">{outline.title}</p>
                  <p className="mt-1 text-sm text-fg-muted">Coming soon.</p>
                </li>
              )
            }
            const ids = set.items.map((item) => drillItemId(language.code, set.slug, item.id))
            const { due, fresh } = drillCounts(ids, progress, today)
            return (
              <li key={set.slug}>
                <Link to={`/grammar/drills/${set.slug}`} className={`${interactiveSurface} p-5`}>
                  <p className="font-display text-xl text-fg">{set.title}</p>
                  <p className="mt-1 text-sm text-fg-muted tabular-nums">
                    {set.items.length} sentences · {due} due · {fresh} new
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
