import { Link, useParams } from 'react-router'
import GrammarTableView from '../../components/grammar/GrammarTableView.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonPrimary, buttonSecondary } from '../../components/ui.ts'
import { useDrills, useGrammar } from '../../lib/grammar/useGrammar.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function GuidePage() {
  const { slug } = useParams()
  const pack = useGrammar()
  const { sets } = useDrills(pack)
  const guide = pack.guides.find((entry) => entry.slug === slug)
  if (!guide) return <NotFoundPage />
  const drill = sets?.find((set) => set.guide === guide.slug)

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
                <RichText text={item} boldLabels />
              </li>
            ))}
          </ul>
        ),
      )}
      <div className="flex flex-wrap gap-3">
        <Link to={`/grammar/practice?tenses=${guide.tryTenses.join(',')}`} className={buttonPrimary}>
          Try it
        </Link>
        {drill && (
          <Link to={`/grammar/drills/${drill.slug}`} className={buttonSecondary}>
            Practise in context
          </Link>
        )}
      </div>
    </article>
  )
}
