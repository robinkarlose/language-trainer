import type { ConjugationTable } from '../../lib/grammar/types.ts'
import { useLanguage } from '../../state/index.ts'
import { surface } from '../ui.ts'

type ConjugationViewProps = {
  table: ConjugationTable
  /** Says what the table is, e.g. "recevoir, présent" */
  caption: string
  /** Shown above the table */
  title?: string
  /** Show irregular forms in the accent colour (verb pages) */
  highlightIrregular?: boolean
}

/** One tense of one verb: a row per person, or the single form. A dash when the form is not used. */
export default function ConjugationView({ table, caption, title, highlightIrregular = false }: ConjugationViewProps) {
  const language = useLanguage()
  const tone = (irregular: boolean) => (highlightIrregular && irregular ? 'text-accent' : 'text-fg')
  const others = (alternatives: string[]) =>
    alternatives.length > 0 && <span className="ml-2 text-sm text-fg-muted">or {alternatives.join(', ')}</span>
  const dash = (
    <p className="py-1 text-fg-muted">
      <span aria-hidden="true">—</span>
      <span className="sr-only">Not used</span>
    </p>
  )

  return (
    <div className={`${surface} min-w-0 p-4`} data-conjugation>
      {title && <h3 className="mb-2 font-display text-lg text-fg">{title}</h3>}
      {table.kind === 'single' ? (
        table.form === null ? (
          dash
        ) : (
          <p lang={language.code} className="text-lg">
            <span className={tone(table.irregular)}>{table.form}</span>
            {others(table.alternatives)}
          </p>
        )
      ) : table.rows.length === 0 ? (
        dash
      ) : (
        <table className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <tbody lang={language.code}>
            {table.rows.map((row) => (
              <tr key={row.label} className="border-b border-line/40 last:border-0">
                <th scope="row" className="sr-only">
                  {row.label}
                </th>
                <td className="py-1.5 break-words">
                  <span className="text-fg-muted">{row.prefix}</span>
                  <span className={tone(row.irregular)}>{row.form}</span>
                  {others(row.alternatives)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
