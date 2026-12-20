/*
  All language packs by code.

  To add a language (German, say):
    1. write src/languages/de.ts (a LanguagePack, like fr.ts)
    2. add 'de' to LANGUAGE_CODES in codes.ts and register the pack below
    3. build its word data into data/de/ with a builder in scripts/de/
*/
import type { LanguageCode } from './codes.ts'
import { french } from './fr.ts'
import type { LanguagePack } from './types.ts'

export * from './codes.ts'
export type { ArticleFit, DataSource, LanguagePack } from './types.ts'
export { french }

export const LANGUAGES: Record<LanguageCode, LanguagePack> = {
  fr: french,
}

export function getLanguage(code: LanguageCode): LanguagePack {
  return LANGUAGES[code]
}
