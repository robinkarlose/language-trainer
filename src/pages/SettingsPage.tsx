import ComingSoon from '../components/ComingSoon.tsx'
import PageHeader from '../components/PageHeader.tsx'

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Settings" back={{ to: '/', label: 'Home' }} />
      <ComingSoon step="step 10">
        <p>
          Audio auto-play, your daily goal, the daily review limit, background photo opacity, and
          backing up your progress (export and import).
        </p>
      </ComingSoon>
    </>
  )
}
