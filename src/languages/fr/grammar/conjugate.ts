/*
  French conjugation engine: GRAMMAR SPEC.md sections 8.2 and 8.3.

  A verb is first turned into its "simple forms" (six persons of each simple tense, and the two
  participles). Everything else (compound tenses, constructions, pronouns) is built from those.
*/
import { bareInfinitive, findVerb, verbId } from './verbs.ts'
import type { PrincipalParts, SpellingClass, VerbData } from './verbs.ts'

/** il/elle and ils/elles are separate, because with être the participle agrees (spec 8.3, rule 14). */
export const PERSONS = ['je', 'tu', 'il', 'elle', 'nous', 'vous', 'ils', 'elles'] as const
export type Person = (typeof PERSONS)[number]

/** The 21 tenses, then the four everyday constructions (spec section 3). */
export const TENSE_SLUGS = [
  'present',
  'passe-compose',
  'imparfait',
  'futur-simple',
  'plus-que-parfait',
  'passe-simple',
  'passe-anterieur',
  'futur-anterieur',
  'subjonctif-present',
  'subjonctif-passe',
  'subjonctif-imparfait',
  'subjonctif-plus-que-parfait',
  'conditionnel-present',
  'conditionnel-passe',
  'conditionnel-passe-2',
  'imperatif-present',
  'imperatif-passe',
  'infinitif-present',
  'infinitif-passe',
  'participe-present',
  'participe-passe',
  'futur-proche',
  'passe-recent',
  'etre-en-train-de',
  'gerondif',
] as const
export type TenseSlug = (typeof TENSE_SLUGS)[number]

export function isTenseSlug(value: string): value is TenseSlug {
  return (TENSE_SLUGS as readonly string[]).includes(value)
}

/** Accepted spellings of one form, the one to show first: ["paie", "paye"]. */
export type Forms = string[]

export type PersonForms = Record<Person, Forms | null>

export type Conjugation =
  | { kind: 'persons'; forms: PersonForms }
  | { kind: 'single'; forms: Forms | null }

/* ---------- Simple forms ---------- */

/** je, tu, il, nous, vous, ils */
type Six = Forms[]

type SimpleTense =
  | 'present'
  | 'imparfait'
  | 'futur-simple'
  | 'passe-simple'
  | 'subjonctif-present'
  | 'subjonctif-imparfait'
  | 'conditionnel-present'

type Simple = Record<SimpleTense, Six> & {
  /** tu, nous, vous */
  imperative: Forms[]
  participlePresent: Forms
  participlePast: string
}

const unique = (forms: string[]): Forms => [...new Set(forms)]

/** Every stem with one ending. */
const add = (stems: string[], ending: string): Forms => unique(stems.map((stem) => stem + ending))

const FUTURE = ['ai', 'as', 'a', 'ons', 'ez', 'ont']
const IMPERFECT = ['ais', 'ais', 'ait', 'ions', 'iez', 'aient']

const PAST_SIMPLE: [string, string[]][] = [
  // haïr keeps its ï and takes no circumflex
  ['ïs', ['ïs', 'ïs', 'ït', 'ïmes', 'ïtes', 'ïrent']],
  ['ins', ['ins', 'ins', 'int', 'înmes', 'întes', 'inrent']],
  ['ai', ['ai', 'as', 'a', 'âmes', 'âtes', 'èrent']],
  ['is', ['is', 'is', 'it', 'îmes', 'îtes', 'irent']],
  ['us', ['us', 'us', 'ut', 'ûmes', 'ûtes', 'urent']],
]

function pastSimple(je: string): string[] {
  const [ending, endings] = PAST_SIMPLE.find(([end]) => je.endsWith(end))!
  return endings.map((next) => je.slice(0, -ending.length) + next)
}

/** The il form of the imperfect subjunctive: parla → parlât, prit → prît, vint → vînt, haït. */
function circumflex(il: string): string {
  const marked = il.includes('ï') ? il : il.replace(/[aiu](?=[^aiu]*$)/, (v) => ({ a: 'â', i: 'î', u: 'û' })[v]!)
  return marked.endsWith('t') ? marked : `${marked}t`
}

function imperfectSubjunctive(ps: Six): Six {
  const tu = ps[1]!
  return [
    add(tu, 'se'),
    add(tu, 'ses'),
    unique(ps[2]!.map(circumflex)),
    add(tu, 'sions'),
    add(tu, 'siez'),
    add(tu, 'sent'),
  ]
}

