import { Link } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import { interactiveSurface } from '../components/ui.ts'
import { RANK_SECTION_SIZE, rankSections } from '../lib/sections.ts'
import { useLanguage } from '../state/index.ts'

export default function GeneralPage() {
  const language = useLanguage()

  return (
    <>
      <PageHeader
        title="General"
        subtitle={`All ${language.wordCount.toLocaleString('en')} words ranked by ${language.rankedBy}, in sections of ${RANK_SECTION_SIZE}.`}
        back={{ to: '/', label: 'Home' }}
      />
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {rankSections(language.wordCount).map((section) => (
          <li key={section.number}>
            <Link to={`/general/${section.number}`} className={`${interactiveSurface} h-full p-4`}>
              <p className="text-xs text-fg-muted">Section {section.number}</p>
              <p className="mt-1 font-display text-xl text-fg sm:text-2xl">{section.label}</p>
              <p className="mt-1 text-sm text-fg-muted">{section.lastRank - section.firstRank + 1} words</p>
              {/* Progress bar: new / learning / mastered / known, filled in by step 5. */}
              <div className="mt-4 h-1.5 rounded-full bg-line" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
