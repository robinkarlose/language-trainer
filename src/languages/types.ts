/*
  What the app needs to know about one language. Screens and logic stay language-neutral
  and get these from the current language (useLanguage() in src/state/hooks.ts).
*/
import type { GrammarPack } from '../lib/grammar/types.ts'
import type { Gender } from '../lib/types.ts'
import type { LanguageCode } from './codes.ts'

/** A data source credited on the Credits page. */
export type DataSource = {
  name: string
  /** The authors */
  by: string
  /** What the app uses it for */
  use: string
  url: string
  license: string
  licenseUrl: string
}

/** How a typed article fits a noun: "la maison" is ok, "le maison" a wrong gender, "l'maison" invalid. */
export type ArticleFit = 'ok' | 'wrong-gender' | 'invalid'

export type LanguagePack = {
  code: LanguageCode
  /** English name, e.g. "French" */
  name: string
  /** The language's own name, e.g. "Français" */
  nativeName: string
  /** Voice for the Web Speech API, e.g. "fr-FR" */
  speechLang: string
  /** Shown above the home page title, e.g. "Bonjour !" */
  greeting: string
  /** How many words the list has (the top N by frequency) */
  wordCount: number
  /** Ends the sentence "ranked by ..." on the General page */
  rankedBy: string
  /** Letters for the accent bar under typed answers */
  specialLetters: readonly string[]
  /** Where the word data and levels come from, for the Credits page */
  sources: readonly DataSource[]

  /** The grammar section, loaded only when opened. A language without it has no Grammar link. */
  loadGrammar?: () => Promise<GrammarPack>

  /**
   * Spellings that count as the same when checking typed answers, applied after lower-casing.
   * French: "œ" and "oe". German will add "ä" and "ae", "ß" and "ss".
   */
  foldSpelling(text: string): string
  /** The definite article shown with a noun: "le", "la", "l'", or "le/la" for either gender */
  articleFor(noun: string, gender: Gender): string
  /** The noun with its article: "la maison", "l'arbre" */
  withArticle(noun: string, gender: Gender): string
  /**
   * How a noun is shown in lists and on cards: "la maison", "le/la collègue", and when the
   * article hides the gender, the gender after it: "l'arbre (m)".
   */
  nounDisplay(noun: string, gender: Gender): string
  /**
   * Splits a leading article off: "La maison" gives { article: "la", rest: "maison" }.
   * The article comes back in lower case and the rest as written. No article gives article: null.
   */
  splitArticle(text: string): { article: string | null; rest: string }
  /** Whether a typed article (as splitArticle returns it) fits the noun and its gender */
  checkArticle(article: string, noun: string, gender: Gender): ArticleFit
}