/** Drops the -s of the tu form after -e: parles → parle, ouvres → ouvre. */
const imperativeTu = (forms: Forms): Forms => unique(forms.map((form) => form.replace(/es$/, 'e')))

/* Group 1 (rule 9 and section 4.1) */

/** Keeps g and c soft before a, â and o: mange+ais, commenç+ons. */
function soft(stem: string, ending: string): string {
  if (!/^[aâo]/.test(ending)) return stem + ending
  if (stem.endsWith('g')) return `${stem}e${ending}`
  if (stem.endsWith('c')) return `${stem.slice(0, -1)}ç${ending}`
  return stem + ending
}

/** The stems used before a silent e, the one to show first. */
function silentStems(stem: string, spelling: SpellingClass[]): string[] {
  let stems = [stem]
  for (const kind of spelling) {
    if (kind === 'e-grave') stems = stems.map((s) => s.replace(/e([^aeiouyéè]+)$/, 'è$1'))
    if (kind === 'e-acute') stems = stems.map((s) => s.replace(/é([^aeioéè]+|gu|qu)$/, 'è$1'))
    if (kind === 'double') stems = stems.map((s) => s + s.slice(-1))
    if (kind === 'y-to-i') stems = stems.map((s) => s.replace(/y$/, 'i'))
    if (kind === 'y-optional') stems = stems.flatMap((s) => [s.replace(/y$/, 'i'), s])
  }
  return stems
}

function group1(infinitive: string, spelling: SpellingClass[], soften: boolean): Simple {
  const stem = infinitive.slice(0, -2)
  const silent = silentStems(stem, spelling)
  const join = soften ? soft : (s: string, e: string) => s + e
  const forms = (stems: string[], ending: string): Forms => unique(stems.map((s) => join(s, ending)))
  const plain = (ending: string): Forms => forms([stem], ending)

  // é → è is not the rule in the future, but it is also right there.
  const futureStems = unique(
    spelling.includes('e-acute') ? [infinitive, ...silent.map((s) => `${s}er`)] : silent.map((s) => `${s}er`),
  )
  const present: Six = [
    forms(silent, 'e'), forms(silent, 'es'), forms(silent, 'e'),
    plain('ons'), plain('ez'), forms(silent, 'ent'),
  ]
  const ps: Six = ['ai', 'as', 'a', 'âmes', 'âtes', 'èrent'].map(plain)

  return {
    present,
    imparfait: IMPERFECT.map(plain),
    'futur-simple': FUTURE.map((ending) => add(futureStems, ending)),
    'conditionnel-present': IMPERFECT.map((ending) => add(futureStems, ending)),
    'passe-simple': ps,
    'subjonctif-present': [
      present[0]!, present[1]!, present[2]!, plain('ions'), plain('iez'), present[5]!,
    ],
    'subjonctif-imparfait': imperfectSubjunctive(ps),
    imperative: [imperativeTu(present[1]!), present[3]!, present[4]!],
    participlePresent: plain('ant'),
    participlePast: `${stem}é`,
  }
}

/* Everything built from principal parts (rules 1 to 7) */

function fromParts(parts: PrincipalParts, participlePast: string): Simple {
  const present: Six = parts.present.map((form) => form.split('/'))
  const nousStem = parts.imparfaitStem ?? parts.present[3]!.replace(/ons$/, '')
  const imparfait: Six = IMPERFECT.map((ending) => [nousStem + ending])
  const ps: Six = pastSimple(parts.passeSimple).map((form) => [form])

  let subjunctive: Six
  const given = parts.subjonctif
  if (given?.length === 6) {
    subjunctive = given.map((form) => [form])
  } else {
    const il = given?.[0] ?? `${parts.present[5]!.replace(/ent$/, '')}e`
    const nous = given?.[1] ? [given[1]] : imparfait[3]!
    const vous = given?.[1] ? [given[1].replace(/ons$/, 'ez')] : imparfait[4]!
    subjunctive = [[il], [`${il}s`], [il], nous, vous, [`${il}nt`]]
  }

  const participle = parts.participePresent
  return {
    present,
    imparfait,
    'futur-simple': FUTURE.map((ending) => [parts.futurStem + ending]),
    'conditionnel-present': IMPERFECT.map((ending) => [parts.futurStem + ending]),
    'passe-simple': ps,
    'subjonctif-present': subjunctive,
    'subjonctif-imparfait': imperfectSubjunctive(ps),
    imperative: parts.imperatif
      ? parts.imperatif.map((form) => [form])
      : [imperativeTu(present[1]!), present[3]!, present[4]!],
    participlePresent: participle === null ? [] : [participle ?? `${nousStem}ant`],
    participlePast,
  }
}

