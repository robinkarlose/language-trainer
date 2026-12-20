/*
  Blanking a word out of a sentence, for fill-in-the-blank and complete-the-phrase.
*/

export const BLANK = '_____'

const LETTER = /\p{L}/u

/**
 * Finds the first whole-word match of `form` in `sentence`, ignoring case and treating ’ like '.
 * Returns where it starts and ends, or null when the form is not in the sentence.
 */
export function findForm(sentence: string, form: string): { start: number; end: number } | null {
  if (form.trim() === '') return null
  const straight = (text: string) => text.replace(/[’ʼ]/g, "'").toLowerCase()
  const haystack = straight(sentence)
  const needle = straight(form.trim())

  let from = 0
  while (from <= haystack.length - needle.length) {
    const index = haystack.indexOf(needle, from)
    if (index === -1) return null
    const before = haystack[index - 1]
    const after = haystack[index + needle.length]
    const startsCleanly = before === undefined || !LETTER.test(before)
    const endsCleanly = after === undefined || !LETTER.test(after)
    if (startsCleanly && endsCleanly) return { start: index, end: index + needle.length }
    from = index + 1
  }
  return null
}

/** Replaces the first whole-word match of `form` in `sentence` with a blank. Null when the form is not there. */
export function blankOut(sentence: string, form: string): string | null {
  const found = findForm(sentence, form)
  return found ? sentence.slice(0, found.start) + BLANK + sentence.slice(found.end) : null
}

/** Splits a sentence around the word form, to show it highlighted: [before, form, after], or null. */
export function splitAroundForm(sentence: string, form: string): [string, string, string] | null {
  const found = findForm(sentence, form)
  return found ? [sentence.slice(0, found.start), sentence.slice(found.start, found.end), sentence.slice(found.end)] : null
}
