/** Shown while the word list loads (the first visit to a page that needs it). */
export default function Loading({ label = 'Loading the words…' }: { label?: string }) {
  return (
    <p role="status" className="py-20 text-center text-fg-muted">
      {label}
    </p>
  )
}
