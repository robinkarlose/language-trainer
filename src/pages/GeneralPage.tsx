import { useMemo } from 'react'
import { Link } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import ProgressBar from '../components/ProgressBar.tsx'
import { interactiveSurface } from '../components/ui.ts'
import { RANK_SECTION_SIZE, rankSections } from '../lib/sections.ts'
import { countStatuses } from '../lib/storage.ts'
import { useAppData, useLanguage, useWordList } from '../state/index.ts'

export default function GeneralPage() {
  const language = useLanguage()
  const list = useWordList()
  const data = useAppData()
  const sections = rankSections(language.wordCount)
  const counts = useMemo(
    () => sections.map((section) => countStatuses(data, list.idsOf({ kind: 'rank', section }))),
    [data, list, sections],
  )

  return (
    <>
      <PageHeader
        title="General"
        subtitle={`All ${language.wordCount.toLocaleString('en')} words ranked by ${language.rankedBy}, in sections of ${RANK_SECTION_SIZE}.`}
        back={{ to: '/', label: 'Home' }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {sections.map((section, index) => {
          const sectionCounts = counts[index]
          const total = sectionCounts.new + sectionCounts.learning + sectionCounts.mastered + sectionCounts.known
          const started = total - sectionCounts.new
          return (
            <li key={section.number}>
              <Link to={`/general/${section.number}`} className={`${interactiveSurface} h-full p-4`}>
                <p className="text-xs text-fg-muted">Section {section.number}</p>
                <p className="mt-1 font-display text-xl text-fg sm:text-2xl">{section.label}</p>
                <p className="mt-1 text-sm text-fg-muted">
                  {started > 0 ? `${started} of ${total} started` : `${total} words`}
                </p>
                <ProgressBar counts={sectionCounts} className="mt-4" />
              </Link>
            </li>
          )
        })}
      </ul>
    </>
  )
}
