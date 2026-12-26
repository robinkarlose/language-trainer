/*
  The answer box for a whole sentence (the exercises): a text box that grows with the sentence
  instead of scrolling sideways. Enter checks, as in every other answer box: a sentence needs no
  new line. The accent bar puts the special letters where the cursor is. A "fix the mistake"
  box starts with the wrong sentence, the cursor at its end.
*/
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLanguage } from '../../state/index.ts'
import AccentBar from '../AccentBar.tsx'
import { buttonPrimary } from '../ui.ts'

type SentenceAnswerProps = {
  /** What the box starts with */
  initial?: string
  /** idle until answered; then the border shows the verdict ("deciding": the learner is asked) */
  state: 'idle' | 'right' | 'wrong' | 'deciding'
  onAnswer: (typed: string) => void
}

const BORDER = { idle: 'border-line-strong focus:border-accent', right: 'border-good', wrong: 'border-bad', deciding: 'border-warn' }

/** Makes the box as tall as its text, borders included. */
function fit(box: HTMLTextAreaElement | null) {
  if (!box) return
  box.style.height = 'auto'
  box.style.height = `${box.scrollHeight + box.offsetHeight - box.clientHeight}px`
}

export default function SentenceAnswer({ initial = '', state, onAnswer }: SentenceAnswerProps) {
  const language = useLanguage()
  const [typed, setTyped] = useState(initial)
  const boxRef = useRef<HTMLTextAreaElement>(null)
  const answered = state !== 'idle'

  // As tall as its text, also when the screen changes width (a phone turned).
  useLayoutEffect(() => fit(boxRef.current), [typed])
  useEffect(() => {
    const refit = () => fit(boxRef.current)
    window.addEventListener('resize', refit)
    return () => window.removeEventListener('resize', refit)
  }, [])

  useEffect(() => {
    const box = boxRef.current
    box?.focus()
    box?.setSelectionRange(box.value.length, box.value.length)
  }, [])

  function submit() {
    if (!answered && typed.trim() !== '') onAnswer(typed)
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
    >
      <textarea
        ref={boxRef}
        rows={1}
        value={typed}
        onChange={(event) => {
          // A phone keyboard's Enter may come only as a new line.
          if ((event.nativeEvent as InputEvent).inputType === 'insertLineBreak') submit()
          else setTyped(event.target.value.replace(/\s*\n\s*/g, ' '))
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
        readOnly={answered}
        lang={language.code}
        enterKeyHint="done"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="sentences"
        spellCheck={false}
        aria-label="Your answer"
        placeholder="Type the sentence"
        className={`block min-h-12 w-full resize-none overflow-hidden rounded-xl border bg-panel px-4 py-2.5 text-lg leading-snug text-fg placeholder:text-fg-muted focus:outline-none ${BORDER[state]}`}
      />
      {!answered && (
        <div className="mt-3 flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <AccentBar language={language} value={typed} onChange={setTyped} inputRef={boxRef} />
          </div>
          <button type="submit" className={`${buttonPrimary} shrink-0`}>
            Check
          </button>
        </div>
      )}
    </form>
  )
}
