/*
  French: everything French-specific in one place (articles, special letters, voice, data sources).
*/
import { normalise } from '../lib/answers.ts'
import type { Gender } from '../lib/types.ts'
import type { LanguagePack } from './types.ts'

/** Nouns starting with a vowel sound take "l'" instead of "le"/"la". */
const VOWEL_START = /^[aeiouyàâäéèêëîïôöùûüœæh]/

/*
  Nouns whose h is "aspirated": no "l'", so "le héros", "la honte".
  The ones in the word list plus other common ones. The rest (l'homme, l'heure) elide.
*/
const ASPIRATED_H = new Set([
  'hache', 'haie', 'haillon', 'haine', 'hall', 'halle', 'halte', 'hamac', 'hameau', 'hamburger', 'hampe', 'hanche',
  'handicap', 'hangar', 'hanneton', 'hantise', 'harangue', 'haras', 'harcèlement', 'harem', 'hareng', 'hargne',
  'haricot', 'harnais', 'harpe', 'hasard', 'hâte', 'hausse', 'haut', 'hauteur', 'havre', 'hennissement', 'hérisson',
  'hernie', 'héron', 'héros', 'hêtre', 'heurt', 'hibou', 'hiérarchie', 'hochet', 'hockey', 'homard', 'honte',
  'hoquet', 'horde', 'hors', 'hotte', 'houblon', 'houle', 'housse', 'hublot', 'huée', 'huit', 'huitaine', 'hurlement',
  'hussard', 'hutte',
])

/** Words starting with a vowel that still take "le"/"la": le onze, le oui, la ouate. */
const NO_ELISION = new Set(['onze', 'onzième', 'oui', 'ouate', 'ouistiti'])

/** True when "le"/"la" become "l'" before this noun. */
function elides(noun: string): boolean {
  const text = normalise(noun)
  if (!VOWEL_START.test(text)) return false
  // the first part decides: "haut-parleur" is like "haut"
  const firstPart = text.split(/[\s-]/)[0]
  if (NO_ELISION.has(firstPart)) return false
  if (text.startsWith('h')) return !ASPIRATED_H.has(firstPart)
  // y before a vowel sounds like a consonant: le yaourt, le yacht
  if (/^y[aeiouyàâäéèêëîïôöùûü]/.test(text)) return false
  return true
}

function articleFor(noun: string, gender: Gender): string {
  if (elides(noun)) return "l'"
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

  loadGrammar: () => import('./fr/grammar/index.ts').then((module) => module.frenchGrammar),

  foldSpelling: (text) => text.replace(/œ/g, 'oe').replace(/æ/g, 'ae'),

  articleFor,

  withArticle(noun, gender) {
    const article = articleFor(noun, gender)
    return article.endsWith("'") ? `${article}${noun}` : `${article} ${noun}`
  },

  nounDisplay(noun, gender) {
    // "l'" hides the gender, so show it: "l'arbre (m)"
    return elides(noun) ? `l'${noun} (${gender})` : french.withArticle(noun, gender)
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
    if (article === "l'" && !elides(noun)) return 'invalid'
    const typedGender = genderOfArticle(article)
    if (typedGender !== null && gender !== 'm/f' && typedGender !== gender) return 'wrong-gender'
    return 'ok'
  },
}
