import { Link } from 'react-router'
import type { VerbInfo } from '../../lib/grammar/types.ts'
import { useLanguage } from '../../state/index.ts'

/** Verbs as links to their pages. */
export default function VerbLinks({ verbs }: { verbs: readonly VerbInfo[] }) {
  const language = useLanguage()
  return (
    <ul className="flex flex-wrap gap-2">
      {verbs.map((verb) => (
        <li key={verb.id}>
          <Link
            to={`/grammar/verbs/${verb.id}`}
            lang={language.code}
            title={verb.meaning}
            className="inline-flex min-h-11 items-center rounded-xl border border-line bg-panel px-4 text-fg transition-colors hover:border-accent/60"
          >
            {verb.infinitive}
          </Link>
        </li>
      ))}
    </ul>
  )
}
