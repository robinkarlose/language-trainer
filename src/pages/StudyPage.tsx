import ComingSoon from '../components/ComingSoon.tsx'
import PageHeader from '../components/PageHeader.tsx'

export default function StudyPage() {
  return (
    <>
      <PageHeader title="Study" subtitle="One round is 10 new words." back={{ to: '/', label: 'Home' }} />
      <ComingSoon step="step 7">
        <p>
          First you read all 10 words on one screen: meanings, common phrases, an example sentence and
          audio. Then you go through them as flashcards, then take a short quiz.
        </p>
      </ComingSoon>
    </>
  )
}
