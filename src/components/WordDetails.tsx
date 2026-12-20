import { splitAroundForm } from '../lib/quiz/blank.ts'
import type { Word } from '../lib/types.ts'
import { useLanguage } from '../state/index.ts'
import SpeakButton from './SpeakButton.tsx'

const labelClass = 'text-xs font-semibold tracking-widest text-fg-muted uppercase'

/** The meanings, in order of how common they are: the first stands out. */
export function Meanings({ word, className = '' }: { word: Word; className?: string }) {
  const [first, ...others] = word.meanings
  return (
    <p className={className}>
      <span className="text-fg">{first}</span>
      {others.map((meaning) => (
        <span key={meaning} className="text-fg-muted">
          {' · '}
          {meaning}
        </span>
      ))}
    </p>
  )
}

/** The example sentence with the word highlighted, its translation, and audio. */
export function Example({ word }: { word: Word }) {
  const language = useLanguage()
  const parts = splitAroundForm(word.example, word.exampleClozeForm)
  return (
    <div className="flex items-start gap-1">
      <div className="min-w-0 flex-1">
        <p lang={language.code} className="text-fg">
          {parts ? (
            <>
              {parts[0]}
              <strong className="font-semibold text-accent">{parts[1]}</strong>
              {parts[2]}
            </>
          ) : (
            word.example
          )}
        </p>
        <p className="mt-0.5 text-sm text-fg-muted">{word.exampleEn}</p>
      </div>
      <SpeakButton text={word.example} className="-mt-2" />
    </div>
  )
}

/** Everything about a word except its name: meanings, common phrases, example and note. */
export default function WordDetails({ word, showMeanings = true }: { word: Word; showMeanings?: boolean }) {
  const language = useLanguage()
  return (
    <div className="space-y-4">
      {showMeanings && <Meanings word={word} className="text-lg" />}

      {word.collocations.length > 0 && (
        <div>
          <p className={labelClass}>Common phrases</p>
          <ul className="mt-1">
            {word.collocations.map((collocation) => (
              <li key={collocation.phrase} className="flex items-center gap-1">
                <p className="min-w-0 flex-1 py-1">
                  <span lang={language.code} className="text-fg">
                    {collocation.phrase}
                  </span>
                  <span className="text-fg-muted"> — {collocation.en}</span>
                </p>
                <SpeakButton text={collocation.phrase} />
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <p className={`${labelClass} mb-1`}>Example</p>
        <Example word={word} />
      </div>

      {word.notes && (
        <p className="rounded-lg border-l-2 border-accent/60 bg-panel-raised/70 px-3 py-2 text-sm text-fg">{word.notes}</p>
      )}
    </div>
  )
}
