/*
  French: everything French-specific in one place (articles, special letters, voice, data sources).
*/
import { normalise } from '../lib/answers.ts'
import type { Gender } from '../lib/types.ts'
import type { LanguagePack } from './types.ts'

/** Nouns starting like this take "l'" instead of "le"/"la". */
const VOWEL_START = /^[aeiouyàâäéèêëîïôöùûüœæ]|^h/

function articleFor(noun: string, gender: Gender): string {
  if (VOWEL_START.test(normalise(noun))) return "l'"
  if (gender === 'm/f') return 'le/la'
  return gender === 'm' ? 'le' : 'la'
}

/** Which gender an article belongs to. null means it fits any noun (l', les). */
function genderOfArticle(article: string): 'm' | 'f' | null {
  if (article === 'le' || article === 'un') return 'm'
  if (article === 'la' || article === 'une') return 'f'
  return null
}

export const french: LanguagePack = {
  code: 'fr',
  name: 'French',
  nativeName: 'Français',
  speechLang: 'fr-FR',
  greeting: 'Bonjour\u00a0!',
  wordCount: 5000,
  rankedBy: 'how often they appear in French films and books',
  specialLetters: ['é', 'è', 'ê', 'à', 'â', 'ç', 'ô', 'û', 'î', 'ï', 'ë', 'ù', 'œ'],
  sources: [
    {
      name: 'Lexique 3.83',
      by: 'Boris New and Christophe Pallier',
      use: 'Word frequencies from French film subtitles and books, plus lemmas, parts of speech and gender.',
      url: 'https://lexique.org',
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
    },
    {
      name: 'FLELex',
      by: 'Thomas François, Núria Gala, Patrick Watrin and Cédrick Fairon (CENTAL, UCLouvain)',
      use: 'CEFR levels (A1 to C2) for French words.',
      url: 'https://cental.uclouvain.be/cefrlex/flelex/',
      license: 'CC BY-NC-SA 4.0 (non-commercial use only)',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    },
  ],

  foldSpelling: (text) => text.replace(/œ/g, 'oe').replace(/æ/g, 'ae'),

  articleFor,

  withArticle(noun, gender) {
    const article = articleFor(noun, gender)
    return article.endsWith("'") ? `${article}${noun}` : `${article} ${noun}`
  },

  splitArticle(text) {
    const elided = /^l['’ʼ]\s*(.+)$/i.exec(text)
    if (elided) return { article: "l'", rest: elided[1] }
    const spaced = /^(le|la|les|un|une)\s+(.+)$/i.exec(text)
    if (spaced) return { article: spaced[1].toLowerCase(), rest: spaced[2] }
    return { article: null, rest: text }
  },

  checkArticle(article, noun, gender) {
    // "l'" only goes before a vowel or h
    if (article === "l'" && !VOWEL_START.test(normalise(noun))) return 'invalid'
    const typedGender = genderOfArticle(article)
    if (typedGender !== null && gender !== 'm/f' && typedGender !== gender) return 'wrong-gender'
    return 'ok'
  },
}
