import type { StatusCounts } from '../lib/storage.ts'
import type { ItemStatus } from '../lib/types.ts'
import { STATUS_LABELS } from '../lib/words.ts'

/** Colour of each status, as a background (bars, dots) and as text (pills). */
const STATUS_COLOURS: Record<ItemStatus, { bg: string; text: string }> = {
  new: { bg: 'bg-line', text: 'text-fg-muted' },
  learning: { bg: 'bg-learning', text: 'text-learning' },
  review: { bg: 'bg-learning', text: 'text-learning' },
  mastered: { bg: 'bg-mastered', text: 'text-mastered' },
  known: { bg: 'bg-known', text: 'text-known' },
}

const describe = (counts: StatusCounts) =>
  `${counts.mastered} mastered, ${counts.learning} learning, ${counts.known} already known, ${counts.new} new`

/** A thin bar: mastered, learning and known words, with new words as the empty track (spec section 4.2). */
export default function ProgressBar({ counts, className = '' }: { counts: StatusCounts; className?: string }) {
  const total = counts.new + counts.learning + counts.mastered + counts.known
  const width = (count: number) => `${total ? (count / total) * 100 : 0}%`
  return (
    <div role="img" aria-label={describe(counts)} title={describe(counts)} className={`flex h-1.5 overflow-hidden rounded-full bg-line ${className}`}>
      <div className="bg-mastered" style={{ width: width(counts.mastered) }} />
      <div className="bg-learning" style={{ width: width(counts.learning) }} />
      <div className="bg-known" style={{ width: width(counts.known) }} />
    </div>
  )
}

/** The numbers behind a progress bar, with coloured dots. */
export function ProgressLegend({ counts, className = '' }: { counts: StatusCounts; className?: string }) {
  const items: { status: ItemStatus; label: string; count: number }[] = [
    { status: 'mastered', label: 'Mastered', count: counts.mastered },
    { status: 'learning', label: 'Learning', count: counts.learning },
    { status: 'known', label: 'Already known', count: counts.known },
    { status: 'new', label: 'New', count: counts.new },
  ]
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-sm text-fg-muted ${className}`}>
      {items.map((item) => (
        <li key={item.status} className="inline-flex items-center gap-1.5">
          <span className={`h-2 w-2 rounded-full ${STATUS_COLOURS[item.status].bg}`} aria-hidden="true" />
          {item.label} <span className="text-fg tabular-nums">{item.count}</span>
        </li>
      ))}
    </ul>
  )
}

/** A word's status in a word list. */
export function StatusPill({ status, className = '' }: { status: ItemStatus; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_COLOURS[status].text} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${STATUS_COLOURS[status].bg}`} aria-hidden="true" />
      {STATUS_LABELS[status]}
    </span>
  )
}
