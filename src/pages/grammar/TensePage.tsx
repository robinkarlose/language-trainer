import { useState } from 'react'
import { Link, useParams } from 'react-router'
import ConjugationView from '../../components/grammar/ConjugationView.tsx'
import Examples from '../../components/grammar/Examples.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import Section from '../../components/grammar/Section.tsx'
import TagPill from '../../components/grammar/TagPill.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import SearchBox from '../../components/section/SearchBox.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../../components/ui.ts'
import { matchesVerb } from '../../lib/grammar/text.ts'
import type { TenseInfo } from '../../lib/grammar/types.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { verbsById } from '../../lib/grammar/verbPage.ts'
import { useLanguage } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function TensePage() {
  const { slug } = useParams()
  const pack = useGrammar()
  const language = useLanguage()
  const index = pack.tenses.findIndex((tense) => tense.slug === slug)
  const tense = pack.tenses[index]
  if (!tense) return <NotFoundPage />
  const previous = pack.tenses[index - 1]
  const next = pack.tenses[index + 1]
  // The gérondif has no conjugation table.
  const hasTable = !(tense.mood === 'construction' && !tense.hasPersons)

  return (
    <article className="max-w-3xl space-y-10">
      <div>
        <PageHeader title={tense.name} titleLang={language.code} subtitle={tense.english} />
        <div className="-mt-4 flex flex-wrap items-center gap-3">
          <TagPill tag={tense.tag} />
          {tense.tag === 'literary' && <p className="text-sm text-fg-muted">Learn to recognise it. You won't need to say it.</p>}
        </div>
      </div>

      <Section title="Recipe">
        <p lang={language.code} className="flex flex-wrap items-center gap-2 text-lg">
          {tense.recipe.parts.map((part, position) => (
            <span key={position} className="contents">
              {position > 0 && <span className="text-fg-muted">+</span>}
              <span className={`${surface} px-4 py-2 text-fg`}>{part}</span>
            </span>
          ))}
          <span className="text-fg-muted">{tense.recipe.sign ?? '='}</span>
          <span className="rounded-2xl border border-accent/50 bg-accent/10 px-4 py-2 font-medium text-accent">{tense.recipe.result}</span>
        </p>
      </Section>

      <Section title="When to use it">
        <p className="text-fg first-letter:uppercase">
          <RichText text={tense.when} />
        </p>
      </Section>

      <Section title="How to form it">
        <p className="text-fg first-letter:uppercase">
          <RichText text={tense.how} />
        </p>
      </Section>

      <Section title="Examples">
        <Examples examples={tense.examples} />
      </Section>

      {hasTable && <VerbTable tense={tense} />}

      {tense.watchOut && (
        <Section title="Watch out">
          <p className="rounded-2xl border border-warn/40 bg-warn/5 p-4 text-fg">
            <RichText text={tense.watchOut} />
          </p>
        </Section>
      )}

      <Link to={`/grammar/practice?tense=${tense.slug}`} className={buttonPrimary}>
        Practise this tense
      </Link>

      <nav aria-label="Other tenses" className="flex flex-wrap justify-between gap-3 border-t border-line pt-5">
        {previous ? (
          <Link to={`/grammar/tenses/${previous.slug}`} rel="prev" className={buttonSecondary}>
            <span aria-hidden="true">←</span>
            <span lang={language.code}>{previous.name}</span>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link to={`/grammar/tenses/${next.slug}`} rel="next" className={buttonSecondary}>
            <span lang={language.code}>{next.name}</span>
            <span aria-hidden="true">→</span>
          </Link>
        )}
      </nav>
    </article>
  )
}

/** The conjugation table for a verb the learner picks. The choice stays when moving between tenses. */
function VerbTable({ tense }: { tense: TenseInfo }) {
  const pack = useGrammar()
  const language = useLanguage()
  const [verbId, setVerbId] = useState(pack.defaultVerb)
  const [query, setQuery] = useState('')
  const verb = pack.verbs.find((entry) => entry.id === verbId)
  const found = query.trim() === '' ? [] : pack.verbs.filter((entry) => matchesVerb(entry, query)).slice(0, 8)

  const choice = (id: string, label: string, meaning?: string) => (
    <li key={id}>
      <button
        type="button"
        aria-pressed={id === verbId}
        onClick={() => {
          setVerbId(id)
          setQuery('')
        }}
        className={`min-h-11 cursor-pointer rounded-xl border px-4 transition-colors ${
          id === verbId ? 'border-accent bg-accent/10 text-accent' : 'border-line bg-panel text-fg hover:border-accent/60'
        }`}
      >
        <span lang={language.code}>{label}</span>
        {meaning && <span className="ml-2 text-sm text-fg-muted">{meaning}</span>}
      </button>
    </li>
  )

  return (
    <Section title="Conjugation">
      <ul className="flex flex-wrap gap-2">
        {verbsById(pack, pack.quickVerbs).map((entry) => choice(entry.id, entry.infinitive))}
      </ul>
      <SearchBox value={query} onChange={setQuery} placeholder="Search all the verbs" className="mt-3" />
      {query.trim() !== '' &&
        (found.length > 0 ? (
          <ul className="mt-2 flex flex-wrap gap-2" aria-label="Search results">
            {found.map((entry) => choice(entry.id, entry.infinitive, entry.meaning))}
          </ul>
        ) : (
          <p className="mt-2 text-fg-muted">No verb matches.</p>
        ))}
      {verb && (
        <div className="mt-4">
          <p className="mb-2 flex flex-wrap items-baseline gap-x-3">
            <span lang={language.code} className="font-display text-2xl text-fg">
              {verb.infinitive}
            </span>
            <span className="text-fg-muted">{verb.meaning}</span>
            <Link to={`/grammar/verbs/${verb.id}`} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
              All tenses
            </Link>
          </p>
          <ConjugationView table={pack.table(verb.id, tense.slug)} caption={`${verb.infinitive}, ${tense.name}`} />
        </div>
      )}
    </Section>
  )
}
