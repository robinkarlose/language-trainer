/*
  Builds the French word list: data/fr/wordlist.raw.json and data/fr/wordlist-check.md
  (spec sections 3.1 and 3.2).
  Run with:  npm run build:wordlist:fr
  Steps: download -> read -> clean -> merge -> rank -> attach CEFR level -> write files.
*/
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { ensureRawData, FLELEX_TSV, LEXIQUE_TSV } from './download.ts'
import { buildWordList } from './pipeline.ts'
import { readFlelex, readLexique } from './sources.ts'
import { renderReport } from './report.ts'

const DATA_DIR = path.resolve(import.meta.dirname, '../../data/fr')

ensureRawData()
const lexique = readLexique(LEXIQUE_TSV)
const flelex = readFlelex(FLELEX_TSV)
const result = buildWordList(lexique, flelex)

writeFileSync(path.join(DATA_DIR, 'wordlist.raw.json'), JSON.stringify(result.words, null, 1) + '\n')
writeFileSync(path.join(DATA_DIR, 'wordlist-check.md'), renderReport(result))
console.log(`Wrote ${result.words.length} words to data/fr/wordlist.raw.json and data/fr/wordlist-check.md`)
