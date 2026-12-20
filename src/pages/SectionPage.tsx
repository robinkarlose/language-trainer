import { Link, useParams } from 'react-router'
import ComingSoon from '../components/ComingSoon.tsx'
import PageHeader from '../components/PageHeader.tsx'
import { buttonPrimary, buttonSecondary } from '../components/ui.ts'
import { LEVEL_NAMES, findLevel, findRankSection, rankSections } from '../lib/sections.ts'
import { useLanguage } from '../state/index.ts'
import NotFoundPage from './NotFoundPage.tsx'

type SectionPageProps = {
  /** "rank" for a General section (/general/3), "level" for a CEFR level (/levels/b1). */
  kind: 'rank' | 'level'
}

type Heading = {
  title: string
  subtitle: string
  back: { to: string; label: string }
}

export default function SectionPage({ kind }: SectionPageProps) {
  const { sectionNumber, level } = useParams()
  const { wordCount } = useLanguage()
  const heading = kind === 'rank' ? rankHeading(sectionNumber, wordCount) : levelHeading(level)

  if (!heading) return <NotFoundPage />

  return (
    <>
      <PageHeader title={heading.title} subtitle={heading.subtitle} back={heading.back} />

      <div className="flex flex-col gap-3 sm:flex-row">
        <Link to="/study" className={buttonPrimary}>
          Learn next 10
        </Link>
        <Link to="/review" className={buttonSecondary}>
          Review this section
        </Link>
        <Link to="/quiz" className={buttonSecondary}>
          Quiz me on this section
        </Link>
      </div>

      <div className="mt-8">
        <ComingSoon step="step 6">
          <p>
            The full word list for this section goes here, searchable, with audio, a Phrases tab and an
            “I already know these” mode for clearing words you know.
          </p>
        </ComingSoon>
      </div>
    </>
  )
}

function rankHeading(param: string | undefined, wordCount: number): Heading | undefined {
  const section = findRankSection(param, wordCount)
  if (!section) return undefined
  return {
    title: `Words ${section.label}`,
    subtitle: `Section ${section.number} of ${rankSections(wordCount).length}, in frequency order.`,
    back: { to: '/general', label: 'General' },
  }
}

function levelHeading(param: string | undefined): Heading | undefined {
  const level = findLevel(param)
  if (!level) return undefined
  return {
    title: `Level ${level}`,
    subtitle: `${LEVEL_NAMES[level]}. Words at this CEFR level, most common first.`,
    back: { to: '/levels', label: 'Official levels' },
  }
}
