/*
  The end of a quiz (spec section 5, step 4): the first-try score and the words that were missed,
  each of which opens to be studied again, then the missed conjugations and grammar items.
  The caller passes the buttons (Next 10, Back...). The score takes the focus, since the last
  question and its Continue button are gone.
*/
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { MissedConjugation, MissedGrammar } from '../../lib/grammar/types.ts'
import { firstTryScore, missedWordIds, type QuizSession } from '../../lib/quiz/session.ts'
import type { WordEntry } from '../../lib/types.ts'
import { spokenText } from '../../lib/words.ts'
import { useLanguage } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import { surface } from '../ui.ts'
import { LazyWordDetails } from '../WordDetails.tsx'
import WordName from '../WordName.tsx'

type QuizResultsProps = {
  session: QuizSession
  wordsById: ReadonlyMap<string, WordEntry>
  /** The quiz's conjugations by item id, to list the missed ones. */
  conjugations?: ReadonlyMap<string, MissedConjugation>
  /** The quiz's lesson questions and drill sentences by item id. */
  grammar?: ReadonlyMap<string, MissedGrammar>
  children: ReactNode
}

function verdict(share: number): string {
  if (share === 1) return 'Perfect!'
  if (share >= 0.8) return 'Great work.'
  if (share >= 0.5) return 'Good effort.'
  return 'These will come back soon, so you can try again.'
}

export default function QuizResults({ session, wordsById, conjugations, grammar, children }: QuizResultsProps) {
  const language = useLanguage()
  const [openId, setOpenId] = useState<string | null>(null)
  const scoreRef = useRef<HTMLDivElement>(null)
  useEffect(() => scoreRef.current?.focus(), [])
  const score = firstTryScore(session)
  const total = session.total
  const missedIds = missedWordIds(session)
  const missed = missedIds.flatMap((id) => wordsById.get(id) ?? [])
  const missedForms = missedIds.flatMap((id) => {
    const entry = conjugations?.get(id)
    return entry ? [{ id, ...entry }] : []
  })

  const missedGrammar = missedIds.flatMap((id) => {
    const entry = grammar?.get(id)
    return entry ? [{ id, ...entry }] : []
  })

  return (
    <div className="mx-auto max-w-2xl space-y-8">
      <div ref={scoreRef} tabIndex={-1} className={`${surface} p-6 text-center sm:p-8`}>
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
                      className="min-w-0 flex-1 cursor-pointer rounded-lg py-3 text-left focus-visible:-outline-offset-2"
                    >
                      <WordName word={word} className="text-lg text-fg" />
                      <span className="block truncate text-sm text-fg-muted">{word.meanings[0]}</span>
                    </button>
                    <SpeakButton text={spokenText(word)} />
                  </div>
                  {isOpen && (
                    <div className="border-t border-line/50 px-4 pt-3 pb-5">
                      <LazyWordDetails word={word} />
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {missedForms.length > 0 && (
        <section aria-labelledby="missed-conjugations-heading">
          <h2 id="missed-conjugations-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
            Conjugations to look at again ({missedForms.length})
          </h2>
          <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
            {missedForms.map((entry) => (
              <li key={entry.id} className="flex items-center gap-1 pr-1 pl-4">
                <Link to={entry.to} className="min-w-0 flex-1 rounded-lg py-3 focus-visible:-outline-offset-2">
                  <span lang={language.code} className="block text-lg text-fg">
                    {entry.form}
                  </span>
                  <span lang={language.code} className="block text-sm text-fg-muted">
                    {entry.verb} · {entry.tense}
                  </span>
                </Link>
                <SpeakButton text={entry.form} />
              </li>
            ))}
          </ul>
        </section>
      )}

      {missedGrammar.length > 0 && (
        <section aria-labelledby="missed-grammar-heading">
          <h2 id="missed-grammar-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
            Grammar to look at again ({missedGrammar.length})
          </h2>
          <ul className="mt-3 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
            {missedGrammar.map((entry) => (
              <li key={entry.id}>
                <Link to={entry.to} className="block px-4 py-3 focus-visible:-outline-offset-2">
                  <span lang={language.code} className="block text-lg text-fg">
                    {entry.text}
                  </span>
                  <span className="block text-sm text-fg-muted">{entry.detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">{children}</div>
    </div>
  )
}
