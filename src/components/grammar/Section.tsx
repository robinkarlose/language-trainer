import { useId, type ReactNode } from 'react'

/** A titled block of a grammar page. */
export default function Section({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  const id = useId()
  return (
    <section aria-labelledby={id} className={className}>
      <h2 id={id} className="mb-3 text-sm font-semibold tracking-widest text-fg-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  )
}
