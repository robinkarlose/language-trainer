import { describe, expect, it } from 'vitest'
import { buildTable, frenchGrammar, type Engine } from './index.ts'
import * as realEngine from './conjugate.ts'

const rowsOf = (verb: string, tense: string) => {
  const table = frenchGrammar.table(verb, tense)
  if (table.kind !== 'persons') throw new Error('expected persons')
  return table.rows
}
const shown = (verb: string, tense: string) => rowsOf(verb, tense).map((row) => `${row.prefix}${row.form}`)

describe('conjugation tables', () => {
  it('merges il/elle and ils/elles when the forms are the same', () => {
    expect(shown('recevoir', 'present')).toEqual([
      'je reçois',
      'tu reçois',
      'il/elle reçoit',
      'nous recevons',
      'vous recevez',
      'ils/elles reçoivent',
    ])
    expect(shown('recevoir', 'subjonctif-present')[2]).toBe("qu'il/elle reçoive")
  })

  it('keeps separate rows when the participle agrees', () => {
    expect(shown('naître', 'passe-compose').slice(2, 4)).toEqual(['il est né', 'elle est née'])
    expect(rowsOf('naître', 'passe-compose')).toHaveLength(8)
  })

  it('does not list other agreements as alternatives', () => {
    expect(rowsOf('partir', 'passe-compose').flatMap((row) => row.alternatives)).toEqual([])
    expect(rowsOf('mourir', 'passe-compose').flatMap((row) => row.alternatives)).toEqual([])
    expect(frenchGrammar.table('partir', 'infinitif-passe')).toMatchObject({ form: 'être parti', alternatives: [] })
  })

  it('keeps other spellings', () => {
    expect(rowsOf('payer', 'present')[0].alternatives).toEqual(['paye'])
  })

  it('leaves out the persons that do not exist', () => {
    expect(shown('falloir', 'present')).toEqual(['il faut'])
    expect(rowsOf('pouvoir', 'imperatif-present')).toEqual([])
    expect(rowsOf('recevoir', 'imperatif-present').map((row) => row.prefix)).toEqual(['', '', ''])
  })

  it('gives one form for infinitives and participles', () => {
    expect(frenchGrammar.table('recevoir', 'participe-present')).toMatchObject({ kind: 'single', form: 'recevant' })
  })

  it('gives no rows for an unknown verb or tense, or when the engine fails', () => {
    const none = { kind: 'persons', rows: [] }
    expect(frenchGrammar.table('nothing', 'present')).toEqual(none)
    expect(frenchGrammar.table('recevoir', 'nothing')).toEqual(none)
    const broken: Engine = {
      ...realEngine,
      conjugate: () => {
        throw new Error('not written')
      },
    }
    expect(buildTable(broken, 'recevoir', 'present')).toEqual(none)
  })
})
