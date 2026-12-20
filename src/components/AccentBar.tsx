/*
  A row of buttons for French letters, shown under a text input (spec section 6).
  Useful on phones and keyboards without French accents.

  Usage (the input stays a normal React controlled input):

    const inputRef = useRef<HTMLInputElement>(null)
    const [text, setText] = useState('')
    <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} />
    <AccentBar value={text} onChange={setText} inputRef={inputRef} />
*/
import type { RefObject } from 'react'

const ACCENT_CHARACTERS = ['é', 'è', 'ê', 'à', 'â', 'ç', 'ô', 'û', 'î', 'ï', 'ë', 'ù', 'œ']

type AccentBarProps = {
  /** The current text of the input. */
  value: string
  /** Called with the new text after a character is inserted. */
  onChange: (newValue: string) => void
  /** The input (or textarea) to insert into. */
  inputRef: RefObject<HTMLInputElement | HTMLTextAreaElement | null>
}

export default function AccentBar({ value, onChange, inputRef }: AccentBarProps) {
  function insert(character: string) {
    const input = inputRef.current
    // If the cursor position is unknown, add the character at the end.
    const start = input?.selectionStart ?? value.length
    const end = input?.selectionEnd ?? value.length

    onChange(value.slice(0, start) + character + value.slice(end))

    // Once React has updated the input, put the cursor after the new character and keep focus.
    const cursor = start + character.length
    requestAnimationFrame(() => {
      input?.focus()
      input?.setSelectionRange(cursor, cursor)
    })
  }

  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="French letters">
      {ACCENT_CHARACTERS.map((character) => (
        <button
          key={character}
          type="button"
          // Stops the button from taking focus away from the input, so the keyboard stays open on phones.
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => insert(character)}
          className="min-h-11 min-w-11 cursor-pointer rounded-lg border border-line bg-panel text-lg text-fg hover:bg-panel-raised"
        >
          {character}
        </button>
      ))}
    </div>
  )
}
