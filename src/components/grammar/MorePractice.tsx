/*
  "More practice": the exercises of a lesson or a whole topic, one link per kind (translate, fix
  the mistake, rewrite when there are any, listen and write when the browser has a voice for the
  language), each with what is due and new. Used by the lesson and topic pages; the Exercises
  page shows the same links for every topic.
*/
import { useMemo } from 'react'
import { Link } from 'react-router'
import { exerciseCounts, indexExercises, KIND_LABELS, type ExerciseCount } from '../../lib/grammar/exercises.ts'
import type { ExerciseRoundKind, GrammarPack } from '../../lib/grammar/types.ts'
import { useExercises, useTopics } from '../../lib/grammar/useGrammar.ts'
import { useVoiceName } from '../../lib/useVoice.ts'
import { store, useLanguage, useProgress } from '../../state/index.ts'
import { interactiveSurface } from '../ui.ts'

type ExerciseLinksProps = {
  /** The rounds' address without the kind: "/grammar/exercises/prepositions" */
  base: string
  counts: Record<ExerciseRoundKind, ExerciseCount>
  /** Whether the browser has a voice for the language (useVoiceName): without one there is nothing to dictate */
  canListen: boolean
}

/** One link per kind there is. Nothing when the scope has no exercises yet. */
export function ExerciseLinks({ base, counts, canListen }: ExerciseLinksProps) {
  const kinds = (['translate', 'fix', 'rewrite', 'listen'] as const).filter(
    (kind) => counts[kind].total > 0 && (kind !== 'listen' || canListen),
  )
  return (
    <ul className="grid gap-3 sm:grid-cols-2">
      {kinds.map((kind) => {
        const { total, due, fresh } = counts[kind]
        return (
          <li key={kind}>
            <Link to={`${base}/${kind}`} className={`${interactiveSurface} flex min-h-11 flex-col justify-center px-4 py-3`}>
              <span className="font-medium text-fg">
                {KIND_LABELS[kind]} <span className="text-fg-muted tabular-nums">· {total}</span>
                <span className="sr-only"> sentences,</span>
              </span>
              <span className="text-sm text-fg-muted tabular-nums">{kind === 'listen' ? 'Practice only' : `${due} due · ${fresh} new`}</span>
            </Link>
          </li>
        )
      })}
    </ul>
  )
}

type MorePracticeProps = {
  pack: GrammarPack
  topic: string
  /** Leave out for the whole topic */
  lesson?: string
}

export default function MorePractice({ pack, topic, lesson }: MorePracticeProps) {
  const language = useLanguage()
  const progress = useProgress()
  const canListen = useVoiceName(language.speechLang) !== undefined
  const { exercises, failed } = useExercises(pack)
  // The titles do not matter for counting.
  const { topics } = useTopics(pack)
  const index = useMemo(() => exercises && indexExercises(language.code, topics ?? [], exercises), [language, topics, exercises])
  const counts = useMemo(
    () => index && exerciseCounts(index, { topic, lesson }, progress, store.getToday()),
    [index, topic, lesson, progress],
  )

  if (failed) {
    return (
      <p role="alert" className="text-bad">
        The exercises could not be loaded. Reload the page to try again.
      </p>
    )
  }
  if (!counts) {
    return (
      <p role="status" className="text-fg-muted">
        Loading the exercises…
      </p>
    )
  }
  if (counts.translate.total + counts.fix.total + counts.rewrite.total === 0) return <p className="text-fg-muted">Coming soon.</p>
  return (
    <>
      <p className="-mt-1 mb-3 text-sm text-fg-muted">
        Whole sentences on {lesson ? 'this lesson' : 'this topic’s lessons'}. New translations are built from word tiles. What
        you answer comes back in your Daily Review, typed{canListen && '; listening is practice only'}.
      </p>
      <ExerciseLinks base={`/grammar/exercises/${topic}${lesson ? `/${lesson}` : ''}`} counts={counts} canListen={canListen} />
    </>
  )
}
