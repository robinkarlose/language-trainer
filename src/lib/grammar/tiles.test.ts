import { describe, expect, it } from 'vitest'
import { seededRandom } from '../quiz/random.ts'
import { checkTiles, sentenceTiles, shuffleTiles } from './tiles.ts'

describe('sentence tiles', () => {
  it('are the words as written, punctuation with its word, the first capital kept', () => {
    expect(sentenceTiles("Hier, j'ai enfin vu « Amélie » au cinéma ?")).toEqual(['Hier,', "j'ai", 'enfin', 'vu', '« Amélie »', 'au', 'cinéma ?'])
  })

  it('keep quoted speech and a dialogue dash with the words they open', () => {
    const speech = '« Je te rembourserai », a-t-il promis.'
    expect(sentenceTiles(speech)).toEqual(['« Je', 'te', 'rembourserai »,', 'a-t-il', 'promis.'])
    expect(checkTiles(sentenceTiles(speech).join(' '), [speech]).kind).toBe('correct')
    const reply = 'Qui est-ce ? — C’est mon voisin.'
    expect(sentenceTiles(reply)).toEqual(['Qui', 'est-ce ?', '— C’est', 'mon', 'voisin.'])
    expect(checkTiles(sentenceTiles(reply).join(' '), [reply]).kind).toBe('correct')
  })

  it('shuffle into an order that is never the answer', () => {
    const tiles = sentenceTiles('Elle part demain.')
    for (let seed = 0; seed < 50; seed++) {
      const shuffled = shuffleTiles(tiles, seededRandom(seed))
      expect([...shuffled].sort()).toEqual([...tiles].sort())
      expect(shuffled).not.toEqual(tiles)
    }
    // A random source that always keeps the order: the tiles are turned once instead.
    expect(shuffleTiles(['a', 'b', 'c'], () => 0.999)).toEqual(['b', 'c', 'a'])
  })

  it('cannot shuffle tiles that all look the same', () => {
    expect(shuffleTiles(['oui', 'Oui'], seededRandom(1))).toEqual(['oui', 'Oui'])
  })
})

describe('checking the tiles', () => {
  const model = 'Elle est partie hier soir.'

  it('accepts the model’s order, whatever the case of the tiles', () => {
    expect(checkTiles('Elle est partie hier soir.', [model])).toEqual({ kind: 'correct', expected: model })
    expect(checkTiles('elle est partie hier soir.', [model]).kind).toBe('correct')
  })

  it('refuses another order', () => {
    expect(checkTiles('Elle est partie soir. hier', [model])).toEqual({ kind: 'wrong', expected: model })
    expect(checkTiles('Elle est partie hier', [model]).kind).toBe('wrong')
  })

  it('accepts another answer made of exactly the same tiles, not one made of others', () => {
    const accepted = ['Il a vraiment bien joué.', 'Il a bien vraiment joué.']
    expect(checkTiles('Il a bien vraiment joué.', accepted)).toEqual({ kind: 'correct', expected: accepted[1] })
    // The same words, but the other answer has its stop on another word and its capital on another one: other tiles.
    const given = ['Je le lui ai donné hier.', 'Hier je le lui ai donné.']
    expect(checkTiles('hier. Je le lui ai donné', given).kind).toBe('wrong')
  })
})
