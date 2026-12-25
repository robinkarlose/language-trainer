import { plainText } from '../../lib/grammar/text.ts'
import type { GrammarExample } from '../../lib/grammar/types.ts'
import { useLanguage } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import { surface } from '../ui.ts'
import RichText from './RichText.tsx'

/** Large examples, each with its English and a speaker button. */
export default function Examples({ examples }: { examples: readonly GrammarExample[] }) {
  const language = useLanguage()
  return (
    <ul className="space-y-3">
      {examples.map((example) => (
        <li key={example.fr} className={`${surface} flex items-start gap-3 p-5`}>
          <div className="min-w-0 flex-1">
            <p lang={language.code} className="font-display text-2xl leading-snug text-fg">
              <RichText text={example.fr} />
            </p>
            <p className="mt-2 text-fg-muted">{example.en}</p>
          </div>
          <SpeakButton text={plainText(example.fr)} />
        </li>
      ))}
    </ul>
  )
}
