/*
  Reads the two raw tables. Columns are looked up BY NAME from the header row
  (never by position), and we stop with a clear error if a column is missing.
*/
import { readFileSync } from 'node:fs'
import type { PartOfSpeech } from '../../src/lib/types.ts'

function readTable(file: string, requiredColumns: string[]): Record<string, string>[] {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.length > 0)
  const header = lines[0]!.split('\t')
  for (const name of requiredColumns) {
    if (!header.includes(name)) throw new Error(`${file}: column "${name}" not found. Header is: ${header.join(', ')}`)
  }
  return lines.slice(1).map((line) => {
    const cells = line.split('\t')
    const row: Record<string, string> = {}
    header.forEach((name, i) => (row[name] = cells[i] ?? ''))
    return row
  })
}

// ---------- Lexique 3.83 ----------

/** One Lexique row group: all word forms of one lemma with one grammatical tag. */
export type LexiqueEntry = {
  lemma: string
  /** Lexique's own tag, e.g. "NOM", "ADJ:num", "ART:def" */
  cgram: string
  freqFilms: number
  freqBooks: number
  /** Genders seen on any form of this lemma + tag */
  genders: Set<string>
}

export type LexiqueResult = { rowsRead: number; entries: LexiqueEntry[] }

export function readLexique(file: string): LexiqueResult {
  const rows = readTable(file, ['ortho', 'lemme', 'cgram', 'genre', 'freqlemfilms2', 'freqlemlivres'])
  const groups = new Map<string, LexiqueEntry>()
  for (const row of rows) {
    const lemma = row['lemme']!.trim().toLowerCase()
    if (lemma === '') continue
    const cgram = row['cgram']!
    const key = `${lemma}\t${cgram}`
    let entry = groups.get(key)
    if (!entry) {
      // The lemma frequencies are the same on every form of a lemma, so the first row is enough.
      entry = {
        lemma,
        cgram,
        freqFilms: Number(row['freqlemfilms2']),
        freqBooks: Number(row['freqlemlivres']),
        genders: new Set(),
      }
      groups.set(key, entry)
    }
    if (row['genre'] === 'm' || row['genre'] === 'f') entry.genders.add(row['genre'])
  }
  return { rowsRead: rows.length, entries: [...groups.values()] }
}

/** Lexique tag -> the app's part of speech. */
export function lexiquePos(cgram: string): PartOfSpeech {
  if (cgram === 'NOM') return 'noun'
  if (cgram === 'VER' || cgram === 'AUX') return 'verb'
  if (cgram === 'ADJ') return 'adj'
  if (cgram === 'ADV') return 'adv'
  if (cgram === 'PRE') return 'prep'
  if (cgram === 'CON') return 'conj'
  if (cgram.startsWith('PRO')) return 'pron'
  if (cgram.startsWith('ART')) return 'det'
  // possessive, demonstrative, indefinite, interrogative adjectives (mon, ce, chaque, quel) are determiners
  if (cgram.startsWith('ADJ:')) return 'det'
  return 'other'
}

// ---------- FLELex ----------

export type FlelexEntry = { lemma: string; pos: PartOfSpeech; level: string; freqTotal: number }

function flelexPos(tag: string): PartOfSpeech | undefined {
  if (tag === 'NOM') return 'noun'
  if (tag === 'VER') return 'verb'
  if (tag === 'ADJ') return 'adj'
  if (tag === 'ADV') return 'adv'
  if (tag === 'PRO') return 'pron'
  if (tag === 'KON') return 'conj'
  if (tag.startsWith('DET')) return 'det'
  if (tag.startsWith('PRP')) return 'prep' // PRP:det is du / au / des
  return undefined // INT (interjections) are not used
}

export function readFlelex(file: string): FlelexEntry[] {
  const rows = readTable(file, ['word', 'tag', 'freq_total', 'level'])
  const entries: FlelexEntry[] = []
  for (const row of rows) {
    const pos = flelexPos(row['tag']!)
    if (!pos) continue
    entries.push({ lemma: row['word']!.trim().toLowerCase(), pos, level: row['level']!, freqTotal: Number(row['freq_total']) })
  }
  return entries
}