/** Both sets of forms of a verb with two (s'asseoir), the first set shown first. */
function merge(first: Simple, second: Simple): Simple {
  const zip = (a: Forms[], b: Forms[]): Forms[] => a.map((forms, i) => unique([...forms, ...b[i]!]))
  return {
    present: zip(first.present, second.present),
    imparfait: zip(first.imparfait, second.imparfait),
    'futur-simple': zip(first['futur-simple'], second['futur-simple']),
    'conditionnel-present': zip(first['conditionnel-present'], second['conditionnel-present']),
    'passe-simple': zip(first['passe-simple'], second['passe-simple']),
    'subjonctif-present': zip(first['subjonctif-present'], second['subjonctif-present']),
    'subjonctif-imparfait': zip(first['subjonctif-imparfait'], second['subjonctif-imparfait']),
    imperative: zip(first.imperative, second.imperative),
    participlePresent: unique([...first.participlePresent, ...second.participlePresent]),
    participlePast: first.participlePast,
  }
}

/** Regular -re (rule 11). */
function regularRe(infinitive: string): PrincipalParts {
  const stem = infinitive.slice(0, -2)
  return {
    present: ['s', 's', '', 'ons', 'ez', 'ent'].map((ending) => stem + ending),
    futurStem: infinitive.slice(0, -1),
    passeSimple: `${stem}is`,
  }
}

/** Group 2 (rule 10). */
function regularIr(infinitive: string): PrincipalParts {
  const stem = infinitive.slice(0, -2)
  return {
    present: ['is', 'is', 'it', 'issons', 'issez', 'issent'].map((ending) => stem + ending),
    futurStem: infinitive,
    passeSimple: `${stem}is`,
  }
}

function simpleForms(verb: VerbData): Simple {
  const infinitive = bareInfinitive(verb.infinitive)
  if (verb.parts) {
    const forms = fromParts(verb.parts, verb.pastParticiple)
    const other = verb.parts.other
    return other ? merge(forms, fromParts({ ...verb.parts, ...other }, verb.pastParticiple)) : forms
  }
  if (verb.group === 1) return group1(infinitive, verb.spelling ?? [], true)
  if (verb.group === 2) return fromParts(regularIr(infinitive), verb.pastParticiple)
  return fromParts(regularRe(infinitive), verb.pastParticiple)
}

/* ---------- Unknown verbs ---------- */

/** Verbs of the être list that have no table of their own. */
const UNLISTED_ETRE = ['monter', 'rentrer', 'retourner']

/** One consonant, or a consonant and r or l ("sevrer", "célébrer"), before the -er. */
const BEFORE_ER = '(?:[bcdfgjklmnpqrstvz]|[bcdfgptv][rl])er$'

/**
 * The spelling change of an unlisted -er verb, from its ending (group 1 table): e + consonant
 * + er takes è (promener, peser; -eler and -eter too, as the 1990 spelling allows: appeler and
 * jeter, which double, are listed); é + consonant + er takes è before a silent e (céder).
 */
function unknownSpelling(bare: string): SpellingClass[] {
  if (bare.endsWith('ayer')) return ['y-optional']
  if (/[ou]yer$/.test(bare)) return ['y-to-i']
  if (new RegExp(`é${BEFORE_ER}`).test(bare)) return ['e-acute']
  if (new RegExp(`(^|[^aeéiouy])e${BEFORE_ER}`).test(bare)) return ['e-grave']
  return []
}

