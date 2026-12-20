import { Link, isRouteErrorResponse, useRouteError } from 'react-router'
import { buttonPrimary } from '../components/ui.ts'
import { useDocumentTitle } from '../lib/useDocumentTitle.ts'

/** Shown instead of the whole app if a page crashes. */
export default function RouteErrorPage() {
  const error = useRouteError()
  useDocumentTitle('Something went wrong')

  const message = isRouteErrorResponse(error)
    ? `${error.status} ${error.statusText}`
    : error instanceof Error
      ? error.message
      : 'Unknown error'

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <h1 className="font-display text-3xl text-fg">Something went wrong</h1>
      <p className="mt-3 text-fg-muted">{message}</p>
      <Link to="/" className={`${buttonPrimary} mt-6`}>
        Back to Home
      </Link>
    </main>
  )
}
