import ComingSoon from '../components/ComingSoon.tsx'
import PageHeader from '../components/PageHeader.tsx'

export default function ReviewPage() {
  return (
    <>
      <PageHeader title="Daily review" back={{ to: '/', label: 'Home' }} />
      <ComingSoon step="step 9">
        <p>
          Every word that is due comes back here, from all sections, oldest first, up to 50 a day by
          default.
        </p>
        <p>Your tricky words and your streak will be here too.</p>
      </ComingSoon>
    </>
  )
}
