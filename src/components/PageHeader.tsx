import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.ts'

type PageHeaderProps = {
  title: string
  /** The title's language when it is not English (a tense or a verb), for screen readers. */
  titleLang?: string
  subtitle?: ReactNode
  /** Optional "back" link shown above the title. */
  back?: { to: string; label: string }
  /** Smaller, for study and quiz screens, so the card fits on a phone screen. */
  compact?: boolean
}

export default function PageHeader({ title, titleLang, subtitle, back, compact = false }: PageHeaderProps) {
  useDocumentTitle(title)

  return (
    <header className={compact ? 'mb-4 sm:mb-6' : 'mb-8 sm:mb-10'}>
      {back && (
        <Link
          to={back.to}
          className={`${compact ? '' : 'mb-2'} inline-flex min-h-11 items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg`}
        >
          <span aria-hidden="true">←</span>
          {back.label}
        </Link>
      )}
      {/* tabIndex -1: a new page gives its heading the focus (see Layout). */}
      <h1 tabIndex={-1} lang={titleLang} className={`font-display leading-tight text-fg ${compact ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl'}`}>
        {title}
      </h1>
      {subtitle && <p className={`max-w-2xl text-fg-muted ${compact ? 'mt-1 text-sm' : 'mt-2'}`}>{subtitle}</p>}
    </header>
  )
}
