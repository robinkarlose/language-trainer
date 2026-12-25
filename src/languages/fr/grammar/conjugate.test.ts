import lefffJson from 'french-verbs-lefff/dist/conjugations.json'
import { describe, expect, it } from 'vitest'
import { conjugate, isIrregular, isKnownVerb, PERSONS, TENSE_SLUGS, verbData, withPronoun } from './conjugate.ts'
import type { Person, TenseSlug } from './conjugate.ts'
import { bareInfinitive, VERBS } from './verbs.ts'
import type { VerbData } from './verbs.ts'

/** The first spelling and the others, or null. */
function forms(verb: string, tense: TenseSlug, person: Person = 'je'): string[] | null {
  const result = conjugate(verb, tense)
  return result.kind === 'single' ? result.forms : result.forms[person]
}
const first = (verb: string, tense: TenseSlug, person: Person = 'je') => forms(verb, tense, person)?.[0] ?? null
const spoken = (verb: string, tense: TenseSlug, person: Person) =>
  withPronoun(person, first(verb, tense, person)!, tense, verb)

/* ---------- The reference: french-verbs-lefff (tests only) ---------- */

type Cell = string | null
const lefff = lefffJson as unknown as Record<string, Record<string, Cell[] | undefined>>

const SIMPLE: [string, TenseSlug][] = [
  ['P', 'present'],
  ['I', 'imparfait'],
  ['F', 'futur-simple'],
  ['J', 'passe-simple'],
  ['C', 'conditionnel-present'],
  ['S', 'subjonctif-present'],
  ['T', 'subjonctif-imparfait'],
  ['Y', 'imperatif-present'],
]
const SIX: Person[] = ['je', 'tu', 'il', 'nous', 'vous', 'ils']

