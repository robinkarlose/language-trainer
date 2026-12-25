import type { ReactNode } from 'react'
import { parseRich, type RichPart } from '../../lib/grammar/text.ts'
import { useLanguage } from '../../state/index.ts'

type RichTextProps = {
  text: string
  /**
   * Bold may be an English label ("Simple tense:", guides and group pages): only italics are
   * then marked as the language being learned.
   */
  boldLabels?: boolean
}

/**
 * Text with **bold** (in the accent colour) and *italic* marks. The marked words are in the
 * language being learned (in English text, *de*, **être**), so screen readers say them in it.
 */
export default function RichText({ text, boldLabels = false }: RichTextProps) {
  const language = useLanguage()
  const render = (parts: RichPart[]): ReactNode[] =>
    parts.map((part, index) => {
      if (part.type === 'text') return part.text
      if (part.type === 'bold') {
        return (
          <strong key={index} lang={boldLabels ? undefined : language.code} className="font-semibold text-accent">
            {render(part.parts)}
          </strong>
        )
      }
      return (
        <em key={index} lang={language.code}>
          {render(part.parts)}
        </em>
      )
    })
  return <>{render(parseRich(text))}</>
}
