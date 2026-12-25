import type { ReactNode } from 'react'

/**
 * A titled block of a grammar page. Its heading is what screen readers navigate by: unnamed, the
 * section is no landmark (a page of a dozen named regions is noise).
 */
export default function Section({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="mb-3 text-sm font-semibold tracking-widest text-fg-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  )
}