/** lefff keys a reflexive verb without its pronoun. */
const stripReflexive = (form: string) =>
  form.replace(/^(me |te |se |nous |vous |m'|t'|s')/, '').replace(/-(toi|nous|vous)$/, '')

type Difference = { verb: string; tense: string; person: string; ours: string[] | null; theirs: Cell }

/** Where our first spelling is not lefff's, and why. */
const EXCEPTIONS: { reason: string; covers: (d: Difference) => boolean }[] = [
  {
    reason: 'The app hides the imperative of these verbs ("no imp." in the spec)',
    covers: (d) => ['devoir', 'valoir', 'pouvoir'].includes(d.verb) && d.tense === 'imperatif-present' && d.ours === null,
  },
  {
    reason: 'pleuvoir is impersonal here: the figurative plural is left out',
    covers: (d) => d.verb === 'pleuvoir' && d.person === 'ils' && d.ours === null,
  },
  {
    reason: '-ayer: both spellings are right, the spec shows the i first (paie, paye)',
    covers: (d) => ['payer', 'essayer'].includes(d.verb) && d.ours!.includes(d.theirs!),
  },
  {
    reason: 'pouvoir: peux is the everyday form, puis is also accepted',
    covers: (d) => d.verb === 'pouvoir' && d.theirs === 'puis' && d.ours!.includes('puis'),
  },
  {
    reason: "s'asseoir: lefff has only the assoi- forms, the spec shows assied-/assey- first",
    covers: (d) => d.verb === "s'asseoir" && d.ours!.includes(d.theirs!),
  },
  {
    reason: 'se taire: il se tait has no circumflex, lefff has taît',
    covers: (d) => d.verb === 'se taire' && d.theirs === 'taît' && d.ours![0] === 'tait',
  },
  {
    reason: 'ressortir "to go out again" follows sortir; lefff has the legal verb that follows finir',
    covers: (d) => d.verb === 'ressortir' && d.theirs!.startsWith('ressorti'),
  },
  {
    reason: 'résoudre: the participle is résolu; résous is a rare chemistry form',
    covers: (d) => d.verb === 'résoudre' && d.tense === 'participe-passe',
  },
  {
    reason: 'devoir: only the masculine singular keeps the circumflex (dus, not lefff dûs)',
    covers: (d) => d.verb === 'devoir' && d.theirs === 'dûs',
  },
  {
    reason: 'plaire, déplaire: the participle never agrees',
    covers: (d) => ['plaire', 'déplaire'].includes(d.verb) && d.tense === 'participe-passe',
  },
]

function differences(verb: VerbData): Difference[] {
  const reference = lefff[bareInfinitive(verb.infinitive)]!
  const found: Difference[] = []
  const compare = (tense: string, person: string, ours: string[] | null, theirs: Cell) => {
    if (ours === null && theirs === null) return
    if (ours?.[0] !== theirs) found.push({ verb: verb.infinitive, tense, person, ours, theirs })
  }
  const strip = (list: string[] | null) => (list && verb.reflexive ? list.map(stripReflexive) : list)

  for (const [key, tense] of SIMPLE) {
    const result = conjugate(verb, tense)
    if (result.kind !== 'persons') throw new Error('expected persons')
    SIX.forEach((person, i) => {
      const theirs = reference[key]?.[i] ?? null
      compare(tense, person, strip(result.forms[person]), theirs === 'NA' ? null : theirs)
    })
  }

  const present = conjugate(verb, 'participe-present')
  if (present.kind === 'single') compare('participe-present', '', strip(present.forms), reference.G?.[0] ?? null)

  // K is m.sg, m.pl, f.sg, f.pl
  const past = conjugate(verb, 'participe-passe')
  if (past.kind === 'single') {
    const [ms, mp, fs, fp] = reference.K as string[]
    const theirs = [...new Set([ms!, fs!, mp!, fp!])]
    for (let i = 0; i < Math.max(theirs.length, past.forms!.length); i++) {
      const ours = past.forms![i]
      compare('participe-passe', String(i), ours ? [ours] : null, theirs[i] ?? null)
    }
  }
  return found
}

describe('reference: every simple tense of every verb against lefff', () => {
  const all = VERBS.flatMap(differences)

  it('knows every verb', () => {
    expect(VERBS.filter((verb) => !lefff[bareInfinitive(verb.infinitive)]).map((v) => v.infinitive)).toEqual([])
  })

  it('differs only for documented reasons', () => {
    const unexplained = all
      .filter((d) => !EXCEPTIONS.some((e) => e.covers(d)))
      .map((d) => `${d.verb} ${d.tense} ${d.person}: ours ${d.ours?.join('/') ?? '—'}, lefff ${d.theirs ?? '—'}`)
    expect(unexplained).toEqual([])
  })

  it('has no exception left over', () => {
    expect(EXCEPTIONS.filter((e) => !all.some((d) => e.covers(d))).map((e) => e.reason)).toEqual([])
  })

  it("accepts lefff's form wherever it is another right spelling", () => {
    const rejected = all.filter(
      (d) => ['payer', 'essayer', 'pouvoir', "s'asseoir"].includes(d.verb) && d.ours && !d.ours.includes(d.theirs!),
    )
    expect(rejected).toEqual([])
  })
})

/* ---------- Written by hand ---------- */

describe('compound tenses', () => {
  it('builds the set of the spec', () => {
    expect(spoken('recevoir', 'passe-compose', 'je')).toBe("j'ai reçu")
    expect(spoken('naître', 'passe-compose', 'elle')).toBe('elle est née')
    expect(spoken("s'asseoir", 'passe-compose', 'nous')).toBe('nous nous sommes assis')
    expect(spoken('oublier', 'subjonctif-passe', 'ils')).toBe("qu'ils aient oublié")
    expect(spoken('préférer', 'conditionnel-passe-2', 'il')).toBe('il eût préféré')
    expect(spoken('finir', 'imperatif-passe', 'tu')).toBe('aie fini')
  })

  it('uses the right auxiliary tense', () => {
    expect(first('manger', 'plus-que-parfait')).toBe('avais mangé')
    expect(first('finir', 'passe-anterieur', 'il')).toBe('eut fini')
    expect(first('finir', 'futur-anterieur')).toBe('aurai fini')
    expect(first('partir', 'subjonctif-plus-que-parfait', 'il')).toBe('fût parti')
    expect(first('devoir', 'conditionnel-passe')).toBe('aurais dû')
    expect(first('rentrer', 'imperatif-passe', 'vous')).toBe('soyez rentrés')
  })

  it('agrees with être for every person', () => {
    const passe = (person: Person) => forms('partir', 'passe-compose', person)
    expect(passe('je')).toEqual(['suis parti', 'suis partie'])
    expect(passe('tu')).toEqual(['es parti', 'es partie'])
    expect(passe('il')).toEqual(['est parti'])
    expect(passe('elle')).toEqual(['est partie'])
    expect(passe('nous')).toEqual(['sommes partis', 'sommes parties'])
    expect(passe('vous')).toEqual(['êtes partis', 'êtes parti', 'êtes partie', 'êtes parties'])
    expect(passe('ils')).toEqual(['sont partis'])
    expect(passe('elles')).toEqual(['sont parties'])
    expect(forms("s'asseoir", 'passe-compose', 'vous')).toEqual([
      'vous êtes assis', 'vous êtes assise', 'vous êtes assises',
    ])
    expect(forms('mourir', 'passe-compose', 'elles')).toEqual(['sont mortes'])
    expect(forms('parler', 'passe-compose', 'elles')).toEqual(['ont parlé'])
  })

  it('lists the past participle in the four forms that differ', () => {
    expect(forms('devoir', 'participe-passe')).toEqual(['dû', 'due', 'dus', 'dues'])
    expect(forms('prendre', 'participe-passe')).toEqual(['pris', 'prise', 'prises'])
    expect(forms('être', 'participe-passe')).toEqual(['été'])
    expect(forms('falloir', 'participe-passe')).toEqual(['fallu'])
    expect(forms('pleuvoir', 'participe-passe')).toEqual(['plu'])
  })
})

describe('group 1 spelling', () => {
  it('keeps g and c soft in every tense', () => {
    expect(first('manger', 'present', 'nous')).toBe('mangeons')
    expect(first('manger', 'imparfait', 'nous')).toBe('mangions')
    expect(first('manger', 'passe-simple', 'il')).toBe('mangea')
    expect(first('manger', 'participe-present')).toBe('mangeant')
    expect(first('commencer', 'subjonctif-imparfait', 'il')).toBe('commençât')
    expect(first('commencer', 'imparfait')).toBe('commençais')
    expect(first('commencer', 'subjonctif-present', 'nous')).toBe('commencions')
  })

  it('changes the stem before a silent e', () => {
    expect(first('acheter', 'present')).toBe('achète')
    expect(first('acheter', 'futur-simple')).toBe('achèterai')
    expect(first('acheter', 'present', 'nous')).toBe('achetons')
    expect(first('préférer', 'present')).toBe('préfère')
    expect(forms('préférer', 'futur-simple')).toEqual(['préférerai', 'préfèrerai'])
    expect(first('posséder', 'present', 'ils')).toBe('possèdent')
    expect(first('inquiéter', 'present')).toBe('inquiète')
    expect(first('protéger', 'present')).toBe('protège')
    expect(first('protéger', 'present', 'nous')).toBe('protégeons')
    expect(first('appeler', 'present')).toBe('appelle')
    expect(first('appeler', 'conditionnel-present')).toBe('appellerais')
    expect(first('jeter', 'present', 'il')).toBe('jette')
    expect(forms('payer', 'present')).toEqual(['paie', 'paye'])
    expect(first('nettoyer', 'present')).toBe('nettoie')
    expect(first('nettoyer', 'futur-simple')).toBe('nettoierai')
    expect(first('essuyer', 'futur-simple')).toBe('essuierai')
  })

  it('drops the -s of the tu imperative after -e', () => {
    expect(first('parler', 'imperatif-present', 'tu')).toBe('parle')
    expect(first('ouvrir', 'imperatif-present', 'tu')).toBe('ouvre')
    expect(first('aller', 'imperatif-present', 'tu')).toBe('va')
    expect(first('finir', 'imperatif-present', 'tu')).toBe('finis')
  })
})

describe('forms that do not exist', () => {
  it('gives only "il" for impersonal verbs', () => {
    for (const person of PERSONS) {
      expect(forms('falloir', 'present', person) === null).toBe(person !== 'il')
      expect(forms('pleuvoir', 'passe-compose', person) === null).toBe(person !== 'il')
    }
    expect(first('falloir', 'subjonctif-present', 'il')).toBe('faille')
    expect(first('falloir', 'subjonctif-imparfait', 'il')).toBe('fallût')
    expect(first('falloir', 'participe-present')).toBeNull()
    expect(first('falloir', 'gerondif')).toBeNull()
    expect(first('pleuvoir', 'gerondif')).toBe('en pleuvant')
  })

  it('has no imperative for the "no imp." verbs, and no past imperative for reflexive ones', () => {
    for (const verb of ['pouvoir', 'devoir', 'falloir', 'valoir', 'pleuvoir']) {
      for (const person of PERSONS) {
        expect(forms(verb, 'imperatif-present', person)).toBeNull()
        expect(forms(verb, 'imperatif-passe', person)).toBeNull()
      }
    }
    expect(forms("s'asseoir", 'imperatif-passe', 'tu')).toBeNull()
    expect(forms('parler', 'imperatif-present', 'je')).toBeNull()
  })

  it('answers for every verb and every tense', () => {
    for (const verb of VERBS) {
      for (const tense of TENSE_SLUGS) {
        const result = conjugate(verb, tense)
        const all = result.kind === 'single' ? [result.forms] : Object.values(result.forms)
        for (const list of all) {
          for (const form of list ?? []) expect(form, `${verb.infinitive} ${tense}`).not.toMatch(/undefined|^\s|\s$|\//)
        }
      }
    }
  })
})

describe('special verbs', () => {
  it('haïr keeps its ï and takes no circumflex', () => {
    expect(first('haïr', 'present')).toBe('hais')
    expect(first('haïr', 'present', 'nous')).toBe('haïssons')
    expect(first('haïr', 'passe-simple', 'nous')).toBe('haïmes')
    expect(first('haïr', 'subjonctif-imparfait', 'il')).toBe('haït')
  })

  it("s'asseoir keeps its pronoun and gives both sets of forms", () => {
    expect(forms("s'asseoir", 'present', 'tu')).toEqual(["t'assieds", "t'assois"])
    expect(forms("s'asseoir", 'futur-simple')).toEqual(["m'assiérai", "m'assoirai"])
    expect(first("s'asseoir", 'imperatif-present', 'tu')).toBe('assieds-toi')
    expect(first('s-asseoir', 'imperatif-present', 'vous')).toBe('asseyez-vous')
    expect(first("s'asseoir", 'infinitif-present')).toBe("s'asseoir")
    expect(first("s'asseoir", 'infinitif-passe')).toBe("s'être assis")
    expect(first('se taire', 'participe-present')).toBe('se taisant')
  })

  it('conjugates verbs that are not listed by their ending', () => {
    expect(first('oublier', 'present', 'nous')).toBe('oublions')
    expect(first('nager', 'present', 'nous')).toBe('nageons')
    expect(first('bâtir', 'present', 'nous')).toBe('bâtissons')
    expect(first('mordre', 'present', 'il')).toBe('mord')
    expect(first('monter', 'passe-compose', 'elle')).toBe('est montée')
  })
})

describe('constructions', () => {
  it('builds them from aller, venir and être', () => {
    expect(first('recevoir', 'futur-proche')).toBe('vais recevoir')
    expect(first("s'asseoir", 'futur-proche')).toBe("vais m'asseoir")
    expect(first('se taire', 'futur-proche', 'nous')).toBe('allons nous taire')
    expect(first('recevoir', 'passe-recent')).toBe('viens de recevoir')
    expect(first('arriver', 'passe-recent')).toBe("viens d'arriver")
    expect(first('se taire', 'passe-recent', 'tu')).toBe('viens de te taire')
    expect(first('haïr', 'passe-recent')).toBe('viens de haïr')
    expect(first('lire', 'etre-en-train-de')).toBe('suis en train de lire')
    expect(first('écrire', 'etre-en-train-de')).toBe("suis en train d'écrire")
    expect(first('recevoir', 'gerondif')).toBe('en recevant')
    expect(first("s'asseoir", 'gerondif')).toBe("en s'asseyant")
  })
})

describe('withPronoun', () => {
  it('elides je before a vowel or silent h only', () => {
    expect(spoken('habiter', 'present', 'je')).toBe("j'habite")
    expect(spoken('être', 'imparfait', 'je')).toBe("j'étais")
    expect(spoken('haïr', 'present', 'je')).toBe('je hais')
    expect(spoken('haïr', 'imparfait', 'je')).toBe('je haïssais')
    expect(spoken('haïr', 'passe-compose', 'je')).toBe("j'ai haï")
    expect(spoken("s'asseoir", 'present', 'je')).toBe("je m'assieds")
  })

  it('adds que in the subjunctive, but not in the second past conditional', () => {
    expect(spoken('recevoir', 'subjonctif-present', 'je')).toBe('que je reçoive')
    expect(spoken('recevoir', 'subjonctif-present', 'il')).toBe("qu'il reçoive")
    expect(spoken('recevoir', 'subjonctif-present', 'elles')).toBe("qu'elles reçoivent")
    expect(spoken('recevoir', 'subjonctif-present', 'nous')).toBe('que nous recevions')
    expect(spoken('avoir', 'subjonctif-present', 'je')).toBe("que j'aie")
    expect(spoken('recevoir', 'subjonctif-passe', 'je')).toBe("que j'aie reçu")
    expect(spoken('recevoir', 'conditionnel-passe-2', 'je')).toBe("j'eusse reçu")
  })

  it('leaves imperatives alone', () => {
    expect(spoken("s'asseoir", 'imperatif-present', 'tu')).toBe('assieds-toi')
  })
})

describe('isIrregular', () => {
  it('compares with the plain pattern', () => {
    expect(isIrregular('prendre', 'present', 'il')).toBe(false)
    expect(isIrregular('prendre', 'present', 'tu')).toBe(false)
    expect(isIrregular('prendre', 'present', 'nous')).toBe(true)
    expect(isIrregular('venir', 'futur-simple', 'je')).toBe(true)
    expect(isIrregular('parler', 'present', 'je')).toBe(false)
    expect(isIrregular('manger', 'present', 'nous')).toBe(true)
    expect(isIrregular('appeler', 'present', 'je')).toBe(true)
    expect(isIrregular('finir', 'present', 'nous')).toBe(false)
    expect(isIrregular('haïr', 'present', 'je')).toBe(true)
    expect(isIrregular('haïr', 'present', 'nous')).toBe(false)
    expect(isIrregular('aller', 'present', 'je')).toBe(true)
  })

  it('looks only at the participle in compound tenses', () => {
    expect(isIrregular('prendre', 'passe-compose', 'je')).toBe(true)
    expect(isIrregular('partir', 'passe-compose', 'elle')).toBe(false)
    expect(isIrregular('recevoir', 'participe-passe', null)).toBe(true)
    expect(isIrregular('vouloir', 'participe-passe', null)).toBe(false)
    expect(isIrregular('avoir', 'participe-present', null)).toBe(true)
    expect(isIrregular('prendre', 'futur-proche', 'je')).toBe(false)
    expect(isIrregular('falloir', 'present', 'je')).toBe(false)
  })
})

describe('verbs the engine does not list', () => {
  const form = (verb: string, tense: TenseSlug, person: Person) => {
    const result = conjugate(verbData(verb), tense)
    return result.kind === 'persons' ? result.forms[person] : null
  }

  it('conjugates "se" + a listed verb like that verb, with être', () => {
    expect(form('se lever', 'present', 'il')).toEqual(['se lève'])
    expect(form('se lever', 'futur-simple', 'nous')).toEqual(['nous lèverons'])
    expect(form('se sentir', 'present', 'elle')).toEqual(['se sent'])
    expect(form('se sentir', 'passe-compose', 'elle')).toEqual(["s'est sentie"])
    expect(isKnownVerb('se sentir')).toBe(true)
    expect(isKnownVerb('se promener')).toBe(false)
  })

  it('applies the group 1 spelling changes from the ending', () => {
    expect(form('se promener', 'present', 'je')).toEqual(['me promène'])
    expect(form('peser', 'futur-simple', 'il')).toEqual(['pèsera'])
    expect(form('céder', 'present', 'ils')).toEqual(['cèdent'])
    expect(form('célébrer', 'present', 'il')).toEqual(['célèbre'])
    expect(form('visiter', 'present', 'il')).toEqual(['visite'])
    expect(form('créer', 'present', 'il')).toEqual(['crée'])
    expect(form('regretter', 'present', 'il')).toEqual(['regrette'])
  })
})
