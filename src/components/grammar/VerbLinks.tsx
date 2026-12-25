import { Link } from 'react-router'
import type { VerbInfo } from '../../lib/grammar/types.ts'
import { useLanguage } from '../../state/index.ts'

/** Verbs as links to their pages, each with its meaning. */
export default function VerbLinks({ verbs }: { verbs: readonly VerbInfo[] }) {
  const language = useLanguage()
  return (
    <ul className="flex flex-wrap gap-2">
      {verbs.map((verb) => (
        <li key={verb.id}>
          <Link
            to={`/grammar/verbs/${verb.id}`}
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-panel px-4 text-fg transition-colors hover:border-accent/60"
          >
            <span lang={language.code}>{verb.infinitive}</span>
            <span className="ml-2 text-sm text-fg-muted">{verb.meaning}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}
