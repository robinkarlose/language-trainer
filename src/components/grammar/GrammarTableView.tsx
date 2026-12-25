import { Fragment } from 'react'
import type { GrammarTable } from '../../lib/grammar/types.ts'
import { surface } from '../ui.ts'
import RichText from './RichText.tsx'

/** Tables this wide are too cramped on a phone: there each row becomes a card. */
const WIDE = 4

/**
 * A table from a group page, guide or lesson. On a narrow screen a narrow table scrolls
 * sideways inside itself if it must, and a wide one is shown as one card per row: the first
 * cell as its title, then each other cell under its column's name.
 */
export default function GrammarTableView({ table }: { table: GrammarTable }) {
  const wide = table.head.length >= WIDE
  return (
    <>
      <div className={`${surface} overflow-x-auto ${wide ? 'hidden sm:block' : ''}`}>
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

      {wide && (
        <ul className={`${surface} divide-y divide-line/50 sm:hidden`}>
          {table.rows.map((row, rowIndex) => (
            <li key={rowIndex} className="px-4 py-3 text-sm">
              <p className="font-semibold text-fg">
                <RichText text={row[0] ?? ''} />
              </p>
              <dl className="mt-1.5 grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] gap-x-3 gap-y-1.5">
                {row.slice(1).map((cell, index) =>
                  cell.trim() === '' ? null : (
                    <Fragment key={index}>
                      <dt className="text-fg-muted">
                        <RichText text={table.head[index + 1] ?? ''} />
                      </dt>
                      <dd className="text-fg">
                        <RichText text={cell} />
                      </dd>
                    </Fragment>
                  ),
                )}
              </dl>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
