import { parseRich, type RichPart } from '../../lib/grammar/text.ts'

/** Text with **bold** (in the accent colour) and *italic* marks. */
export default function RichText({ text }: { text: string }) {
  return <>{render(parseRich(text))}</>
}

function render(parts: RichPart[]) {
  return parts.map((part, index) => {
    if (part.type === 'text') return part.text
    if (part.type === 'bold') {
      return (
        <strong key={index} className="font-semibold text-accent">
          {render(part.parts)}
        </strong>
      )
    }
    return <em key={index}>{render(part.parts)}</em>
  })
}
