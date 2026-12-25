import { buttonSecondary } from './ui.ts'

/**
 * Shown while the word list loads (the first visit to a page that needs it), or whatever else a
 * page waits for. The footer is hidden meanwhile (index.css), so it does not jump down when the page comes.
 */
export default function Loading({ label = 'Loading the words…' }: { label?: string }) {
  return (
    <p role="status" data-loading className="py-20 text-center text-fg-muted">
      {label}
    </p>
  )
}

/** Shown when a file could not be loaded (no connection, say), with a button to try again. */
export function LoadFailed({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <div role="alert" className="py-12 text-center">
      <p className="text-fg-muted">{what} could not be loaded. Check the connection and try again.</p>
      <button type="button" onClick={onRetry} className={`${buttonSecondary} mt-4`}>
        Try again
      </button>
    </div>
  )
}
