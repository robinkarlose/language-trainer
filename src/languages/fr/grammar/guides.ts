/*
  When to use what: GRAMMAR SPEC.md section 6, copied as written.
*/
import type { GuideInfo } from '../../../lib/grammar/types.ts'

export const GUIDES: readonly GuideInfo[] = [
  {
    slug: 'etre-ou-avoir',
    title: 'Être or avoir?',
    blocks: [
      {
        type: 'points',
        items: [
          'Most verbs take **avoir**.',
          'These take **être**: aller, arriver, descendre, devenir, entrer, monter, mourir, naître, partir, passer, rentrer, rester, retourner, revenir, sortir, tomber, venir.',
          '**All reflexive verbs** take être: je me suis levé.',
          "Six of them take **avoir** when they have a direct object: descendre, monter, passer, rentrer, retourner, sortir. *Je suis sorti.* (I went out.) *J'ai sorti la poubelle.* (I took out the bin.)",
        ],
      },
    ],
    tryTenses: ['passe-compose'],
  },
  {
    slug: 'accord-du-participe',
    title: 'When does the participle agree?',
    blocks: [
      {
        type: 'points',
        items: [
          'With **être**, it agrees with the subject: elle est partie, ils sont partis.',
          'With **avoir**, it does not: elle a mangé.',
          "But it agrees with a direct object that comes **before** the verb: la lettre que j'ai reçue.",
          "Reflexive verbs: elle s'est lavée, but elle s'est lavé les mains, because the direct object (*les mains*) comes after.",
        ],
      },
    ],
    tryTenses: ['passe-compose', 'plus-que-parfait'],
  },
  {
    slug: 'passe-compose-ou-imparfait',
    title: 'Passé composé or imparfait?',
    blocks: [
      {
        type: 'points',
        items: [
          '**Passé composé:** what happened. **Imparfait:** what was going on, or what used to happen.',
          '*Je lisais quand tu as appelé.* (I was reading when you called.)',
          '*Il pleuvait, alors nous avons pris un taxi.* (It was raining, so we took a taxi.)',
          "Clues for the passé composé: hier, soudain, une fois, puis. Clues for the imparfait: d'habitude, tous les jours, pendant que, à l'époque.",
          "Some verbs change meaning: je savais (I knew), j'ai su (I found out); je connaissais (I knew), j'ai connu (I met, I got to know).",
        ],
      },
    ],
    tryTenses: ['passe-compose', 'imparfait'],
  },
  {
    slug: 'subjonctif-ou-indicatif',
    title: 'Subjunctive or not?',
    blocks: [
      {
        type: 'points',
        items: [
          "**Subjunctive after:** il faut que, vouloir que, avant que, pour que, bien que, à moins que, jusqu'à ce que, être content que, avoir peur que, douter que, il est possible que.",
          '**Indicative after:** penser que, croire que, espérer que, savoir que, parce que, pendant que, après que, il est probable que.',
          "*Penser* and *croire* often take the subjunctive in the negative: *Je ne pense pas qu'il vienne.*",
          'Same subject in both parts: use the infinitive. *Je veux partir*, not "je veux que je parte".',
        ],
      },
    ],
    tryTenses: ['subjonctif-present'],
  },
  {
    slug: 'phrases-avec-si',
    title: 'Sentences with si',
    blocks: [
      {
        type: 'table',
        table: {
          head: ['After si', 'In the other part', 'Example'],
          rows: [
            [
              'présent',
              'futur, présent or impératif',
              "Si j'ai le temps, je viendrai. (If I have time, I will come.)",
            ],
            [
              'imparfait',
              'conditionnel présent',
              "Si j'avais le temps, je viendrais. (If I had time, I would come.)",
            ],
            [
              'plus-que-parfait',
              'conditionnel passé',
              "Si j'avais eu le temps, je serais venu. (If I had had time, I would have come.)",
            ],
          ],
        },
      },
      {
        type: 'points',
        items: [
          'No future or conditional right after *si* meaning "if".',
          'When *si* means "whether", the future is fine: *Je ne sais pas s\'il viendra.*',
        ],
      },
    ],
    tryTenses: ['imparfait', 'conditionnel-present', 'plus-que-parfait', 'conditionnel-passe'],
  },
  {
    slug: 'negation-et-pronoms',
    title: 'Where do ne, pas and pronouns go?',
    blocks: [
      {
        type: 'points',
        items: [
          '**Simple tense:** Je **ne** le vois **pas**.',
          "**Compound tense:** both go around avoir or être: Je **ne** l'ai **pas** reçu.",
          '**Two verbs:** the pronoun goes before the infinitive: Je vais **le** voir. Je ne vais pas **le** voir.',
          '**Imperative:** Prends-**le** ! but Ne **le** prends pas !',
          '**Before an infinitive**, *ne pas* stays together: Je préfère **ne pas** venir.',
          "*Personne* goes after the participle: Je n'ai vu **personne**.",
        ],
      },
    ],
    tryTenses: ['present', 'passe-compose'],
  },
]
