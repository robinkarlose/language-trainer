/*
  Quick sort (spec section 4.5): the section's new words one at a time, "Know it" or "Don't know",
  to clear familiar words fast. Know it marks the word as known; Undo takes that back.
  Arrows, letters, Space and Backspace are shortcuts, which can be turned off in Settings;
  Escape always finishes.
*/
import { useCallback, useEffect, useRef, useState } from 'react'
import { isTextField, onControl, withModifier } from '../../lib/keyboard.ts'
import { speak } from '../../lib/speech.ts'
import type { WordEntry } from '../../lib/types.ts'
import { spokenText, statusOf } from '../../lib/words.ts'
import { markKnown, unmarkKnown, useLanguage, useProgress, useSettings } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../ui.ts'
import { Meanings } from '../WordDetails.tsx'
import WordName from '../WordName.tsx'

type Decision = { id: string; knew: boolean }

const kbd = 'rounded border border-current/30 px-1.5 text-xs opacity-70'

export default function QuickSort({ words, onDone }: { words: readonly WordEntry[]; onDone: () => void }) {
  const progress = useProgress()
  const language = useLanguage()
  const { audioAutoplay, keyboardShortcuts } = useSettings()
  // The new words when quick sort started; the list doesn't change while sorting.
  const [queue] = useState(() => words.filter((word) => statusOf(progress[word.id]) === 'new'))
  const [decisions, setDecisions] = useState<Decision[]>([])
  const [revealed, setRevealed] = useState(false)
  const wordRef = useRef<HTMLParagraphElement>(null)
  const sortedRef = useRef<HTMLParagraphElement>(null)
  const word = queue[decisions.length]
  const sorted = !word

  // The word takes the focus when sorting starts (or comes back from the end), the summary at the end.
  useEffect(() => {
    ;(sorted ? sortedRef : wordRef).current?.focus()
  }, [sorted])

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
      if (withModifier(event) || isTextField(event.target)) return
      const key = event.key.toLowerCase()
      if (key === 'escape') onDone()
      else if (!keyboardShortcuts) return
      else if (key === 'arrowright' || key === 'k') decide(true)
      else if (key === 'arrowleft' || key === 'd') decide(false)
      // A focused button uses Space itself: Space on "Know it" decides.
      else if (key === ' ' && !onControl(event)) setRevealed(true)
      else if (key === 'backspace' || key === 'z') undo()
      else return
      event.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [decide, undo, onDone, keyboardShortcuts])

  const knownCount = decisions.filter((decision) => decision.knew).length

  if (sorted) {
    return (
      <div className={`${surface} p-6 text-center sm:p-10`}>
        <p ref={sortedRef} tabIndex={-1} aria-describedby="quick-sort-summary" className="font-display text-2xl text-fg">
          Sorted
        </p>
        <p id="quick-sort-summary" className="mt-2 text-fg-muted">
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
        {/* Takes the focus at the start; each next word is announced. */}
        <p ref={wordRef} tabIndex={-1} aria-live="polite">
          <WordName word={word} className="justify-center font-display text-4xl text-fg sm:text-5xl" />
        </p>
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
          Don’t know {keyboardShortcuts && <kbd className={`${kbd} hidden sm:inline`}>←</kbd>}
        </button>
        <button type="button" onClick={() => decide(true)} className={buttonPrimary}>
          Know it {keyboardShortcuts && <kbd className={`${kbd} hidden sm:inline`}>→</kbd>}
        </button>
      </div>
      <div className="mt-4 flex justify-center gap-2 text-sm">
        {/* aria-disabled, not disabled: undoing the first word must not drop the focus. */}
        <button
          type="button"
          onClick={undo}
          aria-disabled={decisions.length === 0}
          className="min-h-11 cursor-pointer px-3 text-fg-muted hover:text-fg aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:text-fg-muted"
        >
          Undo
        </button>
        <button type="button" onClick={onDone} className="min-h-11 cursor-pointer px-3 text-fg-muted hover:text-fg">
          Finish
        </button>
      </div>
      <p className="mt-4 hidden text-xs text-fg-muted sm:block">
        {keyboardShortcuts ? 'Space shows the meaning · Backspace undoes · Esc finishes' : 'Esc finishes'}
      </p>
    </div>
  )
}
