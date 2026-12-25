/*
  Placeholder until conjugation practice is built (GRAMMAR SPEC.md 9). It shows what the link
  that opened it had chosen: ?tense=, ?tenses=a,b, ?verb= or ?group=.
*/
import { useSearchParams } from 'react-router'
import PageHeader from '../../components/PageHeader.tsx'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'

export default function PracticePage() {
  const pack = useGrammar()
  const [params] = useSearchParams()
  const slugs = (params.get('tenses') ?? params.get('tense') ?? '').split(',')
  const tenses = pack.tenses.filter((tense) => slugs.includes(tense.slug)).map((tense) => tense.name)
  const verb = pack.verbs.find((entry) => entry.id === params.get('verb'))
  const group = pack.groups.find((entry) => String(entry.number) === params.get('group'))

  const chosen = [
    tenses.length > 0 && `Tenses: ${tenses.join(', ')}`,
    verb && `Verb: ${verb.infinitive}`,
    group && `Verbs: group ${group.number}`,
  ].filter((line) => typeof line === 'string')

  return (
    <>
      <PageHeader title="Conjugation practice" subtitle="Conjugation practice is coming in the next step." />
      {chosen.length > 0 && (
        <ul className="space-y-1 text-fg">
          {chosen.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      )}
    </>
  )
}
