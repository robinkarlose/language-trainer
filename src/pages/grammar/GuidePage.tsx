import { Link, useParams } from 'react-router'
import GrammarTableView from '../../components/grammar/GrammarTableView.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonPrimary } from '../../components/ui.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function GuidePage() {
  const { slug } = useParams()
  const pack = useGrammar()
  const guide = pack.guides.find((entry) => entry.slug === slug)
  if (!guide) return <NotFoundPage />

  return (
    <article className="max-w-3xl space-y-6">
      <PageHeader title={guide.title} />
      {guide.blocks.map((block, index) =>
        block.type === 'table' ? (
          <GrammarTableView key={index} table={block.table} />
        ) : (
          <ul key={index} className="list-disc space-y-3 pl-5 text-fg marker:text-accent">
            {block.items.map((item) => (
              <li key={item}>
                <RichText text={item} />
              </li>
            ))}
          </ul>
        ),
      )}
      <Link to={`/grammar/practice?tenses=${guide.tryTenses.join(',')}`} className={buttonPrimary}>
        Try it
      </Link>
    </article>
  )
}
