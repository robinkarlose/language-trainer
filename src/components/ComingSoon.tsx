import type { ReactNode } from 'react'

type ComingSoonProps = {
  /** Which build step adds this, for example "step 6". */
  step: string
  children: ReactNode
}

/** A clearly marked placeholder for parts of the app that are not built yet. */
export default function ComingSoon({ step, children }: ComingSoonProps) {
  return (
    <section className="rounded-2xl border border-dashed border-line bg-panel/50 p-5 sm:p-6">
      <p className="text-xs font-semibold tracking-widest text-accent uppercase">Coming in {step}</p>
      <div className="mt-2 max-w-2xl space-y-2 text-fg-muted">{children}</div>
    </section>
  )
}
