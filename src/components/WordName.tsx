import type { Gender, WordEntry } from '../lib/types.ts'
import { GENDER_NAMES, spokenText } from '../lib/words.ts'
import { useLanguage } from '../state/index.ts'

const GENDER_STYLES: Record<Gender, string> = {
  m: 'border-masc/50 text-masc',
  f: 'border-fem/50 text-fem',
  'm/f': 'border-line text-fg-muted',
}

/** The small coloured gender tag next to nouns (spec section 7): blue m, pink f. */
export function GenderTag({ gender, className = '' }: { gender?: Gender; className?: string }) {
  if (!gender) return null
  return (
    <span
      title={GENDER_NAMES[gender]}
      className={`inline-block shrink-0 rounded-md border px-1.5 font-sans text-xs leading-5 font-semibold not-italic ${GENDER_STYLES[gender]} ${className}`}
    >
      <span className="sr-only">{GENDER_NAMES[gender]}</span>
      <span aria-hidden="true">{gender}</span>
    </span>
  )
}

/** A word as the learner sees it: "la maison" plus the gender tag for nouns ("l'arbre" + m). */
export default function WordName({ word, className = '' }: { word: WordEntry; className?: string }) {
  const language = useLanguage()
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-2 gap-y-1 ${className}`}>
      <span lang={language.code}>{spokenText(word)}</span>
      {word.pos === 'noun' && <GenderTag gender={word.gender} />}
    </span>
  )
}
