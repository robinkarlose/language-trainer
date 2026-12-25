/*
  Small helpers for showing and checking words, shared by the screens and the quiz.
*/
import type { LanguagePack } from '../languages/types.ts'
import { normalise, stripAccents } from './answers.ts'
import type { ItemProgress } from './srs.ts'
import type { Gender, ItemStatus, PartOfSpeech, WordEntry } from './types.ts'

/** The display form without the gender note at the end: "l'arbre (m)" gives "l'arbre". Used for audio. */
export function spokenText(word: WordEntry): string {
  return word.display.replace(/\s*\([^)]*\)\s*$/, '').trim()
}

/** The word without its article or gender note: "les vacances (f)" gives "vacances", "le/la collègue" gives "collègue". */
export function bareDisplay(word: WordEntry, language: LanguagePack): string {
  const spoken = spokenText(word)
  if (word.pos !== 'noun') return spoken
  const withoutBoth = spoken.replace(/^\S+\/\S+\s+/, '') // "le/la collègue"
  return language.splitArticle(withoutBoth).rest
}

/** The noun without an article, in case the data has "la maison" as a lemma. */
export function bareLemma(word: WordEntry, language: LanguagePack): string {
  return word.pos === 'noun' ? language.splitArticle(word.lemma.trim()).rest : word.lemma.trim()
}

/**
 * Every spelling accepted when the learner types the word: the dictionary form and, if different,
 * the form shown in the app ("vacance" and "vacances"; "souvenir" and "se souvenir").
 */
export function answerForms(word: WordEntry, language: LanguagePack): string[] {
  const forms = [bareLemma(word, language), bareDisplay(word, language)].filter((form) => form !== '')
  return [...new Set(forms)]
}

export const GENDER_NAMES: Record<Gender, string> = { m: 'masculine', f: 'feminine', 'm/f': 'masculine or feminine' }

/** What the learner sees for each status. "review" is shown as learning: it is still being learned. */
export const STATUS_LABELS: Record<ItemStatus, string> = {
  new: 'New',
  learning: 'Learning',
  review: 'Learning',
  mastered: 'Mastered',
  known: 'Known',
}

/** The status to show for a word's progress (undefined progress = never studied). */
export function statusOf(progress: ItemProgress | undefined): ItemStatus {
  return progress?.status ?? 'new'
}

/** Lower case without accents, for searching: "École" and "ecole" match. */
export function searchable(text: string): string {
  return stripAccents(normalise(text))
}

/**
 * What a search looks in: the word, its dictionary form and its meanings, ready to search.
 * Lists work it out once per word rather than on every key press.
 */
export function searchText(word: WordEntry): string {
  // \u0001 keeps the parts apart (searchable leaves it alone), so a search never matches across two.
  return searchable([word.display, word.lemma, ...word.meanings].join('\u0001'))
}

/** True when the word, its dictionary form or one of its meanings contains the search text. */
export function wordMatches(word: WordEntry, query: string): boolean {
  const wanted = searchable(query)
  return wanted === '' || searchText(word).includes(wanted)
}

export const POS_NAMES: Record<PartOfSpeech, string> = {
  noun: 'noun',
  verb: 'verb',
  adj: 'adjective',
  adv: 'adverb',
  pron: 'pronoun',
  prep: 'preposition',
  conj: 'conjunction',
  det: 'determiner',
  other: 'expression',
}
