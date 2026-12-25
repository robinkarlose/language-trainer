/*
  French verbs for the grammar section: GRAMMAR SPEC.md sections 4 and 5.

  Only what cannot be worked out by rule is written here: conjugate.ts builds every other form.
  A "Same pattern" verb copies its model's forms with the start swapped (prendre: comprendre).
*/
import type { VerbInfo } from '../../../lib/grammar/types.ts'

/** The spelling changes of group 1 that depend on the verb (spec 4.1). -ger and -cer are automatic. */
export type SpellingClass = 'e-grave' | 'e-acute' | 'double' | 'y-optional' | 'y-to-i'

/**
 * The forms a group 3 verb (and haïr) cannot get by rule. "a/b" gives two accepted spellings,
 * the one to show first.
 */
export type PrincipalParts = {
  /** je, tu, il, nous, vous, ils. "" where the form does not exist. */
  present: string[]
  futurStem: string
  /** The je form of the passé simple (falloir, pleuvoir: written as if there were one) */
  passeSimple: string
  /** Stem of the imparfait, when it is not the "nous" present without -ons */
  imparfaitStem?: string
  /** Subjunctive: six forms, or the "il" and "nous" forms, or only "il" */
  subjonctif?: string[]
  /** tu, nous, vous */
  imperatif?: string[]
  /** null: the verb has none */
  participePresent?: string | null
  /** A second, equally right set of forms (s'asseoir: assois) */
  other?: { present: string[]; futurStem: string }
}

export type VerbData = VerbInfo & {
  /** s'asseoir, se taire, se souvenir, s'endormir, s'enfuir */
  reflexive: boolean
  /** falloir, pleuvoir: only the "il" form */
  impersonal: boolean
  /** "no imp." in the spec: the imperative is not used */
  noImperative: boolean
  /** Group 1 only */
  spelling?: SpellingClass[]
  /** Group 3 verbs with their own forms. Regular -re verbs have none. */
  parts?: PrincipalParts
}

