import { speak, speechSupported } from '../lib/speech.ts'
import { useLanguage } from '../state/index.ts'
import { SpeakerIcon } from './icons.tsx'

type SpeakButtonProps = {
  /** What to say, in the language being learned */
  text: string
  size?: 'sm' | 'lg'
  className?: string
  /** Its name for screen readers instead of "Listen: <text>", when the text is the answer to find (a dictation) */
  label?: string
}

/**
 * A speaker button that says `text` with the language's voice. Hidden when the browser cannot speak.
 * Its name, "Listen: …", is hidden text rather than an aria-label, so the words can carry their language.
 */
export default function SpeakButton({ text, size = 'sm', className = '', label }: SpeakButtonProps) {
  const language = useLanguage()
  if (!speechSupported()) return null

  return (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        speak(text, language.speechLang)
      }}
      title="Listen"
      className={`inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-panel-raised hover:text-accent ${
        size === 'lg' ? 'h-14 w-14' : 'h-11 w-11'
      } ${className}`}
    >
      <SpeakerIcon className={size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'} />
      <span className="sr-only">
        {label ?? (
          <>
            Listen: <span lang={language.code}>{text}</span>
          </>
        )}
      </span>
    </button>
  )
}
