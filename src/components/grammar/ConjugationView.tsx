import type { ConjugationTable } from '../../lib/grammar/types.ts'
import { useLanguage } from '../../state/index.ts'
import { surface } from '../ui.ts'

type ConjugationViewProps = {
  table: ConjugationTable
  /** Says what the table is, e.g. "recevoir, présent" */
  caption: string
  /** Shown above the table */
  title?: string
  /** Mark irregular forms: accent colour and a dotted underline, "(irregular)" for screen readers (verb pages) */
  highlightIrregular?: boolean
}

/** One tense of one verb: a row per person, or the single form. A dash when the form is not used. */
export default function ConjugationView({ table, caption, title, highlightIrregular = false }: ConjugationViewProps) {
  const language = useLanguage()
  // Not by colour alone: the underline shows it too, and screen readers hear it.
  const form = (text: string, irregular: boolean) =>
    highlightIrregular && irregular ? (
      <>
        <span className="text-accent underline decoration-dotted decoration-2 underline-offset-4">{text}</span>
        <span lang="en" className="sr-only">
          {' '}
          (irregular)
        </span>
      </>
    ) : (
      <span className="text-fg">{text}</span>
    )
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
      {title && (
        <h3 lang={language.code} className="mb-2 font-display text-lg text-fg">
          {title}
        </h3>
      )}
      {table.kind === 'single' ? (
        table.form === null ? (
          dash
        ) : (
          <p lang={language.code} className="text-lg">
            {form(table.form, table.irregular)}
            {others(table.alternatives)}
          </p>
        )
      ) : table.rows.length === 0 ? (
        dash
      ) : (
        <table lang={language.code} className="w-full text-left">
          <caption className="sr-only">{caption}</caption>
          <tbody>
            {table.rows.map((row) => (
              <tr key={row.label} className="border-b border-line/40 last:border-0">
                <th scope="row" className="sr-only">
                  {row.label}
                </th>
                <td className="py-1.5 break-words">
                  <span className="text-fg-muted">{row.prefix}</span>
                  {form(row.form, row.irregular)}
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
