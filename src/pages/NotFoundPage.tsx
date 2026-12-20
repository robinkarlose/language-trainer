import { Link } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import { buttonPrimary } from '../components/ui.ts'

export default function NotFoundPage() {
  return (
    <>
      <PageHeader title="Page not found" subtitle="There is no page at this address." />
      <Link to="/" className={buttonPrimary}>
        Go to Home
      </Link>
    </>
  )
}