/** A verb that is not in VERBS, taken as regular for its ending. */
function unknownVerb(written: string): VerbData {
  const bare = bareInfinitive(written)
  const reflexive = bare !== written
  const base = {
    id: verbId(written),
    infinitive: written,
    meaning: '',
    auxiliary: reflexive || UNLISTED_ETRE.includes(written) ? ('être' as const) : ('avoir' as const),
    family: [],
    reflexive,
    impersonal: false,
    noImperative: false,
  }
  if (bare.endsWith('er')) {
    return { ...base, group: 1, pastParticiple: `${bare.slice(0, -2)}é`, spelling: unknownSpelling(bare) }
  }
  if (bare.endsWith('oir')) {
    return { ...base, group: 3, pastParticiple: `${bare.slice(0, -3)}u`, parts: oirParts(bare) }
  }
  if (bare.endsWith('ir')) return { ...base, group: 2, pastParticiple: bare.slice(0, -1) }
  return { ...base, group: 3, pastParticiple: `${bare.slice(0, -2)}u` }
}

/**
 * An unlisted reflexive verb whose plain verb is listed ("se lever", "se sentir") conjugates
 * like it, with être. Undefined when the plain verb is not listed either.
 */
function reflexiveOfListed(written: string): VerbData | undefined {
  const bare = bareInfinitive(written)
  const plain = bare !== written ? findVerb(bare) : undefined
  if (!plain || plain.reflexive || plain.impersonal) return undefined
  return {
    id: verbId(written),
    infinitive: written,
    meaning: '',
    group: plain.group,
    auxiliary: 'être',
    pastParticiple: plain.pastParticiple,
    family: [],
    reflexive: true,
    impersonal: false,
    noImperative: plain.noImperative,
    ...(plain.spelling ? { spelling: plain.spelling } : {}),
    ...(plain.parts ? { parts: plain.parts } : {}),
  }
}

function resolve(verb: string | VerbData): VerbData {
  return typeof verb === 'string' ? (findVerb(verb) ?? reflexiveOfListed(verb) ?? unknownVerb(verb)) : verb
}

/** A verb's data, listed or not (an unlisted verb is taken as regular for its ending). */
export const verbData = resolve

/** True when the engine knows a verb's forms: it is listed, or it is "se" + a listed verb. */
export function isKnownVerb(written: string): boolean {
  return findVerb(written) !== undefined || reflexiveOfListed(written) !== undefined
}

/* ---------- Pronouns and agreement ---------- */

/** haïr and a few others start with an aspirated h: nothing is elided before them. */
const ASPIRATED = /^(haï|hai[st]|harcel|harcèl|hurl|hât|heurt|hant)/

/** True when the word before this form is elided (j', m', qu'): it starts with a vowel or a silent h. */
export const elides = (word: string): boolean => /^[aàâeéèêiîïoôuûh]/i.test(word) && !ASPIRATED.test(word)

const REFLEXIVE: Record<Person, string> = {
  je: 'me', tu: 'te', il: 'se', elle: 'se', nous: 'nous', vous: 'vous', ils: 'se', elles: 'se',
}

/** "me " + form, or "m'" + form before a vowel. */
function before(pronoun: string, form: string): string {
  const short = pronoun === 'me' || pronoun === 'te' || pronoun === 'se' || pronoun === 'de' || pronoun === 'je' || pronoun === 'que'
  return short && elides(form) ? `${pronoun.slice(0, -1)}'${form}` : `${pronoun} ${form}`
}

/** Participles that never agree. */
const INVARIABLE = new Set(['être', 'falloir', 'pouvoir', 'pleuvoir', 'plaire', 'déplaire', 'rire', 'sourire', 'suffire'])

/** m.sg, f.sg, m.pl, f.pl */
function agreements(verb: VerbData, participle: string): [string, string, string, string] {
  if (INVARIABLE.has(verb.infinitive)) return [participle, participle, participle, participle]
  // dû loses its circumflex as soon as it takes an ending: due, dus, dues.
  const base = participle === 'dû' ? 'du' : participle
  const feminine = `${base}e`
  const plural = /[sx]$/.test(base) ? base : `${base}s`
  return [participle, feminine, plural, `${feminine}s`]
}

/** The participles a person can have with être. */
function agreeing(verb: VerbData, person: Person, participle: string): string[] {
  const [ms, fs, mp, fp] = agreements(verb, participle)
  const byPerson: Record<Person, string[]> = {
    je: [ms, fs],
    tu: [ms, fs],
    il: [ms],
    elle: [fs],
    nous: [mp, fp],
    vous: [mp, ms, fs, fp],
    ils: [mp],
    elles: [fp],
  }
  return unique(byPerson[person])
}

/* ---------- Conjugation ---------- */

