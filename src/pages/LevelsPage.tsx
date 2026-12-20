import { Link } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import { interactiveSurface } from '../components/ui.ts'
import { LEVELS, LEVEL_NAMES } from '../lib/sections.ts'

export default function LevelsPage() {
  return (
    <>
      <PageHeader
        title="Official levels"
        subtitle="The same 5,000 words grouped by CEFR level, from A1 (beginner) to C2 (proficient)."
        back={{ to: '/', label: 'Home' }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LEVELS.map((level) => (
          <li key={level}>
            <Link to={`/levels/${level.toLowerCase()}`} className={`${interactiveSurface} h-full p-5`}>
              <p className="font-display text-4xl text-accent">{level}</p>
              <p className="mt-1 text-fg">{LEVEL_NAMES[level]}</p>
              {/* Word count and progress bar arrive with the word data (step 5). */}
              <div className="mt-4 h-1.5 rounded-full bg-line" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
