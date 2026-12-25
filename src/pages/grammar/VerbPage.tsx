import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import ConjugationView from '../../components/grammar/ConjugationView.tsx'
import Section from '../../components/grammar/Section.tsx'
import TagPill from '../../components/grammar/TagPill.tsx'
import VerbLinks from '../../components/grammar/VerbLinks.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import SpeakButton from '../../components/SpeakButton.tsx'
import { buttonPrimary, surface } from '../../components/ui.ts'
import type { TenseInfo, VerbInfo } from '../../lib/grammar/types.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { relatedVerbs, tenseBlocks } from '../../lib/grammar/verbPage.ts'
import { useLanguage } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function VerbPage() {
  const { verb: id } = useParams()
  const pack = useGrammar()
  const verb = pack.verbs.find((entry) => entry.id === id)
  if (!verb) return <NotFoundPage />
  // A new key for each verb, so the folded tenses close again.
  return <Verb key={verb.id} verb={verb} />
}

function Verb({ verb }: { verb: VerbInfo }) {
  const pack = useGrammar()
  const language = useLanguage()
  const { top4, everyday, folded } = tenseBlocks(pack.tenses)
  const related = relatedVerbs(pack, verb)

  const tables = (tenses: readonly TenseInfo[]) => (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {tenses.map((tense) => (
        <ConjugationView
          key={tense.slug}
          title={tense.name}
          caption={`${verb.infinitive}, ${tense.name}`}
          table={pack.table(verb.id, tense.slug)}
          highlightIrregular
        />
      ))}
    </div>
  )

  return (
    <article className="space-y-10">
      <div>
        <PageHeader title={verb.infinitive} titleLang={language.code} subtitle={verb.meaning} back={{ to: '/grammar/verbs', label: 'Top 50 irregular verbs' }} />
        <div className={`${surface} flex flex-wrap items-center gap-x-8 gap-y-3 p-4`}>
          <dl className="flex min-w-0 flex-1 flex-wrap gap-x-8 gap-y-3">
            <Fact term="Group">{verb.group}</Fact>
            <Fact term="Auxiliary">
              <span lang={language.code}>{verb.auxiliary}</span>
              {verb.auxiliaryNote && <span className="block text-sm text-fg-muted">{verb.auxiliaryNote}</span>}
            </Fact>
            <Fact term="Past participle">
              <span lang={language.code}>{verb.pastParticiple}</span>
            </Fact>
            {verb.note && <Fact term="Note">{verb.note}</Fact>}
          </dl>
          <SpeakButton text={verb.infinitive} size="lg" />
        </div>
        <p className="mt-3 text-sm text-fg-muted">
          <span className="text-accent underline decoration-dotted decoration-2 underline-offset-4">Gold, underlined</span> forms are
          irregular.
        </p>
      </div>

      <Section title="The top 4">{tables(top4)}</Section>
      <Section title="Other everyday tenses">{tables(everyday)}</Section>

      {folded.length > 0 && (
        <details>
          <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-fg">
            Show the literary tenses <TagPill tag="literary" />
          </summary>
          <p className="mb-3 text-sm text-fg-muted">The formal and literary tenses: learn to recognise them.</p>
          {tables(folded)}
        </details>
      )}

      {related.length > 0 && (
        <Section title="Conjugates the same way">
          <VerbLinks verbs={related} />
        </Section>
      )}

      <Link to={`/grammar/practice?verb=${verb.id}`} className={buttonPrimary}>
        Practise this verb
      </Link>
    </article>
  )
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-fg-muted">{term}</dt>
      <dd className="text-fg">{children}</dd>
    </div>
  )
}
