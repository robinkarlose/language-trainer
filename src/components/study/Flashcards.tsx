/*
  Flashcards (spec section 5, step 2): one word at a time. Tap the card or press Space to flip,
  then grade it Again / Hard / Good / Easy (keys 1 to 4), which feeds the spaced repetition.
  Again puts the card back at the end of the pile. The direction (word first or English first)
  is a setting, switched from here too. Space and the number keys are shortcuts, which can be
  turned off in Settings; Enter turns a new card over.
  The side that shows takes the focus, so a screen reader reads it; the hidden side is inert.
*/
import { useEffect, useMemo, useRef, useState } from 'react'
import { isTextField, onControl, withModifier } from '../../lib/keyboard.ts'
import { speak } from '../../lib/speech.ts'
import type { Grade, Word } from '../../lib/types.ts'
import { POS_NAMES, spokenText } from '../../lib/words.ts'
import { gradeItem, updateSettings, useLanguage, useSettings } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary } from '../ui.ts'
import WordDetails, { Meanings } from '../WordDetails.tsx'
import WordName from '../WordName.tsx'

const GRADES: { grade: Grade; label: string; hint: string; style: string }[] = [
  { grade: 'again', label: 'Again', hint: 'forgot it', style: 'border-bad/60 hover:bg-bad/10' },
  { grade: 'hard', label: 'Hard', hint: 'barely', style: 'border-warn/60 hover:bg-warn/10' },
  { grade: 'good', label: 'Good', hint: 'got it', style: 'border-good/60 hover:bg-good/10' },
  { grade: 'easy', label: 'Easy', hint: 'too easy', style: 'border-accent/60 hover:bg-accent/10' },
]

export default function Flashcards({ words, onDone }: { words: readonly Word[]; onDone: () => void }) {
  const language = useLanguage()
  const { flashcardDirection: direction, audioAutoplay, keyboardShortcuts } = useSettings()
  const byId = useMemo(() => new Map(words.map((word) => [word.id, word])), [words])
  const [queue, setQueue] = useState<string[]>(() => words.map((word) => word.id))
  const [flipped, setFlipped] = useState(false)
  const [finished, setFinished] = useState(0)
  const frontRef = useRef<HTMLDivElement>(null)
  const backRef = useRef<HTMLDivElement>(null)
  const word = byId.get(queue[0])
  const wordFirst = direction === 'word-first'

  // Say the word when its side shows.
  useEffect(() => {
    if (!word || !audioAutoplay) return
    if (wordFirst ? !flipped : flipped) speak(spokenText(word), language.speechLang)
  }, [word, flipped, wordFirst, audioAutoplay, language])

  // The side that shows takes the focus (the button that turned the card, or the grade, is gone).
  useEffect(() => {
    ;(flipped ? backRef : frontRef).current?.focus({ preventScroll: true })
  }, [word, flipped])

  function grade(value: Grade) {
    if (!word || !flipped) return
    const { requeue } = gradeItem(word.id, value)
    const next = requeue ? [...queue.slice(1), queue[0]] : queue.slice(1)
    if (!requeue) setFinished((count) => count + 1)
    setQueue(next)
    setFlipped(false)
    if (next.length === 0) onDone()
  }

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (withModifier(event) || isTextField(event.target)) return
      if ((event.key === ' ' && keyboardShortcuts) || (event.key === 'Enter' && !flipped)) {
        // A focused button or link uses the key itself: Space on "Good" grades.
        if (onControl(event)) return
        event.preventDefault()
        setFlipped((value) => !value)
        return
      }
      const index = Number(event.key) - 1
      if (keyboardShortcuts && flipped && Number.isInteger(index) && index >= 0 && index < GRADES.length) {
        event.preventDefault()
        grade(GRADES[index].grade)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!word) return null

  const wordSide = (
    <div className="flex flex-col items-center text-center">
      <p className="text-xs tracking-widest text-fg-muted uppercase">{POS_NAMES[word.pos]}</p>
      <div className="mt-3 flex items-center gap-1">
        <WordName word={word} className="justify-center font-display text-4xl text-fg sm:text-5xl" />
        <SpeakButton text={spokenText(word)} size="lg" />
      </div>
    </div>
  )
  const meaningSide = (
    <div className="text-center">
      <p className="text-xs tracking-widest text-fg-muted uppercase">{POS_NAMES[word.pos]}</p>
      <Meanings word={word} className="mt-3 font-display text-3xl sm:text-4xl" />
    </div>
  )

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 text-sm text-fg-muted">
        <span>
          Card {Math.min(finished + 1, words.length)} of {words.length}
          {queue.length > words.length - finished && ' · plus one to repeat'}
        </span>
        <button
          type="button"
          onClick={() => updateSettings({ flashcardDirection: wordFirst ? 'meaning-first' : 'word-first' })}
          className="inline-flex min-h-11 cursor-pointer items-center rounded-lg px-2 hover:text-fg"
        >
          {wordFirst ? `${language.name} → English` : `English → ${language.name}`} ⇄
        </button>
      </div>

      <div className="flip-card">
        <div
          className={`flip-card-inner cursor-pointer ${flipped ? 'is-flipped' : ''}`}
          onClick={() => setFlipped((value) => !value)}
        >
          <div
            ref={frontRef}
            tabIndex={-1}
            aria-hidden={flipped}
            inert={flipped}
            className="flip-face flex min-h-72 flex-col items-center justify-center rounded-2xl border border-line bg-panel p-6 sm:p-10"
          >
            {wordFirst ? wordSide : meaningSide}
            <p className="mt-8 text-sm text-fg-muted">{keyboardShortcuts ? 'Tap the card or press Space to turn it over' : 'Tap the card to turn it over'}</p>
          </div>
          <div
            ref={backRef}
            tabIndex={-1}
            aria-hidden={!flipped}
            inert={!flipped}
            className="flip-face flip-back rounded-2xl border border-line bg-panel-raised p-6 sm:p-8"
          >
            {wordFirst ? (
              <>
                <div className="flex items-center gap-1">
                  <WordName word={word} className="font-display text-2xl text-fg" />
                  <SpeakButton text={spokenText(word)} />
                </div>
                <div className="mt-3">
                  <WordDetails word={word} />
                </div>
              </>
            ) : (
              <>
                {wordSide}
                <Meanings word={word} className="mt-3 text-center text-lg" />
                <div className="mt-5">
                  <WordDetails word={word} showMeanings={false} />
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* On phones the buttons stay at the bottom of the screen, under the thumb. */}
      <div className="sticky bottom-0 z-10 -mx-4 mt-5 border-t border-line/60 bg-canvas/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 sm:backdrop-blur-none">
        {flipped ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {GRADES.map((item, index) => (
              <button
                key={item.grade}
                type="button"
                onClick={(event) => {
                  // The second click of a double click on "Show the answer", which was here before, is no grade.
                  if (event.detail <= 1) grade(item.grade)
                }}
                className={`flex min-h-14 cursor-pointer flex-col items-center justify-center rounded-xl border bg-panel px-3 py-2 transition-colors ${item.style}`}
              >
                <span className="font-medium text-fg">
                  {keyboardShortcuts && <span className="mr-1.5 hidden text-xs text-fg-muted sm:inline">{index + 1}</span>}
                  {item.label}
                </span>
                <span className="text-xs text-fg-muted">{item.hint}</span>
              </button>
            ))}
          </div>
        ) : (
          <button type="button" onClick={() => setFlipped(true)} className={`${buttonPrimary} w-full`}>
            Show the answer
          </button>
        )}
      </div>
    </div>
  )
}
