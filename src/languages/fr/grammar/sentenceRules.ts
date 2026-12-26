/*
  How typed French sentences are compared in the exercises (see src/lib/grammar/sentenceCheck.ts).
  The learner picks up genders by feel, so a word whose gender only follows a noun's is forgiven
  with the other gender:
    determiners   la table for le table, du for de la, cet for cette. L', ce and mon before a
                  vowel are in the same groups, so "le hôtel" or "ma amie" are forgiven too: the
                  learner knew the gender, or nearly.
    pronouns      celle for celui, la mienne for le mien, laquelle for lequel: they stand for a
                  noun and take its gender. Plural forms swap only with plural forms.
  Adjective and participle endings (allé / allée, content / contente) are not here: their
  agreement is what lessons teach, so the learner compares and decides.

  A missing accent is usually a slip (etait, eleve: right, mind the accents), but some accents
  are grammar and go to the comparison instead: a / à, ou / où, la / là, du / dû, des / dès,
  sur / sûr; a final é (parle / parlé, the présent against the participle); and the circumflex
  before a final t (fut / fût, the passé simple against the subjonctif imparfait).
*/
import type { GenderSwap, SentenceRules } from '../../../lib/grammar/types.ts'

/** After these, le, la and l' are object pronouns ("je la vois", "il ne l'aime pas"), whose gender is the point. */
const BEFORE_PRONOUNS = ['je', 'tu', 'il', 'elle', 'on', 'nous', 'vous', 'ils', 'elles', 'ne', 'me', 'te', 'se']

const DETERMINERS: GenderSwap[] = [
  { forms: ['le', 'la', "l'"], notAfter: BEFORE_PRONOUNS },
  { forms: ['un', 'une'] },
  { forms: ['ce', 'cet', 'cette'] },
  { forms: ['mon', 'ma'] },
  { forms: ['ton', 'ta'] },
  { forms: ['son', 'sa'] },
  { forms: ['du', 'de la', "de l'"] },
  { forms: ['au', 'à la', "à l'"] },
  { forms: ['quel', 'quelle'] },
  { forms: ['quels', 'quelles'] },
  { forms: ['aucun', 'aucune'] },
]

/**
 * Le mien / la mienne with its article, also after à and de (au mien, de la mienne): a lone
 * "mienne" after "le" is no gender slip but two words that disagree. Le nôtre / la nôtre, le
 * vôtre, le leur change only the article, which the determiners forgive.
 */
const POSSESSIVE_PRONOUNS: GenderSwap[] = ['mien', 'tien', 'sien'].flatMap((stem) =>
  [
    [`le ${stem}`, `la ${stem}ne`],
    [`au ${stem}`, `à la ${stem}ne`],
    [`du ${stem}`, `de la ${stem}ne`],
    [`les ${stem}s`, `les ${stem}nes`],
    [`aux ${stem}s`, `aux ${stem}nes`],
    [`des ${stem}s`, `des ${stem}nes`],
  ].map((forms) => ({ forms, pronoun: true })),
)

const PRONOUNS: GenderSwap[] = [
  ['celui', 'celle'],
  ['ceux', 'celles'],
  ['celui-ci', 'celle-ci'],
  ['celui-là', 'celle-là'],
  ['ceux-ci', 'celles-ci'],
  ['ceux-là', 'celles-là'],
  ['lequel', 'laquelle'],
  ['lesquels', 'lesquelles'],
  ['auquel', 'à laquelle'],
  ['duquel', 'de laquelle'],
  ['auxquels', 'auxquelles'],
  ['desquels', 'desquelles'],
  ['chacun', 'chacune'],
].map((forms) => ({ forms, pronoun: true }))

/** Words told apart only by an accent, both everyday grammar words. */
const ACCENT_PAIRS = new Set(['a à', 'ou où', 'la là', 'du dû', 'des dès', 'sur sûr', 'mur mûr', 'cru crû', 'tache tâche'])

/** After an apostrophe only the word counts: "jusqu'à" is "à". */
const lastWord = (word: string) => word.slice(Math.max(word.lastIndexOf("'"), word.lastIndexOf('’')) + 1)

/** `typed` and `model` differ only in accents (lower case). */
export function frenchAccentMatters(typed: string, model: string): boolean {
  const a = lastWord(typed)
  const b = lastWord(model)
  if (ACCENT_PAIRS.has(`${a} ${b}`) || ACCENT_PAIRS.has(`${b} ${a}`)) return true
  // A final é, és, ée or ées against e, es, ee, ees: parlé / parle, donnés / donnes
  const ending = /([eé])(e?s?)$/u
  const endA = a.match(ending)
  const endB = b.match(ending)
  if (endA && endB && endA[2] === endB[2] && endA[1] !== endB[1]) return true
  // A circumflex on i or u before a final t: fut / fût, eut / eût, fit / fît, vint / vînt. Not after
  // a or o: connaît / connait and coût / cout are the same word in the 1990 spelling.
  const hat = /(?<![ao])(?:([iu])|[îû])n?t$/u
  const hatA = a.match(hat)
  const hatB = b.match(hat)
  return Boolean(hatA && hatB && (hatA[1] === undefined) !== (hatB[1] === undefined))
}

export const SENTENCE_RULES: SentenceRules = {
  genderSwaps: [...DETERMINERS, ...POSSESSIVE_PRONOUNS, ...PRONOUNS],
  accentMatters: frenchAccentMatters,
}
