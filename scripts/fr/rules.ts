/*
  Hand-made cleaning lists. Lexique has no "proper noun" or "abbreviation" tag,
  so the words below were found by reading the ranked list and are written down here.
  To veto a removal or merge, delete the line and run "npm run build:wordlist:fr".
*/

// Interjections and onomatopoeia that Lexique does not already tag as ONO.
export const INTERJECTIONS = new Set<string>([
  'ah', 'oh', 'hein', 'euh', 'hé', 'ben', 'bah', 'ouais', 'ouf', 'hum', 'hop', 'zut', 'pff', 'chut', 'bof',
  'ouh', 'oups', 'aïe', 'hourra', 'eh', 'ha', 'ho', 'hmm', 'mmm', 'ok', 'okay',
])

// Lexique tags these as interjections (ONO) but they are useful words, so they stay (as part of speech "other").
export const KEPT_INTERJECTIONS = new Set<string>(['allô', 'hélas', 'mince', 'halte', 'bravo'])

// Numerals that Lexique does not tag as ADJ:num.
export const NUMERALS = new Set<string>(['cent', 'mille', 'million', 'milliard', 'zéro'])

// Abbreviations and acronyms (and "etc").
export const ABBREVIATIONS = new Set<string>(['mme', 'mlle', 'com', 'etc', 'hippo'])

// Proper nouns (first names and the like). Lexique has very few: most names are not in it at all.
export const PROPER_NOUNS = new Set<string>(['thomas', 'virginie', 'ève', 'führer', 'zingaro'])

/*
  Wrong tags: a lemma with a part of speech it does not really have ("pour" as a noun,
  "quoi" as an adjective). Written as "lemma|pos"; the same lemma with its real tag stays.
*/
export const TAGGING_NOISE = new Set<string>([
  'pour|noun', 'par|noun', 'ne|noun', 'ça|noun', 'plus|noun', 'moins|noun', 'moi|noun', 'quant|noun', 'tard|noun',
  'fur et à mesure|noun', 'y|noun', 'to|noun', 'for|noun', 'drifter|noun', 'galer|noun', 'in|adj', 'quoi|adj', 'qu|pron', 'qu|conj',
  // "Oublie ça !": the verb form tagged as a noun
  'oublie|noun',
  // "sur" as an adjective (sour) is rare: these are the preposition, or sûr without its accent (sûr is in the list)
  'sur|adj',
  // "mon cher": the adjective used as a noun (cher is in the list as an adjective and an adverb)
  'cher|noun',
  // "je pars": the verb form of partir tagged as a noun
  'pars|noun',
])

// The only real one-letter words. Other one-letter lemmas are letters or cut-off elisions (t', d', s', c', l').
export const ONE_LETTER_WORDS = new Set<string>(['à|prep', 'y|pron'])

/*
  Slurs against a group of people. They are frequent in film subtitles, but a word list for
  drills should not ask the learner to produce them. General vulgar words (connard, putain...)
  stay, with a note saying so.
*/
export const SLURS = new Set<string>(['nègre', 'pédé', 'boche'])

/*
  Lexique writes œ as "oe" (oeil, coeur). These words get their real spelling in the word list.
*/
export const SPELLING_FIXES = new Map<string, string>([
  ['oeil', 'œil'], ['coeur', 'cœur'], ['soeur', 'sœur'], ['oeuvre', 'œuvre'], ['oeuf', 'œuf'], ['voeu', 'vœu'],
  ['manoeuvre', 'manœuvre'], ['noeud', 'nœud'], ['choeur', 'chœur'], ['boeuf', 'bœuf'], ['moeurs', 'mœurs'],
])

/*
  Inflected forms that Lexique lists as separate lemmas (la, les -> le; sa, ses -> son; quelle -> quel ...).
  They are merged into the base word. Keys may be "lemma" or "lemma|pos" when the same
  spelling is also a real word in another part of speech (nouvelle = news, a noun).
*/
export const LEMMA_RENAMES = new Map<string, string>([
  ['la', 'le'], ['les', 'le'], ['une', 'un'], ['des|det', 'un'],
  ['elles', 'elle'], ['ils', 'il'],
  ['sa', 'son'], ['ses', 'son'], ['ma', 'mon'], ['mes', 'mon'], ['ta', 'ton'], ['tes', 'ton'],
  ['leurs', 'leur'], ['nos', 'notre'], ['vos', 'votre'],
  ['cette', 'ce'], ['ces', 'ce'], ['cet', 'ce'],
  ['quelle', 'quel'], ['quels', 'quel'], ['quelles', 'quel'],
  ['telle', 'tel'], ['tels', 'tel'], ['telles', 'tel'],
  ['mêmes', 'même'], ['toute', 'tout'], ['toutes', 'tout'], ['tous', 'tout'],
  ['aucune', 'aucun'], ['nulle', 'nul'], ['uns', 'un'], ['unes', 'un'],
  ['mienne', 'mien'], ['miens', 'mien'], ['miennes', 'mien'], ['sienne', 'sien'], ['siens', 'sien'],
  ['tienne', 'tien'], ['nôtres', 'nôtre'], ['vôtres', 'vôtre'],
  ['celle', 'celui'], ['ceux', 'celui'], ['celles', 'celui'],
  ['celle-là', 'celui-là'], ['ceux-là', 'celui-là'], ['celles-là', 'celui-là'],
  ['celle-ci', 'celui-ci'], ['ceux-ci', 'celui-ci'], ['celles-ci', 'celui-ci'],
  ['laquelle', 'lequel'], ['lesquels', 'lequel'], ['lesquelles', 'lequel'],
  ['auxquels', 'auquel'], ['auxquelles', 'auquel'], ['desquels', 'duquel'], ['desquelles', 'duquel'],
  ['autres', 'autre'], ['certains', 'certain'], ['certaines', 'certain'], ['quelques', 'quelque'],
  ['nouvelle|adj', 'nouveau'], ['nouvel|adj', 'nouveau'], ['vieil|adj', 'vieux'], ['bel|adj', 'beau'],
  ["l'un", 'un'], ["l'une", 'un'], ["d'autres", 'autre'], ['la plupart des', 'la plupart'], ['allo', 'allô'],
  ['mou,mol', 'mou'], ['continue|adj', 'continu'],
])

/** Words that are interjection-like or vulgar but are kept; shown to the learner as debatable. */
export const KEPT_BUT_DEBATABLE = new Map<string, string>([
  ['bonjour', 'greeting tagged as a noun'], ['bonsoir', 'greeting tagged as a noun'], ['salut', 'greeting tagged as a noun'],
  ['merci', 'thanks tagged as a noun'], ['adieu', 'farewell tagged as a noun'], ['pardon', 'apology tagged as a noun'],
  ['voilà', 'interjection-like'], ['voici', 'interjection-like'], ['super', 'slangy adjective/noun'], ['allô', 'phone greeting'], ['hélas', 'interjection'], ['mince', 'interjection'], ['halte', 'interjection'], ['bravo', 'interjection'],
  ['aujourd\'hui', 'contains an apostrophe'], ['quelqu\'un', 'contains an apostrophe'], ['parce que', 'two-word conjunction'], ['d\'abord', 'contains an apostrophe'], ['c\'est-à-dire', 'a whole phrase'], ['est-ce que', 'a question phrase'],
  ['putain', 'vulgar word'], ['merde', 'vulgar word'], ['con', 'vulgar word'], ['connard', 'vulgar word'],
  ['salope', 'vulgar word'], ['salaud', 'vulgar word'], ['pute', 'vulgar word'], ['bordel', 'vulgar word'],
])
