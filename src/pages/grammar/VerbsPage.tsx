import { useState } from 'react'
import { Link } from 'react-router'
import Section from '../../components/grammar/Section.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import SearchBox from '../../components/section/SearchBox.tsx'
import SpeakButton from '../../components/SpeakButton.tsx'
import { surface } from '../../components/ui.ts'
import { matchesVerb } from '../../lib/grammar/text.ts'
import type { VerbInfo } from '../../lib/grammar/types.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { verbsById } from '../../lib/grammar/verbPage.ts'
import { useLanguage } from '../../state/index.ts'

export default function VerbsPage() {
  const pack = useGrammar()
  const [query, setQuery] = useState('')
  const matching = (ids: readonly string[]) => verbsById(pack, ids).filter((verb) => matchesVerb(verb, query))
  const top = matching(pack.top50)
  const more = matching(pack.moreVerbs)

  return (
    <>
      <PageHeader title="Top 50 irregular verbs" subtitle="Most common first. Choose a verb to see it fully conjugated." />
      <SearchBox value={query} onChange={setQuery} placeholder="Search by verb or meaning" className="mb-5 max-w-md" />
      {top.length + more.length === 0 && <p className="text-fg-muted">No verb matches.</p>}
      <div className="space-y-10">
        {top.length > 0 && <VerbList verbs={top} />}
        {more.length > 0 && (
          <Section title="Ten more for B2 and C1">
            <VerbList verbs={more} />
          </Section>
        )}
      </div>
    </>
  )
}

function VerbList({ verbs }: { verbs: readonly VerbInfo[] }) {
  const pack = useGrammar()
  const language = useLanguage()
  return (
    <ul className={`${surface} divide-y divide-line/60`}>
      {verbs.map((verb) => {
        const present = pack.table(verb.id, 'present')
        // falloir and pleuvoir have only "il"
        const je = present.kind === 'persons' ? (present.rows.find((row) => row.label === 'je') ?? present.rows[0]) : undefined
        return (
          <li key={verb.id} className="flex items-center gap-2 px-4 py-2">
            <div className="grid min-w-0 flex-1 grid-cols-2 items-center gap-x-4 sm:grid-cols-[2fr_2fr_2fr_2fr_1fr] sm:items-center">
              <Link to={`/grammar/verbs/${verb.id}`} lang={language.code} className="inline-flex min-h-11 items-center font-display text-xl text-fg hover:text-accent">
                {verb.infinitive}
              </Link>
              <span className="text-fg-muted">{verb.meaning}</span>
              <span lang={language.code} className="text-fg">
                {je ? `${je.prefix}${je.form}` : '—'}
              </span>
              <span lang={language.code} className="text-fg">
                {verb.pastParticiple}
              </span>
              <span lang={language.code} className="text-sm text-fg-muted">
                {verb.auxiliary}
              </span>
            </div>
            <SpeakButton text={verb.infinitive} />
          </li>
        )
      })}
    </ul>
  )
}
