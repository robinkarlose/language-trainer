import type { GrammarTable } from '../../lib/grammar/types.ts'
import { surface } from '../ui.ts'
import RichText from './RichText.tsx'

/** A table from a group page, guide or lesson. It scrolls sideways inside itself on a narrow screen. */
export default function GrammarTableView({ table }: { table: GrammarTable }) {
  return (
    <div className={`${surface} overflow-x-auto`}>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line">
            {table.head.map((cell, index) => (
              <th key={index} scope="col" className="px-3 py-2 font-semibold text-fg-muted">
                <RichText text={cell} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="border-b border-line/50 align-top last:border-0">
              {row.map((cell, index) => (
                <td key={index} className="px-3 py-2 text-fg">
                  <RichText text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
