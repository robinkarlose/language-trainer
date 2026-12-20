/*
  Quick sort (spec section 4.5): the section's new words one at a time, "Know it" or "Don't know",
  to clear familiar words fast. Know it marks the word as known; Undo takes that back.
*/
import { useCallback, useEffect, useState } from 'react'
import { speak } from '../../lib/speech.ts'
import type { Word } from '../../lib/types.ts'
import { spokenText, statusOf } from '../../lib/words.ts'
import { markKnown, unmarkKnown, useLanguage, useProgress, useSettings } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../ui.ts'
import { Meanings } from '../WordDetails.tsx'
import WordName from '../WordName.tsx'

type Decision = { id: string; knew: boolean }

const kbd = 'rounded border border-current/30 px-1.5 text-xs opacity-70'

export default function QuickSort({ words, onDone }: { words: readonly Word[]; onDone: () => void }) {
  const progress = useProgress()
  const language = useLanguage()
  const { audioAutoplay } = useSettings()
  // The new words when quick sort started; the list doesn't change while sorting.
  const [queue] = useState(() => words.filter((word) => statusOf(progress[word.id]) === 'new'))
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [revealed, setRevealed] = useState(false)
  const word = queue[decisions.length]

  const decide = useCallback(
    (knew: boolean) => {
      if (!word) return
      if (knew) markKnown([word.id])
      setDecisions((current) => [...current, { id: word.id, knew }])
      setRevealed(false)
    },
    [word],
  )

  const undo = useCallback(() => {
    const last = decisions.at(-1)
    if (!last) return
    if (last.knew) unmarkKnown([last.id])
    setDecisions((current) => current.slice(0, -1))
    setRevealed(false)
  }, [decisions])

  useEffect(() => {
    if (word && audioAutoplay) speak(spokenText(word), language.speechLang)
  }, [word, audioAutoplay, language])

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof HTMLInputElement || event.metaKey || event.ctrlKey || event.altKey) return
      const key = event.key.toLowerCase()
      if (key === 'arrowright' || key === 'k') decide(true)
      else if (key === 'arrowleft' || key === 'd') decide(false)
      else if (key === ' ') setRevealed(true)
      else if (key === 'backspace' || key === 'z') undo()
      else if (key === 'escape') onDone()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [decide, undo, onDone])

  const knownCount = decisions.filter((decision) => decision.knew).length

  if (!word) {
    return (
      <div className={`${surface} p-6 text-center sm:p-10`}>
        <p className="font-display text-2xl text-fg">Sorted</p>
        <p className="mt-2 text-fg-muted">
          You marked {knownCount} of {decisions.length} words as known.
          {decisions.length - knownCount > 0 && ` The other ${decisions.length - knownCount} are ready to learn.`}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          {decisions.length > 0 && (
            <button type="button" onClick={undo} className={buttonSecondary}>
              Undo last
            </button>
          )}
          <button type="button" onClick={onDone} className={buttonPrimary}>
            Back to the word list
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className={`${surface} p-6 text-center sm:p-10`}>
      <p className="text-sm text-fg-muted">
        Quick sort · word {decisions.length + 1} of {queue.length}
        {knownCount > 0 && ` · ${knownCount} known so far`}
      </p>
      <div className="mt-8 flex items-center justify-center gap-1">
        <WordName word={word} className="justify-center font-display text-4xl text-fg sm:text-5xl" />
        <SpeakButton text={spokenText(word)} size="lg" />
      </div>
      <div className="mt-4 flex min-h-14 items-center justify-center">
        {revealed ? (
          <Meanings word={word} className="text-lg" />
        ) : (
          <button type="button" onClick={() => setRevealed(true)} className="min-h-11 cursor-pointer text-fg-muted underline decoration-fg-muted/40 underline-offset-4 hover:text-fg">
            Show the meaning
          </button>
        )}
      </div>
      <div className="mx-auto mt-8 grid max-w-md grid-cols-2 gap-3">
        <button type="button" onClick={() => decide(false)} className={buttonSecondary}>
          Don’t know <kbd className={`${kbd} hidden sm:inline`}>←</kbd>
        </button>
        <button type="button" onClick={() => decide(true)} className={buttonPrimary}>
          Know it <kbd className={`${kbd} hidden sm:inline`}>→</kbd>
        </button>
      </div>
      <div className="mt-4 flex justify-center gap-2 text-sm">
        <button type="button" onClick={undo} disabled={decisions.length === 0} className="min-h-11 cursor-pointer px-3 text-fg-muted hover:text-fg disabled:opacity-40">
          Undo
        </button>
        <button type="button" onClick={onDone} className="min-h-11 cursor-pointer px-3 text-fg-muted hover:text-fg">
          Finish
        </button>
      </div>
      <p className="mt-4 hidden text-xs text-fg-muted sm:block">Space shows the meaning · Backspace undoes · Esc finishes</p>
    </div>
  )
}
