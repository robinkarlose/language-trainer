import ComingSoon from '../components/ComingSoon.tsx'
import PageHeader from '../components/PageHeader.tsx'

export default function QuizPage() {
  return (
    <>
      <PageHeader title="Quiz" back={{ to: '/', label: 'Home' }} />
      <ComingSoon step="steps 7 and 8">
        <p>
          10 to 15 mixed questions on the words you just studied: multiple choice both ways, typing the
          word, filling in the blank, completing a phrase and listening.
        </p>
        <p>Anything you miss comes back at the end until you get it right.</p>
      </ComingSoon>
    </>
  )
}