/** "s'asseoir" gives "s-asseoir", "se taire" gives "se-taire", "recevoir" stays "recevoir". */
export function verbId(infinitive: string): string {
  return infinitive.replace(/['’\s]+/g, '-')
}

/** The infinitive without its reflexive pronoun: "s'asseoir" gives "asseoir". */
export function bareInfinitive(infinitive: string): string {
  return infinitive.replace(/^(se\s+|s['’])/, '')
}

const ETRE = new Set([
  'aller', 'arriver', 'descendre', 'devenir', 'entrer', 'monter', 'mourir', 'naître', 'partir',
  'passer', 'rentrer', 'rester', 'retourner', 'revenir', 'sortir', 'tomber', 'venir',
])
const AVOIR_WITH_OBJECT = new Set(['descendre', 'monter', 'passer', 'rentrer', 'retourner', 'sortir'])
const IMPERSONAL = new Set(['falloir', 'pleuvoir'])
const NO_IMPERATIVE = new Set(['pouvoir', 'devoir', 'falloir', 'valoir', 'pleuvoir'])

const list = new Map<string, VerbData>()

type Extra = Partial<VerbData>

function make(infinitive: string, meaning: string, group: 1 | 2 | 3, pastParticiple: string, extra: Extra = {}): VerbData {
  const reflexive = bareInfinitive(infinitive) !== infinitive
  const verb: VerbData = {
    id: verbId(infinitive),
    infinitive,
    meaning,
    group,
    auxiliary: reflexive || ETRE.has(infinitive) ? 'être' : 'avoir',
    pastParticiple,
    family: [],
    reflexive,
    impersonal: IMPERSONAL.has(infinitive),
    noImperative: NO_IMPERATIVE.has(infinitive),
    ...(AVOIR_WITH_OBJECT.has(infinitive) ? { auxiliaryNote: 'avoir when it has a direct object' } : {}),
    ...extra,
  }
  list.set(verb.id, verb)
  return verb
}

/* ---------- Sections 5.1 and 5.2: the irregular verbs ---------- */

const words = (text: string): string[] => text.split(' ')

let nextRank = 1
/** A numbered verb of the tables. `present` is six forms separated by spaces ("-" for none). */
function top(
  infinitive: string,
  meaning: string,
  present: string,
  futurStem: string,
  pastParticiple: string,
  passeSimple: string,
  extra: Omit<PrincipalParts, 'present' | 'futurStem' | 'passeSimple'> = {},
  group: 2 | 3 = 3,
): void {
  const forms = words(present).map((form) => (form === '-' ? '' : form))
  make(infinitive, meaning, group, pastParticiple, {
    rank: nextRank++,
    parts: { present: forms, futurStem, passeSimple, ...extra },
  })
}

top('être', 'to be', 'suis es est sommes êtes sont', 'ser', 'été', 'fus', {
  imparfaitStem: 'ét',
  subjonctif: words('sois sois soit soyons soyez soient'),
  imperatif: words('sois soyons soyez'),
  participePresent: 'étant',
})
top('avoir', 'to have', 'ai as a avons avez ont', 'aur', 'eu', 'eus', {
  subjonctif: words('aie aies ait ayons ayez aient'),
  imperatif: words('aie ayons ayez'),
  participePresent: 'ayant',
})
top('faire', 'to do, to make', 'fais fais fait faisons faites font', 'fer', 'fait', 'fis', { subjonctif: words('fasse fassions') })
top('aller', 'to go', 'vais vas va allons allez vont', 'ir', 'allé', 'allai', {
  subjonctif: words('aille allions'),
  imperatif: words('va allons allez'),
})
top('dire', 'to say, to tell', 'dis dis dit disons dites disent', 'dir', 'dit', 'dis')
top('pouvoir', 'can, to be able to', 'peux/puis peux peut pouvons pouvez peuvent', 'pourr', 'pu', 'pus', {
  subjonctif: words('puisse puissions'),
})
top('vouloir', 'to want', 'veux veux veut voulons voulez veulent', 'voudr', 'voulu', 'voulus', {
  subjonctif: words('veuille voulions'),
  imperatif: words('veuille veuillons veuillez'),
})
top('voir', 'to see', 'vois vois voit voyons voyez voient', 'verr', 'vu', 'vis')
top('savoir', 'to know (a fact, how to)', 'sais sais sait savons savez savent', 'saur', 'su', 'sus', {
  subjonctif: words('sache sachions'),
  imperatif: words('sache sachons sachez'),
  participePresent: 'sachant',
})
top('devoir', 'must, to have to, to owe', 'dois dois doit devons devez doivent', 'devr', 'dû', 'dus')
top('venir', 'to come', 'viens viens vient venons venez viennent', 'viendr', 'venu', 'vins')
top('prendre', 'to take', 'prends prends prend prenons prenez prennent', 'prendr', 'pris', 'pris')
top('suivre', 'to follow', 'suis suis suit suivons suivez suivent', 'suivr', 'suivi', 'suivis')
top('falloir', 'to be necessary', '- - faut - - -', 'faudr', 'fallu', 'fallus', {
  imparfaitStem: 'fall',
  subjonctif: ['faille'],
  participePresent: null,
})
top('croire', 'to believe', 'crois crois croit croyons croyez croient', 'croir', 'cru', 'crus')
top('mettre', 'to put', 'mets mets met mettons mettez mettent', 'mettr', 'mis', 'mis')
top('partir', 'to leave', 'pars pars part partons partez partent', 'partir', 'parti', 'partis')
top('connaître', 'to know (a person, a place)', 'connais connais connaît connaissons connaissez connaissent', 'connaîtr', 'connu', 'connus')
top('sortir', 'to go out', 'sors sors sort sortons sortez sortent', 'sortir', 'sorti', 'sortis')
top('mourir', 'to die', 'meurs meurs meurt mourons mourez meurent', 'mourr', 'mort', 'mourus')
top('sentir', 'to feel, to smell', 'sens sens sent sentons sentez sentent', 'sentir', 'senti', 'sentis')
top('tenir', 'to hold', 'tiens tiens tient tenons tenez tiennent', 'tiendr', 'tenu', 'tins')
top('vivre', 'to live', 'vis vis vit vivons vivez vivent', 'vivr', 'vécu', 'vécus')
top('ouvrir', 'to open', 'ouvre ouvres ouvre ouvrons ouvrez ouvrent', 'ouvrir', 'ouvert', 'ouvris')
top('plaire', 'to please', 'plais plais plaît plaisons plaisez plaisent', 'plair', 'plu', 'plus')
top('s\'asseoir', 'to sit down', 'assieds assieds assied asseyons asseyez asseyent', 'assiér', 'assis', 'assis', {
  other: { present: words('assois assois assoit assoyons assoyez assoient'), futurStem: 'assoir' },
})
top('dormir', 'to sleep', 'dors dors dort dormons dormez dorment', 'dormir', 'dormi', 'dormis')
top('écrire', 'to write', 'écris écris écrit écrivons écrivez écrivent', 'écrir', 'écrit', 'écrivis')
top('boire', 'to drink', 'bois bois boit buvons buvez boivent', 'boir', 'bu', 'bus')
top('lire', 'to read', 'lis lis lit lisons lisez lisent', 'lir', 'lu', 'lus')
top('servir', 'to serve', 'sers sers sert servons servez servent', 'servir', 'servi', 'servis')
top('paraître', 'to seem, to appear', 'parais parais paraît paraissons paraissez paraissent', 'paraîtr', 'paru', 'parus')
top('envoyer', 'to send', 'envoie envoies envoie envoyons envoyez envoient', 'enverr', 'envoyé', 'envoyai')
top('rire', 'to laugh', 'ris ris rit rions riez rient', 'rir', 'ri', 'ris')
top('recevoir', 'to receive', 'reçois reçois reçoit recevons recevez reçoivent', 'recevr', 'reçu', 'reçus')
top('valoir', 'to be worth', 'vaux vaux vaut valons valez valent', 'vaudr', 'valu', 'valus', { subjonctif: words('vaille valions') })
top('courir', 'to run', 'cours cours court courons courez courent', 'courr', 'couru', 'courus')
top('offrir', 'to offer, to give', 'offre offres offre offrons offrez offrent', 'offrir', 'offert', 'offris')
top('suffire', 'to be enough', 'suffis suffis suffit suffisons suffisez suffisent', 'suffir', 'suffi', 'suffis')
top('battre', 'to beat', 'bats bats bat battons battez battent', 'battr', 'battu', 'battis')
top('conduire', 'to drive, to lead', 'conduis conduis conduit conduisons conduisez conduisent', 'conduir', 'conduit', 'conduisis')
top('se taire', 'to be quiet', 'tais tais tait taisons taisez taisent', 'tair', 'tu', 'tus')
top('mentir', 'to lie', 'mens mens ment mentons mentez mentent', 'mentir', 'menti', 'mentis')
top('naître', 'to be born', 'nais nais naît naissons naissez naissent', 'naîtr', 'né', 'naquis')
top('souffrir', 'to suffer', 'souffre souffres souffre souffrons souffrez souffrent', 'souffrir', 'souffert', 'souffris')
top('rejoindre', 'to join, to meet up with', 'rejoins rejoins rejoint rejoignons rejoignez rejoignent', 'rejoindr', 'rejoint', 'rejoignis')
top('craindre', 'to fear', 'crains crains craint craignons craignez craignent', 'craindr', 'craint', 'craignis')
top('couvrir', 'to cover', 'couvre couvres couvre couvrons couvrez couvrent', 'couvrir', 'couvert', 'couvris')
top('atteindre', 'to reach', 'atteins atteins atteint atteignons atteignez atteignent', 'atteindr', 'atteint', 'atteignis')
top('fuir', 'to flee', 'fuis fuis fuit fuyons fuyez fuient', 'fuir', 'fui', 'fuis')

top('pleuvoir', 'to rain', '- - pleut - - -', 'pleuvr', 'plu', 'plus', {
  imparfaitStem: 'pleuv',
  subjonctif: ['pleuve'],
  participePresent: 'pleuvant',
})
top('convaincre', 'to convince', 'convaincs convaincs convainc convainquons convainquez convainquent', 'convaincr', 'convaincu', 'convainquis')
top('rompre', 'to break (off)', 'romps romps rompt rompons rompez rompent', 'rompr', 'rompu', 'rompis')
top('haïr', 'to hate', 'hais hais hait haïssons haïssez haïssent', 'haïr', 'haï', 'haïs', {}, 2)
top('accueillir', 'to welcome', 'accueille accueilles accueille accueillons accueillez accueillent', 'accueiller', 'accueilli', 'accueillis')
top('conclure', 'to conclude', 'conclus conclus conclut concluons concluez concluent', 'conclur', 'conclu', 'conclus')
top('résoudre', 'to solve', 'résous résous résout résolvons résolvez résolvent', 'résoudr', 'résolu', 'résolus')
top('émouvoir', 'to move (emotionally)', 'émeus émeus émeut émouvons émouvez émeuvent', 'émouvr', 'ému', 'émus')
top('acquérir', 'to acquire', 'acquiers acquiers acquiert acquérons acquérez acquièrent', 'acquerr', 'acquis', 'acquis')
top('bouillir', 'to boil', 'bous bous bout bouillons bouillez bouillent', 'bouillir', 'bouilli', 'bouillis')

/* ---------- "Same pattern" verbs ---------- */

/** Forms of `infinitive` made from `model` by swapping what comes before their common ending. */
function derive(model: VerbData, infinitive: string): { swap: (form: string) => string; parts: PrincipalParts } {
  const from = bareInfinitive(model.infinitive)
  const to = bareInfinitive(infinitive)
  let common = 0
  while (common < from.length && common < to.length && from.at(-1 - common) === to.at(-1 - common)) common++
  const oldStart = from.slice(0, from.length - common)
  const newStart = to.slice(0, to.length - common)
  // reçois, reçu: "re" is still the start, whatever follows it.
  const swap = (form: string): string =>
    form
      .split('/')
      .map((one) => (one && one.startsWith(oldStart) ? newStart + one.slice(oldStart.length) : one))
      .join('/')
  const parts = model.parts!
  return {
    swap,
    parts: {
      ...parts,
      present: parts.present.map(swap),
      futurStem: swap(parts.futurStem),
      passeSimple: swap(parts.passeSimple),
      // Only when the model has them: faire gives refasse.
      ...(parts.subjonctif ? { subjonctif: parts.subjonctif.map(swap) } : {}),
      ...(parts.imperatif ? { imperatif: parts.imperatif.map(swap) } : {}),
      ...(parts.imparfaitStem ? { imparfaitStem: swap(parts.imparfaitStem) } : {}),
      ...(parts.participePresent ? { participePresent: swap(parts.participePresent) } : {}),
    },
  }
}

type FamilyExtra = { auxiliary?: 'avoir' | 'être'; note?: string; present?: Record<number, string>; futurStem?: string }

function family(modelInfinitive: string, members: [string, string, FamilyExtra?][]): void {
  const model = list.get(verbId(modelInfinitive))!
  for (const [infinitive, meaning, extra = {}] of members) {
    const { swap, parts } = derive(model, infinitive)
    for (const [index, form] of Object.entries(extra.present ?? {})) parts.present[Number(index)] = form
    if (extra.futurStem) parts.futurStem = extra.futurStem
    const reflexive = bareInfinitive(infinitive) !== infinitive
    make(infinitive, meaning, 3, swap(model.pastParticiple), {
      familyOf: model.id,
      parts,
      auxiliary: extra.auxiliary ?? (reflexive || ETRE.has(infinitive) ? 'être' : model.auxiliary),
      ...(extra.note ? { note: extra.note } : {}),
    })
    model.family.push(verbId(infinitive))
  }
}

family('faire', [['refaire', 'to redo'], ['défaire', 'to undo'], ['satisfaire', 'to satisfy']])
family('dire', [
  ['redire', 'to say again'],
  ['interdire', 'to forbid', { note: 'but vous interdisez', present: { 4: 'interdisez' } }],
])
family('voir', [
  ['revoir', 'to see again'],
  ['entrevoir', 'to glimpse'],
  ['prévoir', 'to foresee, to plan', { note: 'but je prévoirai', futurStem: 'prévoir' }],
])
family('venir', [
  ['revenir', 'to come back'],
  ['devenir', 'to become'],
  ['parvenir', 'to reach, to manage to'],
  ['se souvenir', 'to remember'],
  ['intervenir', 'to intervene, to step in'],
  ['prévenir', 'to warn', { auxiliary: 'avoir', note: 'with avoir' }],
])
family('prendre', [
  ['comprendre', 'to understand'],
  ['apprendre', 'to learn'],
  ['reprendre', 'to take back, to resume'],
  ['surprendre', 'to surprise'],
  ['entreprendre', 'to undertake'],
])
family('suivre', [['poursuivre', 'to pursue, to continue']])
family('mettre', [
  ['permettre', 'to allow'],
  ['promettre', 'to promise'],
  ['remettre', 'to put back, to hand in'],
  ['admettre', 'to admit'],
  ['commettre', 'to commit'],
  ['transmettre', 'to pass on'],
])
family('partir', [['repartir', 'to leave again']])
family('connaître', [['reconnaître', 'to recognise']])
family('sortir', [['ressortir', 'to go out again']])
family('sentir', [['ressentir', 'to feel'], ['consentir', 'to consent']])
family('tenir', [
  ['obtenir', 'to obtain'],
  ['retenir', 'to hold back, to remember'],
  ['maintenir', 'to maintain'],
  ['appartenir', 'to belong'],
  ['soutenir', 'to support'],
  ['contenir', 'to contain'],
])
family('vivre', [['survivre', 'to survive'], ['revivre', 'to relive']])
family('ouvrir', [['rouvrir', 'to reopen'], ['entrouvrir', 'to half-open']])
family('plaire', [['déplaire', 'to displease']])
family('dormir', [
  ['endormir', 'to put to sleep'],
  ['s\'endormir', 'to fall asleep', { note: 'with être' }],
])
family('écrire', [['décrire', 'to describe'], ['inscrire', 'to enrol, to write down'], ['prescrire', 'to prescribe']])
family('lire', [['relire', 'to reread'], ['élire', 'to elect']])
family('paraître', [
  ['disparaître', 'to disappear'],
  ['apparaître', 'to appear', { auxiliary: 'être', note: 'with être, unlike paraître' }],
])
family('envoyer', [['renvoyer', 'to send back, to dismiss']])
family('rire', [['sourire', 'to smile']])
family('recevoir', [
  ['apercevoir', 'to catch sight of'],
  ['décevoir', 'to disappoint'],
  ['concevoir', 'to conceive, to design'],
  ['percevoir', 'to perceive'],
])
family('courir', [['parcourir', 'to travel through, to skim']])
family('battre', [['combattre', 'to fight'], ['abattre', 'to knock down'], ['débattre', 'to debate']])
family('conduire', [
  ['détruire', 'to destroy'],
  ['produire', 'to produce'],
  ['construire', 'to build'],
  ['réduire', 'to reduce'],
  ['traduire', 'to translate'],
  ['cuire', 'to cook'],
])
family('rejoindre', [['joindre', 'to join, to contact']])
family('craindre', [['plaindre', 'to feel sorry for'], ['contraindre', 'to force']])
family('couvrir', [['découvrir', 'to discover'], ['recouvrir', 'to cover over']])
family('atteindre', [['éteindre', 'to switch off, to put out'], ['peindre', 'to paint']])
family('fuir', [['s\'enfuir', 'to run away', { note: 'with être' }]])
family('convaincre', [['vaincre', 'to defeat']])
family('rompre', [['interrompre', 'to interrupt']])
family('accueillir', [['cueillir', 'to pick'], ['recueillir', 'to collect, to gather']])
family('conclure', [['exclure', 'to exclude']])
family('acquérir', [['conquérir', 'to conquer']])

/* ---------- Section 4.3: regular -re verbs ---------- */

for (const [infinitive, meaning] of [
  ['attendre', 'to wait'],
  ['entendre', 'to hear'],
  ['rendre', 'to give back'],
  ['perdre', 'to lose'],
  ['répondre', 'to answer'],
  ['vendre', 'to sell'],
  ['défendre', 'to defend, to forbid'],
  ['tendre', 'to stretch, to hold out'],
  ['descendre', 'to go down'],
]) {
  make(infinitive, meaning, 3, `${infinitive.slice(0, -2)}u`)
}

/* ---------- Section 4.1: group 1 ---------- */

function er(spelling: SpellingClass[], verbs: [string, string][], note?: string): void {
  for (const [infinitive, meaning] of verbs) {
    make(infinitive, meaning, 1, `${infinitive.slice(0, -2)}é`, {
      ...(spelling.length ? { spelling } : {}),
      ...(note ? { note } : {}),
    })
  }
}

er([], [
  ['parler', 'to speak'], ['passer', 'to pass, to spend (time)'], ['aimer', 'to like, to love'],
  ['penser', 'to think'], ['trouver', 'to find'], ['regarder', 'to look at, to watch'],
  ['laisser', 'to leave, to let'], ['donner', 'to give'], ['arriver', 'to arrive'],
  ['demander', 'to ask'], ['rester', 'to stay'], ['chercher', 'to look for'], ['jouer', 'to play'],
  ['tomber', 'to fall'], ['entrer', 'to go in'], ['aider', 'to help'],
  // -ger and -cer
  ['manger', 'to eat'], ['changer', 'to change'], ['bouger', 'to move'], ['obliger', 'to force, to oblige'],
  ['commencer', 'to begin'], ['avancer', 'to move forward'], ['lancer', 'to throw, to launch'],
  ['placer', 'to place'], ['annoncer', 'to announce'],
])
er(['e-acute'], [['protéger', 'to protect']], 'changes twice: je protège, nous protégeons')
er(['e-grave'], [
  ['acheter', 'to buy'], ['lever', 'to raise'], ['mener', 'to lead'], ['emmener', 'to take (someone) along'],
  ['amener', 'to bring (someone)'], ['enlever', 'to remove, to take off'],
])
er(['e-acute'], [
  ['préférer', 'to prefer'], ['espérer', 'to hope'], ['répéter', 'to repeat'],
  ['inquiéter', 'to worry'], ['posséder', 'to own'],
])
er(['double'], [['appeler', 'to call'], ['jeter', 'to throw (away)'], ['rappeler', 'to call back, to remind'], ['rejeter', 'to reject']])
er(['y-optional'], [['payer', 'to pay'], ['essayer', 'to try']])
er(['y-to-i'], [
  ['nettoyer', 'to clean'], ['essuyer', 'to wipe'], ['employer', 'to employ, to use'],
  ['appuyer', 'to press, to support'], ['ennuyer', 'to bore, to bother'],
])

/* ---------- Section 4.2: group 2 ---------- */

for (const [infinitive, meaning] of [
  ['finir', 'to finish'], ['agir', 'to act'], ['choisir', 'to choose'], ['réussir', 'to succeed'],
  ['réfléchir', 'to think (it over)'], ['saisir', 'to seize, to grasp'], ['remplir', 'to fill'],
  ['grandir', 'to grow up'], ['réunir', 'to gather, to bring together'], ['obéir', 'to obey'],
  ['subir', 'to undergo, to suffer'], ['établir', 'to establish'],
]) {
  make(infinitive, meaning, 2, infinitive.slice(0, -1))
}

/** Every verb in sections 4 and 5, "Same pattern" verbs included. */
export const VERBS: readonly VerbData[] = [...list.values()]

const ranked = VERBS.filter((verb) => verb.rank !== undefined).sort((a, b) => a.rank! - b.rank!)

/** Ids of the top 50, in frequency order. */
export const TOP_50: readonly string[] = ranked.filter((verb) => verb.rank! <= 50).map((verb) => verb.id)

/** Ids of the ten optional B2/C1 verbs (section 5.2). */
export const MORE_VERBS: readonly string[] = ranked.filter((verb) => verb.rank! > 50).map((verb) => verb.id)

/** A verb by id ("s-asseoir") or infinitive ("s'asseoir"). */
export function findVerb(idOrInfinitive: string): VerbData | undefined {
  return list.get(verbId(idOrInfinitive))
}
