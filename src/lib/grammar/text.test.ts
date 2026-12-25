import { describe, expect, it } from 'vitest'
import { matchesVerb, parseRich, plainText, sameAnswer } from './text.ts'

describe('rich text', () => {
  it('reads bold and italic marks', () => {
    expect(parseRich('J\'**ai reçu** (*avoir*)')).toEqual([
      { type: 'text', text: "J'" },
      { type: 'bold', parts: [{ type: 'text', text: 'ai reçu' }] },
      { type: 'text', text: ' (' },
      { type: 'italic', parts: [{ type: 'text', text: 'avoir' }] },
      { type: 'text', text: ')' },
    ])
  })

  it('leaves a lone or escaped star', () => {
    expect(plainText('protéger* changes')).toBe('protéger* changes')
    expect(plainText('\\* *protéger* changes twice')).toBe('* protéger changes twice')
  })
})

describe('search and typed answers', () => {
  it('finds a verb without accents, by either language', () => {
    const verb = { infinitive: 'être', meaning: 'to be' }
    expect(matchesVerb(verb, 'etre')).toBe(true)
    expect(matchesVerb(verb, 'TO BE')).toBe(true)
    expect(matchesVerb(verb, 'avoir')).toBe(false)
  })

  it('ignores case, spaces and the kind of apostrophe, but not accents', () => {
    expect(sameAnswer('  J’AI   reçu ', ["j'ai reçu"])).toBe(true)
    expect(sameAnswer('recu', ['reçu'])).toBe(false)
  })

  it('ignores a space after an apostrophe, on either side', () => {
    expect(sameAnswer("qu' elle", ["qu'elle"])).toBe(true)
    expect(sameAnswer('L’ homme', ["l'homme"])).toBe(true)
    expect(sameAnswer("l'homme", ["l' homme"])).toBe(true)
    expect(sameAnswer("qu' il", ["qu'elle"])).toBe(false)
  })
})
