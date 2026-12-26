/*
  "Build the sentence": tap the words in order; tap a placed word to take it back. The words
  left keep their places (a gap stays where a word was taken), so the eye does not have to
  search again. Every word is a button, so Tab and Enter work too, and the focus moves on to
  the next word left (then Check) as words are placed, instead of falling to the page.
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { sentenceTiles } from '../../lib/grammar/tiles.ts'
import { useLanguage } from '../../state/index.ts'
import { buttonPrimary } from '../ui.ts'

type TileAnswerProps = {
  /** Already shuffled */
  tiles: readonly string[]
  /** The model answer, for the test driver */
  answer: string
  state: 'idle' | 'right' | 'wrong'
  /** The placed tiles, joined with spaces */
  onAnswer: (response: string) => void
}

const tileClass =
  'inline-flex min-h-12 items-center rounded-xl border px-3.5 py-2 text-lg leading-snug text-fg transition-colors'

export default function TileAnswer({ tiles, answer, state, onAnswer }: TileAnswerProps) {
  const language = useLanguage()
  const [placed, setPlaced] = useState<number[]>([])
  const [message, setMessage] = useState('')
  const buttons = useRef(new Map<string, HTMLElement>())
  const focusNext = useRef<string | null>(null)
  const answered = state !== 'idle'
  const sentence = placed.map((index) => tiles[index]).join(' ')

  // For scripts/dev/check-pages.mjs: development builds show the right order to the test driver.
  useEffect(() => {
    if (import.meta.env.DEV) (window as Window & { __quizTiles?: string[] }).__quizTiles = sentenceTiles(answer)
  }, [answer])

  // The button a tap made disappear hands the focus on.
  useLayoutEffect(() => {
    if (focusNext.current === null) return
    buttons.current.get(focusNext.current)?.focus()
    focusNext.current = null
  })

  const register = (key: string) => (element: HTMLElement | null) => {
    if (element) buttons.current.set(key, element)
    else buttons.current.delete(key)
  }

  function place(index: number) {
    const next = [...placed, index]
    setPlaced(next)
    setMessage('')
    const left = tiles.map((_, tile) => tile).filter((tile) => !next.includes(tile))
    const after = left.find((tile) => tile > index) ?? left.findLast((tile) => tile < index)
    focusNext.current = after === undefined ? 'check' : `pool-${after}`
  }

  function takeBack(position: number) {
    const next = placed.filter((_, at) => at !== position)
    setPlaced(next)
    setMessage('')
    focusNext.current = next.length === 0 ? `pool-${placed[position]}` : `placed-${next[Math.min(position, next.length - 1)]}`
  }

  function check() {
    if (placed.length < tiles.length) setMessage('Use every word, then check.')
    else onAnswer(sentence)
  }

  return (
    <div>
      <div
        role="group"
        aria-label="Your sentence"
        className={`flex min-h-16 flex-wrap items-center gap-2 rounded-xl border p-2 ${
          state === 'right' ? 'border-good' : state === 'wrong' ? 'border-bad' : 'border-dashed border-line-strong'
        }`}
      >
        {placed.length === 0 && <p className="px-2 text-fg-muted">Tap the words in order.</p>}
        {placed.map((index, position) => (
          <button
            key={index}
            ref={register(`placed-${index}`)}
            type="button"
            disabled={answered}
            onClick={() => takeBack(position)}
            className={`${tileClass} cursor-pointer border-line bg-panel-raised hover:border-accent/60 disabled:cursor-default disabled:hover:border-line`}
          >
            <span className="sr-only">Take back </span>
            <span lang={language.code}>{tiles[index]}</span>
          </button>
        ))}
      </div>

      {!answered && (
        <>
          <div role="group" aria-label="Words" className="mt-4 flex flex-wrap gap-2">
            {tiles.map((tile, index) =>
              placed.includes(index) ? (
                // The word's place, kept empty and hidden from screen readers
                <span key={index} aria-hidden="true" className={`${tileClass} invisible border-transparent`}>
                  {tile}
                </span>
              ) : (
                <button
                  key={index}
                  ref={register(`pool-${index}`)}
                  type="button"
                  onClick={() => place(index)}
                  lang={language.code}
                  className={`${tileClass} cursor-pointer border-line-strong bg-panel hover:border-accent`}
                >
                  {tile}
                </button>
              ),
            )}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button ref={register('check')} type="button" onClick={check} className={buttonPrimary}>
              Check
            </button>
            <p className="text-sm text-fg-muted">{message}</p>
          </div>
        </>
      )}
      {/* What has been put together so far, for screen readers. */}
      <p className="sr-only" aria-live="polite">
        {!answered && (message || (placed.length > 0 && <span lang={language.code}>{sentence}</span>))}
      </p>
    </div>
  )
}
