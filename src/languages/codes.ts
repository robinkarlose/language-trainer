/*
  The languages the app teaches, by code. Codes are ISO 639-1 ("fr", later "de", "it")
  and double as the HTML lang attribute for text in that language.

  This file has no imports, so storage code and build scripts can use it
  without loading the language packs.
*/

/** Add a code here once its pack (src/languages/<code>.ts) and word data (data/<code>/) exist. */
export const LANGUAGE_CODES = ['fr'] as const

export type LanguageCode = (typeof LANGUAGE_CODES)[number]

export const DEFAULT_LANGUAGE: LanguageCode = 'fr'

export function isLanguageCode(value: unknown): value is LanguageCode {
  return typeof value === 'string' && (LANGUAGE_CODES as readonly string[]).includes(value)
}

/*
  Every item id starts with its language code and a colon, for example "fr:prendre-v".
  Progress for all languages is saved side by side, and the same word can exist in two
  languages ("radio" is French and Italian), so the code keeps the ids apart.
*/

/** "fr" + "prendre-v" gives "fr:prendre-v". */
export function itemId(language: LanguageCode, localId: string): string {
  return `${language}:${localId}`
}

/*
  A conjugation item is one verb in one tense: "fr:conj:recevoir:passe-compose".
  Every other id is a word.
*/

export function conjugationId(language: LanguageCode, verbId: string, tense: string): string {
  return itemId(language, `conj:${verbId}:${tense}`)
}

export function isConjugationId(id: string): boolean {
  return languageOfItem(id) !== undefined && id.slice(id.indexOf(':') + 1).startsWith('conj:')
}

/** The language an item id belongs to: "fr" for "fr:prendre-v". Undefined if it has no known code. */
export function languageOfItem(id: string): LanguageCode | undefined {
  const colon = id.indexOf(':')
  if (colon === -1) return undefined
  const code = id.slice(0, colon)
  return isLanguageCode(code) ? code : undefined
}
