import { describe, expect, it } from 'vitest'
import {
  DEFAULT_LANGUAGE,
  LANGUAGES,
  LANGUAGE_CODES,
  french,
  getLanguage,
  isLanguageCode,
  itemId,
  languageOfItem,
} from './index.ts'

describe('language codes and item ids', () => {
  it('has a pack for every code, with matching codes', () => {
    for (const code of LANGUAGE_CODES) expect(getLanguage(code).code).toBe(code)
    expect(Object.keys(LANGUAGES).sort()).toEqual([...LANGUAGE_CODES].sort())
    expect(isLanguageCode(DEFAULT_LANGUAGE)).toBe(true)
  })

  it('recognises only known codes', () => {
    expect(isLanguageCode('fr')).toBe(true)
    expect(isLanguageCode('xx')).toBe(false)
    expect(isLanguageCode(undefined)).toBe(false)
  })

  it('puts the language code in front of item ids and reads it back', () => {
    expect(itemId('fr', 'prendre-v')).toBe('fr:prendre-v')
    expect(languageOfItem('fr:prendre-v')).toBe('fr')
    expect(languageOfItem('fr:grammar:passé-composé')).toBe('fr')
    expect(languageOfItem('prendre-v')).toBeUndefined()
    expect(languageOfItem('xx:prendre-v')).toBeUndefined()
  })
})

describe('French', () => {
  it('builds articles, eliding before a vowel or h', () => {
    expect(french.withArticle('maison', 'f')).toBe('la maison')
    expect(french.withArticle('livre', 'm')).toBe('le livre')
    expect(french.withArticle('arbre', 'm')).toBe("l'arbre")
    expect(french.withArticle('école', 'f')).toBe("l'école")
    expect(french.withArticle('œil', 'm')).toBe("l'œil")
    expect(french.withArticle('homme', 'm')).toBe("l'homme")
    expect(french.articleFor('collègue', 'm/f')).toBe('le/la')
  })

  it('keeps le/la before an aspirated h, y + vowel and onze', () => {
    expect(french.withArticle('héros', 'm')).toBe('le héros')
    expect(french.withArticle('honte', 'f')).toBe('la honte')
    expect(french.withArticle('haut-parleur', 'm')).toBe('le haut-parleur')
    expect(french.withArticle('hiver', 'm')).toBe("l'hiver")
    expect(french.withArticle('yaourt', 'm')).toBe('le yaourt')
    expect(french.withArticle('onze', 'm')).toBe('le onze')
  })

  it('shows nouns with their article, and the gender when l\' hides it', () => {
    expect(french.nounDisplay('maison', 'f')).toBe('la maison')
    expect(french.nounDisplay('arbre', 'm')).toBe("l'arbre (m)")
    expect(french.nounDisplay('collègue', 'm/f')).toBe('le/la collègue')
    expect(french.nounDisplay('artiste', 'm/f')).toBe("l'artiste (m/f)")
    expect(french.nounDisplay('héros', 'm')).toBe('le héros')
  })

  it('splits a leading article off, keeping the rest as written', () => {
    expect(french.splitArticle('La Maison')).toEqual({ article: 'la', rest: 'Maison' })
    expect(french.splitArticle('l’arbre')).toEqual({ article: "l'", rest: 'arbre' })
    expect(french.splitArticle('une maison')).toEqual({ article: 'une', rest: 'maison' })
    expect(french.splitArticle('maison')).toEqual({ article: null, rest: 'maison' })
  })

  it('checks whether a typed article fits', () => {
    expect(french.checkArticle('la', 'maison', 'f')).toBe('ok')
    expect(french.checkArticle('le', 'maison', 'f')).toBe('wrong-gender')
    expect(french.checkArticle("l'", 'maison', 'f')).toBe('invalid')
    expect(french.checkArticle('les', 'maison', 'f')).toBe('ok')
    expect(french.checkArticle('la', 'collègue', 'm/f')).toBe('ok')
    expect(french.checkArticle("l'", 'héros', 'm')).toBe('invalid')
    expect(french.checkArticle('le', 'héros', 'm')).toBe('ok')
    expect(french.checkArticle("l'", 'hiver', 'm')).toBe('ok')
  })

  it('folds œ and æ into oe and ae', () => {
    expect(french.foldSpelling('cœur')).toBe('coeur')
    expect(french.foldSpelling('ex æquo')).toBe('ex aequo')
  })
})
