import { Link, useParams } from 'react-router'
import ConjugationView from '../../components/grammar/ConjugationView.tsx'
import GrammarTableView from '../../components/grammar/GrammarTableView.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import Section from '../../components/grammar/Section.tsx'
import VerbLinks from '../../components/grammar/VerbLinks.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonPrimary } from '../../components/ui.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { verbsById } from '../../lib/grammar/verbPage.ts'
import { useLanguage } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function GroupPage() {
  const { number } = useParams()
  const pack = useGrammar()
  const language = useLanguage()
  const group = pack.groups.find((entry) => String(entry.number) === number)
  if (!group) return <NotFoundPage />
  const model = pack.verbs.find((verb) => verb.id === group.model)
  const verbs = verbsById(pack, group.verbs)
  const notes = group.notes && (
    <ul className="space-y-2 text-sm text-fg-muted">
      {group.notes.map((note) => (
        <li key={note}>
          <RichText text={note} boldLabels />
        </li>
      ))}
    </ul>
  )

  return (
    <article className="space-y-10">
      <div>
        <PageHeader title={group.title} />
        <div className="max-w-3xl space-y-3 text-fg">
          {group.intro.map((paragraph) => (
            <p key={paragraph}>
              <RichText text={paragraph} boldLabels />
            </p>
          ))}
        </div>
        {/* The intro ends by announcing the table ("…the spelling shifts:"), so it follows at once. */}
        {group.table && (
          <div className="mt-4 space-y-3">
            <GrammarTableView table={group.table} />
            {notes}
          </div>
        )}
      </div>

      {model && (
        <Section title={`Model verb: ${model.infinitive}`}>
          <p className="mb-3 text-fg-muted">
            <Link to={`/grammar/verbs/${model.id}`} lang={language.code} className="inline-flex min-h-11 items-center text-accent underline underline-offset-2">
              {model.infinitive}
            </Link>{' '}
            · {model.meaning}
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {pack.tenses
              .filter((tense) => tense.top4)
              .map((tense) => (
                <ConjugationView key={tense.slug} title={tense.name} caption={`${model.infinitive}, ${tense.name}`} table={pack.table(model.id, tense.slug)} />
              ))}
          </div>
        </Section>
      )}

      {verbs.length > 0 && (
        <Section title="Common verbs">
          <VerbLinks verbs={verbs} />
        </Section>
      )}

      {!group.table && notes}

      <Link to={`/grammar/practice?group=${group.number}`} className={buttonPrimary}>
        Practise this group
      </Link>
    </article>
  )
}
