import { Link } from 'react-router'
import { useDocumentTitle } from '../lib/useDocumentTitle.ts'

type PageHeaderProps = {
  title: string
  subtitle?: string
  /** Optional "back" link shown above the title. */
  back?: { to: string; label: string }
}

export default function PageHeader({ title, subtitle, back }: PageHeaderProps) {
  useDocumentTitle(title)

  return (
    <header className="mb-8 sm:mb-10">
      {back && (
        <Link
          to={back.to}
          className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
        >
          <span aria-hidden="true">←</span>
          {back.label}
        </Link>
      )}
      <h1 className="font-display text-3xl leading-tight text-fg sm:text-4xl">{title}</h1>
      {subtitle && <p className="mt-2 max-w-2xl text-fg-muted">{subtitle}</p>}
    </header>
  )
}
