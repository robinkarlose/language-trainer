import { describe, expect, it } from 'vitest'
import { sentenceKey } from './grammar/text.ts'
import { closestAnswer, sentenceTokens, wordDiff, wordDistance, type WordDiff } from './wordDiff.ts'

const texts = (sentence: string, splitElision = true) => sentenceTokens(sentence, { splitElision }).map((token) => token.text)
const keys = (sentence: string) => sentenceTokens(sentence).map((token) => token.key)
/** The marked words of each side. */
const marked = (diff: WordDiff) => ({
  typed: diff.typed.filter((part) => part.changed).map((part) => part.text),
  model: diff.model.filter((part) => part.changed).map((part) => part.text),
})
/** The sentence again, from its parts. */
const rebuilt = (parts: WordDiff['typed']) => parts.map((part, index) => (index > 0 ? part.space : '') + part.text).join('')

describe('sentence tokens', () => {
  it('keeps punctuation with its word, whatever the spacing', () => {
    expect(texts('Tu viens ce soir ?')).toEqual(['Tu', 'viens', 'ce', 'soir ?'])
    expect(texts('Il a dit : « Je viens. »')).toEqual(['Il', 'a', 'dit :', '« Je', 'viens. »'])
    expect(texts('— Bonjour, dit-elle.')).toEqual(['— Bonjour,', 'dit-elle.'])
    // A dialogue dash opens the reply, however it is typed
    expect(texts('Qui est-ce ? — C’est Paul.', false)).toEqual(['Qui', 'est-ce ?', '— C’est', 'Paul.'])
    expect(texts('Qui est-ce ? - C’est Paul.', false)).toEqual(['Qui', 'est-ce ?', '- C’est', 'Paul.'])
    expect(texts('Paul : « Je suis en retard. »', false)).toEqual(['Paul :', '« Je', 'suis', 'en', 'retard. »'])
    expect(texts('Hier, il pleuvait ; aujourd’hui, non !')).toEqual(['Hier,', 'il', 'pleuvait ;', 'aujourd’', 'hui,', 'non !'])
  })

  it('splits after an apostrophe only when asked, with no space between the parts', () => {
    expect(texts("J'ai vu l'hôtel.")).toEqual(["J'", 'ai', 'vu', "l'", 'hôtel.'])
    expect(sentenceTokens("l'hôtel").map((token) => token.space)).toEqual(['', ''])
    expect(texts("J'ai vu l'hôtel.", false)).toEqual(["J'ai", 'vu', "l'hôtel."])
  })

  it('compares like sentenceKey: case, commas, quotes, ’ and the final stop do not count, accents do', () => {
    expect(keys('« Hier, Œdipe l’a vu… »')).toEqual(['hier', 'oedipe', "l'", 'a', 'vu'])
    expect(keys('Tu viens ? Oui !')).toEqual(['tu', 'viens?', 'oui'])
    expect(keys('Il est là.')).not.toEqual(keys('Il est la.'))
    expect(keys('Qui est-ce ? — C’est Paul.')).toEqual(keys('Qui est-ce ? C’est Paul.'))
    expect(keys('Qui est-ce ? - C’est Paul.')).toEqual(keys('Qui est-ce ? C’est Paul.'))
    for (const sentence of [
      'Il a dit : « Je viens. »',
      'Hier, il pleuvait ; aujourd’hui, non !',
      "C'est l'été, n'est-ce pas ?",
      'Qui est-ce ? — C’est Paul.',
      'Qui est-ce ? -C’est Paul.',
      'Paul : « Je suis en retard. »',
    ]) {
      expect(keys(sentence).join(' ').replace(/' /g, "'")).toBe(sentenceKey(sentence))
    }
  })

  it('gives punctuation alone an empty key, and handles empty text', () => {
    expect(sentenceTokens('« »').map((token) => token.key)).toEqual([''])
    expect(sentenceTokens('   ')).toEqual([])
  })
})

describe('word diff', () => {
  it('marks only the words that differ, on each side', () => {
    const diff = wordDiff('Je suis allé au cinéma hier soir.', 'Je suis allée au cinéma hier.')
    // hier and hier. are the same word: the final stop does not count
    expect(marked(diff)).toEqual({ typed: ['allé', 'soir.'], model: ['allée'] })
  })

  it('marks a word whose accents differ', () => {
    expect(marked(wordDiff('Il est deja parti.', 'Il est déjà parti.'))).toEqual({ typed: ['deja'], model: ['déjà'] })
  })

  it('lines up an elided article with a full one', () => {
    expect(marked(wordDiff('Je cherche le hôtel.', "Je cherche l'hôtel."))).toEqual({ typed: ['le'], model: ["l'"] })
  })

  it('marks words added or missing, and moved words once', () => {
    expect(marked(wordDiff('Je ne sais.', 'Je ne sais pas.'))).toEqual({ typed: [], model: ['pas.'] })
    expect(marked(wordDiff('Souvent je vais au parc.', 'Je vais souvent au parc.'))).toEqual({ typed: ['Souvent'], model: ['souvent'] })
  })

  it('does not mark case, commas or the final stop', () => {
    expect(marked(wordDiff('hier il pleuvait', 'Hier, il pleuvait.'))).toEqual({ typed: [], model: [] })
  })

  it('keeps the spacing as written, so each side reads as typed', () => {
    const diff = wordDiff("Tu viens  ce soir ? J'arrive.", 'Tu viens ce soir ?')
    expect(rebuilt(diff.typed)).toBe("Tu viens  ce soir ? J'arrive.")
    expect(rebuilt(diff.model)).toBe('Tu viens ce soir ?')
  })
})

describe('closest answer', () => {
  it('counts the words that differ', () => {
    expect(wordDistance('Il est parti.', 'Il est parti.')).toBe(0)
    expect(wordDistance('Il est parti.', 'Elle est partie.')).toBe(4)
    expect(wordDistance('Il est parti hier.', 'Il est parti.')).toBe(1)
  })

  it('picks the answer with the fewest differences, the model first among equals', () => {
    const answers = ['Elle a enfin décidé de vendre sa voiture.', 'Elle a finalement décidé de vendre sa voiture.']
    expect(closestAnswer('Elle a finalement décidé vendre sa voiture.', answers)).toBe(answers[1])
    expect(closestAnswer('Quelque chose de tout autre.', answers)).toBe(answers[0])
  })
})