const SIX_INDEX: Record<Person, number> = { je: 0, tu: 1, il: 2, elle: 2, nous: 3, vous: 4, ils: 5, elles: 5 }
const IMPERATIVE_INDEX: Partial<Record<Person, number>> = { tu: 0, nous: 1, vous: 2 }

const COMPOUND: Partial<Record<TenseSlug, SimpleTense>> = {
  'passe-compose': 'present',
  'plus-que-parfait': 'imparfait',
  'passe-anterieur': 'passe-simple',
  'futur-anterieur': 'futur-simple',
  'subjonctif-passe': 'subjonctif-present',
  'subjonctif-plus-que-parfait': 'subjonctif-imparfait',
  'conditionnel-passe': 'conditionnel-present',
  'conditionnel-passe-2': 'subjonctif-imparfait',
}

const simpleOf = (infinitive: string): Simple => simpleForms(findVerb(infinitive)!)

function persons(verb: VerbData, make: (person: Person) => Forms | null): Conjugation {
  const forms = {} as PersonForms
  for (const person of PERSONS) forms[person] = verb.impersonal && person !== 'il' ? null : make(person)
  return { kind: 'persons', forms }
}

const single = (forms: Forms): Conjugation => ({ kind: 'single', forms: forms.length ? forms : null })

/** The reflexive pronoun in front of each spelling, for a reflexive verb. */
function reflect(verb: VerbData, person: Person, forms: Forms): Forms {
  return verb.reflexive ? forms.map((form) => before(REFLEXIVE[person], form)) : forms
}

/**
 * The forms of `verb` (an id, an infinitive or a VerbData) in `tense`.
 * Forms leave out the subject pronoun but keep a reflexive one: "reçois", "ai reçu",
 * "m'assieds", "assieds-toi". null where a form does not exist.
 * A verb that is not in VERBS is conjugated by the regular rules of its ending (-er, -ir, -re).
 */
export function conjugate(verb: string | VerbData, tense: TenseSlug): Conjugation {
  const data = resolve(verb)
  const simple = simpleForms(data)
  const infinitive = bareInfinitive(data.infinitive)
  const aux = data.auxiliary

  const compound = COMPOUND[tense]
  if (compound) {
    const auxiliary = simpleOf(aux)[compound]
    return persons(data, (person) => {
      const participles =
        aux === 'être' ? agreeing(data, person, simple.participlePast) : [simple.participlePast]
      const forms = auxiliary[SIX_INDEX[person]]!.flatMap((a) => participles.map((p) => `${a} ${p}`))
      return reflect(data, person, forms)
    })
  }

  switch (tense) {
    case 'present':
    case 'imparfait':
    case 'futur-simple':
    case 'passe-simple':
    case 'subjonctif-present':
    case 'subjonctif-imparfait':
    case 'conditionnel-present':
      return persons(data, (person) => reflect(data, person, simple[tense][SIX_INDEX[person]]!))

    case 'imperatif-present':
      return persons(data, (person) => {
        const index = IMPERATIVE_INDEX[person]
        if (index === undefined || data.noImperative) return null
        const pronoun = person === 'tu' ? 'toi' : person
        return data.reflexive ? add(simple.imperative[index]!, `-${pronoun}`) : simple.imperative[index]!
      })

    case 'imperatif-passe': {
      const auxiliary = simpleOf(aux).imperative
      return persons(data, (person) => {
        const index = IMPERATIVE_INDEX[person]
        if (index === undefined || data.noImperative || data.reflexive) return null
        const participles =
          aux === 'être' ? agreeing(data, person, simple.participlePast) : [simple.participlePast]
        return participles.map((p) => `${auxiliary[index]![0]} ${p}`)
      })
    }

    case 'infinitif-present':
      return single([data.infinitive])

    case 'infinitif-passe':
      return single([`${data.reflexive ? "s'" : ''}${aux} ${simple.participlePast}`])

    case 'participe-present':
    case 'gerondif': {
      const forms = data.reflexive ? simple.participlePresent.map((p) => before('se', p)) : simple.participlePresent
      return single(tense === 'gerondif' ? forms.map((form) => `en ${form}`) : forms)
    }

    case 'participe-passe':
      return single(unique(agreements(data, simple.participlePast)))

    case 'futur-proche':
    case 'passe-recent':
    case 'etre-en-train-de': {
      const helper = tense === 'futur-proche' ? 'aller' : tense === 'passe-recent' ? 'venir' : 'être'
      const helperForms = simpleOf(helper).present
      return persons(data, (person) => {
        const action = data.reflexive ? before(REFLEXIVE[person], infinitive) : infinitive
        const tail =
          tense === 'futur-proche' ? action
          : tense === 'passe-recent' ? before('de', action)
          : `en train ${before('de', action)}`
        return [`${helperForms[SIX_INDEX[person]]![0]} ${tail}`]
      })
    }

    default:
      throw new Error(`conjugate: unknown tense ${tense}`)
  }
}

