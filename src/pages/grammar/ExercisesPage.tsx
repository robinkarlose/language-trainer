/*
  Every topic's exercises (written after the spec): a mixed round of whatever is due and new,
  then each topic with its links per kind, grouped like the topics ("Toward C1" last).
*/
import { useMemo } from 'react'
import { Link } from 'react-router'
import Section from '../../components/grammar/Section.tsx'
import { ExerciseLinks } from '../../components/grammar/MorePractice.tsx'
import Loading from '../../components/Loading.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonPrimary, surface } from '../../components/ui.ts'
import { drillCounts } from '../../lib/grammar/drills.ts'
import { exerciseCounts, indexExercises } from '../../lib/grammar/exercises.ts'
import { useExercises, useGrammar, useTopics } from '../../lib/grammar/useGrammar.ts'
import { useVoiceName } from '../../lib/useVoice.ts'
import { store, useLanguage, useProgress } from '../../state/index.ts'

export default function ExercisesPage() {
  const pack = useGrammar()
  const language = useLanguage()
  const progress = useProgress()
  const canListen = useVoiceName(language.speechLang) !== undefined
  const { topics, failed: topicsFailed } = useTopics(pack)
  const { exercises, failed } = useExercises(pack)
  const index = useMemo(
    () => topics && exercises && indexExercises(language.code, topics, exercises),
    [language, topics, exercises],
  )
  const today = store.getToday()
  const all = useMemo(() => index && drillCounts([...index.keys()], progress, today), [index, progress, today])

  return (
    <div className="max-w-3xl">
      <PageHeader
        title="Exercises"
        subtitle="Whole sentences for every lesson: translate from English, fix the mistake, rewrite, and listen and write."
      />
      {failed || topicsFailed ? (
        <p role="alert" className="text-bad">
          The exercises could not be loaded. Reload the page to try again.
        </p>
      ) : !index || !all ? (
        <Loading label="Loading the exercises…" />
      ) : (
        <div className="space-y-10">
          <div className={`${surface} p-6`}>
            <h2 className="font-display text-2xl text-fg">Mixed round</h2>
            <p className="mt-1 text-fg-muted tabular-nums">
              {all.due} due · {all.fresh} new, from every topic
            </p>
            <p className="mt-1 text-sm text-fg-muted">What is due first, then new exercises, starting with the lessons you have studied.</p>
            <Link to="/grammar/exercises/mixed" className={`${buttonPrimary} mt-4`}>
              Start a mixed round
            </Link>
          </div>

          {[
            { title: 'Grammar topics', outlines: pack.topicOutline.filter((outline) => !outline.level) },
            { title: 'Toward C1', outlines: pack.topicOutline.filter((outline) => outline.level === 'c1') },
          ].map(({ title, outlines }) => (
            <Section key={title} title={title}>
              <ul className="space-y-3">
                {outlines.map((outline) => {
                  const counts = exerciseCounts(index, { topic: outline.slug }, progress, today)
                  const written = counts.translate.total + counts.fix.total + counts.rewrite.total > 0
                  return (
                    <li key={outline.slug} className={`${surface} p-5`}>
                      <h3 className="font-display text-xl">
                        <Link to={`/grammar/topics/${outline.slug}`} className="text-fg hover:text-accent">
                          {outline.title}
                        </Link>
                      </h3>
                      {written ? (
                        <div className="mt-3">
                          <ExerciseLinks base={`/grammar/exercises/${outline.slug}`} counts={counts} canListen={canListen} />
                        </div>
                      ) : (
                        <p className="mt-1 text-sm text-fg-muted">Coming soon.</p>
                      )}
                    </li>
                  )
                })}
              </ul>
            </Section>
          ))}
        </div>
      )}
    </div>
  )
}
