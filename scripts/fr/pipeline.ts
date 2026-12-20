/*
  The cleaning / merging / ranking logic (spec section 3.2). Pure functions: no file access here.
*/
import { itemId } from '../../src/languages/codes.ts'
import { french } from '../../src/languages/fr.ts'
import type { Gender, Level, PartOfSpeech } from '../../src/lib/types.ts'
import { ABBREVIATIONS, INTERJECTIONS, KEPT_INTERJECTIONS, KEPT_BUT_DEBATABLE, LEMMA_RENAMES, NUMERALS, ONE_LETTER_WORDS, PROPER_NOUNS, SLURS, SPELLING_FIXES, TAGGING_NOISE } from './rules.ts'
import { lexiquePos, type FlelexEntry, type LexiqueEntry, type LexiqueResult } from './sources.ts'

/** How many words to keep: the French language pack's word count, so the app and the data agree. */
export const WORD_COUNT = french.wordCount

/** One row of data/fr/wordlist.raw.json */
export type RawWord = {
  /** "fr:être-v": the language code, the lemma (spaces become _) and a part-of-speech code */
  id: string
  rank: number
  lemma: string
  pos: PartOfSpeech
  gender?: Gender
  level: Level
  levelEstimated: boolean
  score: number
  freqFilms: number
  freqBooks: number
}

export type RemovalReason =
  | 'interjection' | 'not a word' | 'numeral' | 'single letter' | 'abbreviation' | 'proper noun' | 'wrong tag' | 'slur'
export const REMOVAL_REASONS: RemovalReason[] = [
  'interjection', 'not a word', 'numeral', 'single letter', 'abbreviation', 'proper noun', 'wrong tag', 'slur',
]

/** Something the learner may want to veto. `score` decides how much it matters (higher = more visible). */
export type Decision = { category: string; score: number; text: string }

export type BuildResult = {
  words: RawWord[]
  rowsRead: number
  lemmaTagGroups: number
  removedAll: Record<RemovalReason, number>
  /** Removed entries that would otherwise have made the top 5,000 */
  removedInTop: Record<RemovalReason, number>
  /** Every removed entry that would have made the top 5,000, best first */
  removedList: { reason: RemovalReason; score: number; text: string }[]
  mergedSameTag: number
  /** Of the merges above: inflected forms such as les, sa, quelle folded into their base word */
  mergedInflected: number
  mergedDetPron: number
  afterCleaning: number
  genderUnknown: number
  flelexByLemmaPos: number
  flelexByLemmaOnly: number
  estimated: number
  perLevel: Record<string, { total: number; estimated: number }>
  decisions: Decision[]
}

const average = (a: number, b: number) => (a + b) / 2
const round = (n: number) => Math.round(n * 100) / 100

/** Why an entry should be dropped, or undefined when it stays. */
function removalReason(entry: LexiqueEntry): RemovalReason | undefined {
  const { lemma, cgram } = entry
  if ((cgram === 'ONO' && !KEPT_INTERJECTIONS.has(lemma)) || INTERJECTIONS.has(lemma)) return 'interjection'
  // untagged entries and elisions such as "l'" and "d'". Words like "aujourd'hui" and "parce que" stay.
  if (cgram === '' || cgram === 'LIA' || lemma.endsWith("'")) return 'not a word'
  if (cgram === 'ADJ:num' || NUMERALS.has(lemma) || /\d/.test(lemma)) return 'numeral'
  // one-letter words are letters of the alphabet or cut-off elisions, except "à" and "y"
  if ([...lemma].length === 1 && !ONE_LETTER_WORDS.has(`${lemma}|${lexiquePos(cgram)}`)) return 'single letter'
  if (ABBREVIATIONS.has(lemma) || lemma.endsWith('.')) return 'abbreviation'
  if (PROPER_NOUNS.has(lemma)) return 'proper noun'
  if (TAGGING_NOISE.has(`${lemma}|${lexiquePos(cgram)}`)) return 'wrong tag'
  if (SLURS.has(lemma)) return 'slur'
  return undefined
}

type Candidate = {
  lemma: string
  pos: PartOfSpeech
  freqFilms: number
  freqBooks: number
  cgrams: Set<string>
  genders: Set<string>
}

const scoreOf = (c: { freqFilms: number; freqBooks: number }) => average(c.freqFilms, c.freqBooks)

