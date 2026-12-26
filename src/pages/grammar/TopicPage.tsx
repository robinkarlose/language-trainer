import { Link, useParams } from 'react-router'
import PageHeader from '../../components/PageHeader.tsx'
import Loading from '../../components/Loading.tsx'
import MorePractice from '../../components/grammar/MorePractice.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import Section from '../../components/grammar/Section.tsx'
import { interactiveSurface } from '../../components/ui.ts'
import { useGrammar, useTopics } from '../../lib/grammar/useGrammar.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function TopicPage() {
  const { topic: slug } = useParams()
  const pack = useGrammar()
  const { topics, failed } = useTopics(pack)
  const outline = pack.topicOutline.find((entry) => entry.slug === slug)
  if (!outline) return <NotFoundPage />
  const topic = topics?.find((entry) => entry.slug === slug)

  return (
    <div className="max-w-3xl">
      <PageHeader title={outline.title} subtitle={topic && <RichText text={topic.intro} />} />
      {failed ? (
        <p role="alert" className="text-bad">
          The lessons could not be loaded. Reload the page to try again.
        </p>
      ) : !topics ? (
        <Loading label="Loading the lessons…" />
      ) : !topic || topic.lessons.length === 0 ? (
        <p className="text-fg-muted">Coming soon.</p>
      ) : (
        <div className="space-y-10">
          <ol className="space-y-3">
            {topic.lessons.map((lesson) => (
              <li key={lesson.slug}>
                <Link to={`/grammar/topics/${topic.slug}/${lesson.slug}`} className={`${interactiveSurface} p-5`}>
                  <p className="font-display text-xl text-fg">{lesson.title}</p>
                </Link>
              </li>
            ))}
          </ol>
          <Section title="More practice">
            <MorePractice pack={pack} topic={topic.slug} />
          </Section>
        </div>
      )}
    </div>
  )
}
