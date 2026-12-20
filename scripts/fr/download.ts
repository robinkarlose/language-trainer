/*
  Downloads the two raw French datasets into data/fr/raw/ (only when they are missing).
  We call the "curl" program that comes with Windows 10/11, macOS and Linux.
*/
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import path from 'node:path'

export const RAW_DIR = path.resolve(import.meta.dirname, '../../data/fr/raw')
export const LEXIQUE_TSV = path.join(RAW_DIR, 'Lexique383', 'Lexique383.tsv')
export const FLELEX_TSV = path.join(RAW_DIR, 'FleLex_TT_Beacco.tsv')

// URLs are also written down in data/fr/SOURCES.md
const LEXIQUE_URL = 'http://www.lexique.org/databases/Lexique383/Lexique383.zip'
const FLELEX_URL = 'https://cental.uclouvain.be/cefrlex/static/resources/fr/FleLex_TT_Beacco.tsv'
const USER_AGENT = 'LanguageTrainer/0.1 (personal study app)'

function curl(url: string, outputFile: string): void {
  console.log(`Downloading ${url}`)
  execFileSync('curl', ['--fail', '--silent', '--show-error', '--location', '--user-agent', USER_AGENT, '--output', outputFile, url], {
    stdio: 'inherit',
  })
}

/** Unzips with whichever tool works on this machine (tar, then unzip, then PowerShell). */
function unzip(zipFile: string, intoDir: string): void {
  const attempts: [string, string[]][] = [
    ['tar', ['-xf', zipFile, '-C', intoDir]],
    ['unzip', ['-o', '-q', zipFile, '-d', intoDir]],
    ['powershell', ['-NoProfile', '-Command', `Expand-Archive -Force -LiteralPath '${zipFile}' -DestinationPath '${intoDir}'`]],
  ]
  for (const [command, args] of attempts) {
    try {
      execFileSync(command, args, { stdio: 'ignore' })
      if (existsSync(LEXIQUE_TSV)) return
    } catch {
      // try the next tool
    }
  }
  throw new Error(`Could not unzip ${zipFile}: tar, unzip and PowerShell all failed.`)
}

export function ensureRawData(): void {
  mkdirSync(RAW_DIR, { recursive: true })
  if (!existsSync(LEXIQUE_TSV)) {
    const zipFile = path.join(RAW_DIR, 'Lexique383.zip')
    curl(LEXIQUE_URL, zipFile)
    unzip(zipFile, RAW_DIR)
    rmSync(path.join(RAW_DIR, '__MACOSX'), { recursive: true, force: true }) // junk folder inside the zip
  }
  if (!existsSync(FLELEX_TSV)) curl(FLELEX_URL, FLELEX_TSV)
}
