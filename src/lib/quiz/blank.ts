/*
  Blanking a word out of a sentence, for fill-in-the-blank and complete-the-phrase.
*/

export const BLANK = '_____'

const LETTER = /\p{L}/u

/**
 * Replaces the first whole-word match of `form` in `sentence` with a blank.
 * Ignores case and treats ’ like '. Returns null when the form is not in the sentence.
 */
export function blankOut(sentence: string, form: string): string | null {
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
    if (startsCleanly && endsCleanly) {
      return sentence.slice(0, index) + BLANK + sentence.slice(index + needle.length)
    }
    from = index + 1
  }
  return null
}