function estimateLevel(rank: number): Level {
  if (rank <= 800) return 'A1'
  if (rank <= 1600) return 'A2'
  if (rank <= 2800) return 'B1'
  if (rank <= 4000) return 'B2'
  return 'C1'
}

export function buildWordList(lexique: LexiqueResult, flelex: FlelexEntry[]): BuildResult {
  const decisions: Decision[] = []
  const removedAll = Object.fromEntries(REMOVAL_REASONS.map((r) => [r, 0])) as Record<RemovalReason, number>
  const removedInTop = Object.fromEntries(REMOVAL_REASONS.map((r) => [r, 0])) as Record<RemovalReason, number>
  const removedScores: { reason: RemovalReason; score: number; text: string }[] = []

  // 1. Clean: drop entries that are not learnable words.
  const kept: LexiqueEntry[] = []
  for (const entry of lexique.entries) {
    const reason = removalReason(entry)
    if (!reason) {
      kept.push(entry)
      continue
    }
    removedAll[reason]++
    removedScores.push({ reason, score: scoreOf(entry), text: `${entry.lemma} (${entry.cgram || 'no tag'})` })
  }

  // 2. Merge entries with the same lemma and the same part of speech (e.g. avoir AUX + avoir VER).
  const byLemmaPos = new Map<string, Candidate>()
  let mergedSameTag = 0
  let mergedInflected = 0
  for (const original of kept) {
    const pos = lexiquePos(original.cgram)
    const baseForm = LEMMA_RENAMES.get(`${original.lemma}|${pos}`) ?? LEMMA_RENAMES.get(original.lemma)
    const entry = baseForm ? { ...original, lemma: baseForm } : original
    if (baseForm) {
      mergedInflected++
      decisions.push({
        category: 'Merge: inflected form listed as its own lemma',
        score: scoreOf(original),
        text: `"${original.lemma}" (${pos}) merged into "${baseForm}" (frequencies added).`,
      })
    }
    const key = `${entry.lemma}\t${pos}`
    const existing = byLemmaPos.get(key)
    if (!existing) {
      byLemmaPos.set(key, {
        lemma: entry.lemma, pos, freqFilms: entry.freqFilms, freqBooks: entry.freqBooks,
        cgrams: new Set([entry.cgram]), genders: new Set(entry.genders),
      })
      continue
    }
    mergedSameTag++
    existing.freqFilms += entry.freqFilms
    existing.freqBooks += entry.freqBooks
    existing.cgrams.add(entry.cgram)
    entry.genders.forEach((g) => existing.genders.add(g))
  }

  // 3. Merge determiner + pronoun with the same lemma (le, ce, un, mon...): one entry, the commoner use wins.
  let mergedDetPron = 0
  for (const det of [...byLemmaPos.values()].filter((c) => c.pos === 'det')) {
    const pron = byLemmaPos.get(`${det.lemma}\tpron`)
    if (!pron) continue
    const winner = scoreOf(det) >= scoreOf(pron) ? det : pron
    const loser = winner === det ? pron : det
    winner.freqFilms += loser.freqFilms
    winner.freqBooks += loser.freqBooks
    byLemmaPos.delete(`${loser.lemma}\t${loser.pos}`)
    mergedDetPron++
    decisions.push({
      category: 'Merge: determiner + pronoun',
      score: scoreOf(winner),
      text: `"${winner.lemma}": determiner and pronoun merged into one entry, kept as ${winner.pos} (the weaker use was ${loser.pos}).`,
    })
  }

  // 4. Sort by score and keep the top 5,000.
  const sorted = [...byLemmaPos.values()].sort((a, b) => scoreOf(b) - scoreOf(a) || a.lemma.localeCompare(b.lemma, 'fr'))
  const top = sorted.slice(0, WORD_COUNT)
  const cutoffScore = scoreOf(top[top.length - 1]!)

  for (const removed of removedScores) {
    if (removed.score >= cutoffScore) removedInTop[removed.reason]++
  }
  for (const removed of removedScores) {
    if (removed.score >= cutoffScore && removed.reason !== 'single letter' && removed.reason !== 'not a word') {
      decisions.push({ category: `Removed: ${removed.reason}`, score: removed.score, text: `"${removed.text}" removed as ${removed.reason}.` })
    }
  }

  // 5. CEFR level from FLELex: exact lemma + part of speech first, then lemma only.
  const flelexByLemmaPos = new Map<string, FlelexEntry>()
  const flelexByLemma = new Map<string, FlelexEntry>()
  for (const entry of flelex) {
    const keyLP = `${entry.lemma}\t${entry.pos}`
    const betterLP = flelexByLemmaPos.get(keyLP)
    if (!betterLP || entry.freqTotal > betterLP.freqTotal) flelexByLemmaPos.set(keyLP, entry)
    const betterL = flelexByLemma.get(entry.lemma)
    if (!betterL || entry.freqTotal > betterL.freqTotal) flelexByLemma.set(entry.lemma, entry)
  }

  const words: RawWord[] = []
  const usedIds = new Set<string>()
  const perLevel: Record<string, { total: number; estimated: number }> = {}
  let genderUnknown = 0, byLP = 0, byL = 0, estimated = 0

  top.forEach((c, i) => {
    const rank = i + 1
    const score = scoreOf(c)
    // the word's real spelling (œil, not Lexique's oeil)
    const lemma = SPELLING_FIXES.get(c.lemma) ?? c.lemma

    let gender: Gender | undefined
    if (c.pos === 'noun') {
      if (c.genders.size === 1) gender = [...c.genders][0] as Gender
      else {
        gender = 'm/f' // both genders seen (livre, voile) or none recorded in Lexique
        if (c.genders.size === 0) {
          genderUnknown++
          decisions.push({ category: 'Noun without gender in Lexique', score, text: `"${c.lemma}" has no gender in Lexique, so it is marked m/f.` })
        }
      }
    }

    // FLELex match
    let match = flelexByLemmaPos.get(`${c.lemma}\t${c.pos}`) ?? flelexByLemmaPos.get(`${lemma}\t${c.pos}`)
    if (match) byLP++
    else {
      match = flelexByLemma.get(c.lemma) ?? flelexByLemma.get(lemma)
      if (match) {
        byL++
        decisions.push({
          category: 'CEFR level taken from another part of speech',
          score,
          text: `"${c.lemma}" (${c.pos}) has no FLELex ${c.pos} entry, so it uses the FLELex ${match.pos} entry: ${match.level}.`,
        })
      }
    }
    const levelIsEstimated = !match
    if (levelIsEstimated) estimated++
    const level = (match ? match.level : estimateLevel(rank)) as Level

    const keptNote = KEPT_BUT_DEBATABLE.get(c.lemma)
    if (keptNote) decisions.push({ category: 'Kept although debatable', score, text: `"${c.lemma}" (${c.pos}) is kept: ${keptNote}.` })
    if (c.pos === 'other') {
      decisions.push({ category: 'Odd tag', score, text: `"${c.lemma}" has the unusual tag ${[...c.cgrams].join('/')}, mapped to pos "other".` })
    }
    if (c.cgrams.size > 1) {
      decisions.push({ category: 'Merge: same tag', score, text: `"${c.lemma}": Lexique tags ${[...c.cgrams].join(' + ')} merged into one ${c.pos} (frequencies added).` })
    }

    const posCode = { noun: 'n', verb: 'v', adj: 'adj', adv: 'adv', pron: 'pron', prep: 'prep', conj: 'conj', det: 'det', other: 'other' }[c.pos]
    const id = itemId('fr', `${lemma.replaceAll(' ', '_')}-${posCode}`)
    if (usedIds.has(id)) throw new Error(`Duplicate id ${id}`)
    usedIds.add(id)

    perLevel[level] ??= { total: 0, estimated: 0 }
    perLevel[level].total++
    if (levelIsEstimated) perLevel[level].estimated++

    const word: RawWord = {
      id, rank, lemma, pos: c.pos, ...(gender ? { gender } : {}), level,
      levelEstimated: levelIsEstimated, score: round(score), freqFilms: round(c.freqFilms), freqBooks: round(c.freqBooks),
    }
    words.push(word)
  })

  return {
    words, removedList: removedScores.filter((r) => r.score >= cutoffScore).sort((a, b) => b.score - a.score), rowsRead: lexique.rowsRead, lemmaTagGroups: lexique.entries.length, removedAll, removedInTop,
    mergedSameTag, mergedInflected, mergedDetPron, afterCleaning: byLemmaPos.size, genderUnknown,
    flelexByLemmaPos: byLP, flelexByLemmaOnly: byL, estimated, perLevel, decisions,
  }
}