const WITH_QUE = new Set<TenseSlug>([
  'subjonctif-present',
  'subjonctif-passe',
  'subjonctif-imparfait',
  'subjonctif-plus-que-parfait',
])

/** The form with its subject pronoun: "j'ai reçu", "je hais", "que je reçoive", "qu'il reçoive". Imperative: unchanged. */
export function withPronoun(person: Person, form: string, tense: TenseSlug, verb: string | VerbData): string {
  void verb
  if (tense === 'imperatif-present' || tense === 'imperatif-passe') return form
  const text = person === 'je' ? before('je', form) : `${person} ${form}`
  return WITH_QUE.has(tense) ? before('que', text) : text
}

/* ---------- Irregular forms ---------- */

/** -oir verbs of group 3: the pattern they are compared with. */
function oirParts(infinitive: string): PrincipalParts {
  const stem = infinitive.slice(0, -3)
  return {
    present: ['s', 's', 't', 'ons', 'ez', 'ent'].map((ending) => stem + ending),
    futurStem: `${stem}r`,
    passeSimple: `${stem}us`,
  }
}

/** What the verb would be if it followed the plain pattern of its group and ending. */
function regularPattern(verb: VerbData): Simple {
  const infinitive = bareInfinitive(verb.infinitive)
  if (infinitive.endsWith('er')) return group1(infinitive, [], false)
  const stem = infinitive.slice(0, -2)
  if (verb.group === 2) {
    // haïr keeps its ï before every ending: "haïs", so "hais" counts as irregular.
    if (infinitive.endsWith('ïr')) {
      const kept = infinitive.slice(0, -1)
      return fromParts(
        {
          present: ['s', 's', 't', 'ssons', 'ssez', 'ssent'].map((ending) => kept + ending),
          futurStem: infinitive,
          passeSimple: `${kept}s`,
        },
        kept,
      )
    }
    return fromParts(regularIr(infinitive), `${stem}i`)
  }
  if (infinitive.endsWith('oir')) return fromParts(oirParts(infinitive), `${infinitive.slice(0, -3)}u`)
  if (infinitive.endsWith('ir')) {
    return fromParts(
      {
        present: ['s', 's', 't', 'ons', 'ez', 'ent'].map((ending) => stem + ending),
        futurStem: infinitive,
        passeSimple: `${stem}is`,
      },
      `${stem}i`,
    )
  }
  return fromParts(regularRe(infinitive), `${stem}u`)
}

/**
 * True when the form shown first is not what the verb's regular pattern gives, so verb pages
 * show it in the accent colour. person is null for the single-form tenses.
 */
export function isIrregular(verb: string | VerbData, tense: TenseSlug, person: Person | null): boolean {
  const data = resolve(verb)
  const actual = simpleForms(data)
  const regular = regularPattern(data)

  const conjugation = conjugate(data, tense)
  const shown = conjugation.kind === 'single' ? conjugation.forms : person && conjugation.forms[person]
  if (!shown) return false

  switch (tense) {
    case 'present':
    case 'imparfait':
    case 'futur-simple':
    case 'passe-simple':
    case 'subjonctif-present':
    case 'subjonctif-imparfait':
    case 'conditionnel-present': {
      const index = SIX_INDEX[person!]
      return actual[tense][index]![0] !== regular[tense][index]![0]
    }
    case 'imperatif-present': {
      const index = IMPERATIVE_INDEX[person!]!
      return actual.imperative[index]![0] !== regular.imperative[index]![0]
    }
    case 'participe-present':
    case 'gerondif':
      return actual.participlePresent[0] !== regular.participlePresent[0]
    // Only the participle of these can be irregular.
    case 'infinitif-present':
    case 'futur-proche':
    case 'passe-recent':
    case 'etre-en-train-de':
      return false
    default:
      return actual.participlePast !== regular.participlePast
  }
}
