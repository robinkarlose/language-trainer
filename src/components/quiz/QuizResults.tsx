/*
  The end of a quiz (spec section 5, step 4): the first-try score and the words that were missed,
  each of which opens to be studied again. The caller passes the buttons (Next 10, Back...).
*/
import { useState, type ReactNode } from 'react'
import { firstTryScore, missedWordIds, type QuizSession } from '../../lib/quiz/session.ts'
import type { Word } from '../../lib/types.ts'
import { spokenText } from '../../lib/words.ts'
import SpeakButton from '../SpeakButton.tsx'
import { surface } from '../ui.ts'
import WordDetails from '../WordDetails.tsx'
import WordName from '../WordName.tsx'

type QuizResultsProps = {
  session: QuizSession
  wordsById: ReadonlyMap<string, Word>
  children: ReactNode
}

function verdict(share: number): string {
  if (share === 1) return 'Perfect!'
  if (share >= 0.8) return 'Great work.'
  if (share >= 0.5) return 'Good effort.'
  return 'These will come back soon, so you can try again.'
}

export default function QuizResults({ session, wordsById, children }: QuizResultsProps) {
  const [openId, setOpenId] = useState<string | null>(null)
  const score = firstTryScore(session)
  const total = session.total
  const missed = missedWordIds(session).flatMap((id) => wordsById.get(id) ?? [])

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div className={`${surface} p-6 text-center sm:p-8`}>
        <p className="text-xs font-semibold tracking-widest text-accent uppercase">Results</p>
        <p className="mt-3 font-display text-5xl text-fg tabular-nums">
          {score} <span className="text-fg-muted">/ {total}</span>
        </p>
        <p className="mt-2 text-fg-muted">Right on the first try. {verdict(total ? score / total : 1)}</p>
      </div>

      {missed.length > 0 && (
        <section aria-labelledby="missed-heading">
          <h2 id="missed-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
            Words to look at again ({missed.length})
          </h2>
          <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
            {missed.map((word) => {
              const isOpen = openId === word.id
              return (
                <li key={word.id}>
                  <div className="flex items-center gap-1 pr-1 pl-4">
                    <button
                      type="button"
                      onClick={() => setOpenId(isOpen ? null : word.id)}
                      aria-expanded={isOpen}
                      className="min-w-0 flex-1 cursor-pointer py-3 text-left"
                    >
                      <WordName word={word} className="text-lg text-fg" />
                      <span className="block truncate text-sm text-fg-muted">{word.meanings[0]}</span>
                    </button>
                    <SpeakButton text={spokenText(word)} />
                  </div>
                  {isOpen && (
                    <div className="border-t border-line/50 px-4 pt-3 pb-5">
                      <WordDetails word={word} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">{children}</div>
    </div>
  )
}
