import { Link, useParams } from 'react-router'
import Examples from '../../components/grammar/Examples.tsx'
import GrammarTableView from '../../components/grammar/GrammarTableView.tsx'
import LessonQuiz from '../../components/grammar/LessonQuiz.tsx'
import MorePractice from '../../components/grammar/MorePractice.tsx'
import RichText from '../../components/grammar/RichText.tsx'
import Section from '../../components/grammar/Section.tsx'
import Loading from '../../components/Loading.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonSecondary, surface } from '../../components/ui.ts'
import { lessonItemId } from '../../languages/codes.ts'
import { useGrammar, useTopics } from '../../lib/grammar/useGrammar.ts'
import { useLanguage } from '../../state/index.ts'
import NotFoundPage from '../NotFoundPage.tsx'

export default function LessonPage() {
  const { topic: topicSlug, lesson: lessonSlug } = useParams()
  const pack = useGrammar()
  const language = useLanguage()
  const { topics, failed } = useTopics(pack)
  if (failed) {
    return (
      <p role="alert" className="text-bad">
        The lessons could not be loaded. Reload the page to try again.
      </p>
    )
  }
  if (!topics) return <Loading label="Loading the lessons…" />

  const topic = topics.find((entry) => entry.slug === topicSlug)
  const index = topic?.lessons.findIndex((entry) => entry.slug === lessonSlug) ?? -1
  const lesson = topic?.lessons[index]
  if (!topic || !lesson) return <NotFoundPage />

  // The next lesson of this topic, or the first of the next written one.
  const following = topics.slice(topics.indexOf(topic) + 1).find((entry) => entry.lessons.length > 0)
  const nextTopic = topic.lessons[index + 1] ? topic : following
  const nextLesson = topic.lessons[index + 1] ?? following?.lessons[0]
  const next = nextTopic && nextLesson ? { to: `/grammar/topics/${nextTopic.slug}/${nextLesson.slug}`, title: nextLesson.title } : undefined

  return (
    <article key={`${topic.slug}/${lesson.slug}`} className="max-w-3xl space-y-10">
      <div>
        <PageHeader title={lesson.title} back={{ to: `/grammar/topics/${topic.slug}`, label: topic.title }} />
        <p className="-mt-4 text-lg text-fg">
          <RichText text={lesson.answer} />
        </p>
      </div>

      <Section title="The rule">
        <ul className="list-disc space-y-2 pl-5 text-fg marker:text-accent">
          {lesson.points.map((point) => (
            <li key={point}>
              <RichText text={point} />
            </li>
          ))}
        </ul>
        {lesson.table && (
          <div className="mt-4">
            <GrammarTableView table={lesson.table} />
          </div>
        )}
      </Section>

      <Section title="Examples">
        <Examples examples={lesson.examples} />
      </Section>

      <Section title="Common mistake">
        <div className={`${surface} space-y-2 p-5`}>
          <p lang={language.code} className="text-lg text-fg-muted">
            <span className="sr-only">Wrong: </span>
            <span aria-hidden="true" className="mr-2 text-bad">✗</span>
            <s className="decoration-bad">{lesson.mistake.wrong}</s>
          </p>
          <p lang={language.code} className="text-lg text-fg">
            <span className="sr-only">Right: </span>
            <span aria-hidden="true" className="mr-2 text-good">✓</span>
            <RichText text={lesson.mistake.right} />
          </p>
          <p className="text-fg-muted">
            <RichText text={lesson.mistake.why} />
          </p>
        </div>
      </Section>

      <Section title="Quick practice">
        <p className="-mt-1 mb-3 text-sm text-fg-muted">Questions you answer come back in your Daily Review.</p>
        <LessonQuiz
          questions={lesson.questions}
          itemId={(question) => lessonItemId(language.code, topic.slug, lesson.slug, question.prompt)}
          next={next}
        />
      </Section>

      <Section title="More practice">
        <MorePractice pack={pack} topic={topic.slug} lesson={lesson.slug} />
      </Section>

      {next && (
        <nav aria-label="Lessons" className="flex justify-end border-t border-line pt-5">
          <Link to={next.to} rel="next" className={buttonSecondary}>
            Next lesson: {next.title}
          </Link>
        </nav>
      )}
    </article>
  )
}
