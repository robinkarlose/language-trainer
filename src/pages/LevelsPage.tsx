import { useMemo } from 'react'
import { Link } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import ProgressBar from '../components/ProgressBar.tsx'
import { interactiveSurface } from '../components/ui.ts'
import { LEVELS, LEVEL_NAMES } from '../lib/sections.ts'
import { countStatuses } from '../lib/storage.ts'
import { useAppData, useLanguage, useWordList } from '../state/index.ts'

export default function LevelsPage() {
  const language = useLanguage()
  const list = useWordList()
  const data = useAppData()
  const counts = useMemo(() => LEVELS.map((level) => countStatuses(data, list.idsOf({ kind: 'level', level }))), [data, list])

  return (
    <>
      <PageHeader
        title="Official levels"
        subtitle={`The same ${language.wordCount.toLocaleString('en')} words grouped by CEFR level, from A1 (beginner) to C2 (proficient).`}
        back={{ to: '/', label: 'Home' }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {LEVELS.map((level, index) => {
          const levelCounts = counts[index]
          const total = levelCounts.new + levelCounts.learning + levelCounts.mastered + levelCounts.known
          return (
            <li key={level}>
              <Link to={`/levels/${level.toLowerCase()}`} className={`${interactiveSurface} h-full p-5`}>
                <p className="font-display text-4xl text-accent">{level}</p>
                <p className="mt-1 text-fg">{LEVEL_NAMES[level]}</p>
                <p className="mt-1 text-sm text-fg-muted tabular-nums">{total.toLocaleString('en')} words</p>
                <ProgressBar counts={levelCounts} className="mt-4" />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
