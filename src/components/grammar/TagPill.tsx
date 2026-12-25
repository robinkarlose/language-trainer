import type { TenseTag } from '../../lib/grammar/types.ts'

const TAGS: Record<TenseTag, { label: string; className: string }> = {
  everyday: { label: 'Everyday', className: 'border-learning/40 text-learning' },
  formal: { label: 'Formal', className: 'border-masc/40 text-masc' },
  literary: { label: 'Literary', className: 'border-fem/40 text-fem' },
}

export default function TagPill({ tag }: { tag: TenseTag }) {
  return (
    <span className={`inline-block shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium ${TAGS[tag].className}`}>
      {/* Next to a tense name in a button or link, screen readers would run the two together ("Passé simpleLiterary"). */}
      <span className="sr-only">, </span>
      {TAGS[tag].label}
    </span>
  )
}
