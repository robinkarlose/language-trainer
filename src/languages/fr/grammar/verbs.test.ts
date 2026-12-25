import { describe, expect, it } from 'vitest'
import { conjugate } from './conjugate.ts'
import { findVerb, MORE_VERBS, TOP_50, VERBS } from './verbs.ts'

const verb = (infinitive: string) => findVerb(infinitive)!
const je = (infinitive: string) => {
  const result = conjugate(infinitive, 'present')
  return result.kind === 'persons' ? result.forms.je?.[0] : undefined
}

describe('the verb list', () => {
  it('has the top 50 and the ten more, in order', () => {
    expect(TOP_50).toHaveLength(50)
    expect(MORE_VERBS).toHaveLength(10)
    expect(TOP_50.slice(0, 4)).toEqual(['être', 'avoir', 'faire', 'aller'])
    expect(TOP_50[25]).toBe('s-asseoir')
    expect(MORE_VERBS[0]).toBe('pleuvoir')
    TOP_50.concat(MORE_VERBS).forEach((id, i) => expect(verb(id).rank).toBe(i + 1))
  })

  it('has each verb once, with links both ways', () => {
    expect(new Set(VERBS.map((v) => v.id)).size).toBe(VERBS.length)
    for (const v of VERBS) {
      expect(v.meaning, v.infinitive).toMatch(/^(to|can|must)\b/)
      for (const id of v.family) expect(findVerb(id)?.familyOf).toBe(v.id)
      if (v.familyOf) expect(findVerb(v.familyOf)?.family).toContain(v.id)
    }
  })

  it('puts verbs in their groups', () => {
    expect(verb('parler').group).toBe(1)
    expect(verb('finir').group).toBe(2)
    expect(verb('haïr').group).toBe(2)
    expect(verb('aller').group).toBe(3)
    for (const id of TOP_50) expect(verb(id).group).toBe(3)
  })

  it('knows the auxiliaries', () => {
    expect(verb('aller').auxiliary).toBe('être')
    expect(verb('se souvenir').auxiliary).toBe('être')
    expect(verb("s'enfuir").auxiliary).toBe('être')
    expect(verb('dormir').auxiliary).toBe('avoir')
    expect(verb("s'endormir").auxiliary).toBe('être')
    expect(verb('prévenir').auxiliary).toBe('avoir')
    expect(verb('devenir').auxiliary).toBe('être')
    expect(verb('paraître').auxiliary).toBe('avoir')
    expect(verb('apparaître').auxiliary).toBe('être')
    expect(verb('sortir').auxiliaryNote).toBe('avoir when it has a direct object')
  })

  it('derives the family verbs from their model', () => {
    expect(je('comprendre')).toBe('comprends')
    expect(je('cuire')).toBe('cuis')
    expect(je('inscrire')).toBe('inscris')
    expect(je('vaincre')).toBe('vaincs')
    expect(je('joindre')).toBe('joins')
    expect(je('apercevoir')).toBe('aperçois')
    expect(je('se souvenir')).toBe('me souviens')
    expect(verb('comprendre').familyOf).toBe('prendre')
    expect(verb('comprendre').pastParticiple).toBe('compris')
    expect(verb('cueillir').pastParticiple).toBe('cueilli')
  })

  it('applies the differences from the model', () => {
    const interdire = conjugate('interdire', 'present')
    expect(interdire.kind === 'persons' && interdire.forms.vous).toEqual(['interdisez'])
    const redire = conjugate('redire', 'present')
    expect(redire.kind === 'persons' && redire.forms.vous).toEqual(['redites'])
    const prevoir = conjugate('prévoir', 'futur-simple')
    expect(prevoir.kind === 'persons' && prevoir.forms.je).toEqual(['prévoirai'])
    const refaire = conjugate('refaire', 'subjonctif-present')
    expect(refaire.kind === 'persons' && refaire.forms.je).toEqual(['refasse'])
    expect(verb('interdire').note).toBe('but vous interdisez')
  })
})
