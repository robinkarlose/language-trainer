/*
  The three verb groups: GRAMMAR SPEC.md section 4, copied as written.
  The footnote mark on protéger is ∗ (not *), which would open an italic in RichText.
  Group 3 has no list of common verbs in the spec: it lists the regular -re row of its table.
*/
import type { VerbGroupInfo } from '../../../lib/grammar/types.ts'
import { verbId } from './verbs.ts'

export const GROUPS: readonly VerbGroupInfo[] = [
  {
    number: 1,
    title: 'Group 1: infinitive in -er',
    intro: [
      'About nine French verbs in ten. Model: **parler** (parlé, avoir). The only common -er verb that is **not** in group 1 is *aller*.',
      '**Spelling changes.** These verbs are regular to the ear, but the spelling shifts:',
    ],
    model: 'parler',
    verbs: [
      'parler', 'passer', 'aimer', 'penser', 'trouver', 'regarder', 'laisser', 'donner', 'arriver', 'demander', 'rester', 'chercher', 'jouer', 'tomber', 'entrer', 'aider',
    ].map(verbId),
    table: {
      head: ['Type', 'Model', 'What changes', 'Example', 'Same pattern'],
      rows: [
        [
          '-ger',
          'manger',
          'g becomes ge before a and o',
          'nous mangeons, je mangeais',
          'changer, bouger, protéger∗, obliger',
        ],
        [
          '-cer',
          'commencer',
          'c becomes ç before a and o',
          'nous commençons, je commençais',
          'avancer, lancer, placer, annoncer',
        ],
        [
          'e + consonant + er',
          'acheter',
          'e becomes è before a silent e, and in the future',
          "j'achète, j'achèterai",
          'lever, mener, emmener, amener, enlever',
        ],
        [
          'é + consonant + er',
          'préférer',
          'é becomes è before a silent e, but not in the future',
          'je préfère, je préférerai (je préfèrerai is also right)',
          'espérer, répéter, inquiéter, posséder',
        ],
        [
          '-eler, -eter',
          'appeler, jeter',
          'the consonant doubles before a silent e, and in the future',
          "j'appelle, je jetterai",
          'rappeler, rejeter',
        ],
        [
          '-ayer',
          'payer',
          'y can become i before a silent e: both are right',
          'je paie or je paye',
          'essayer',
        ],
        [
          '-oyer, -uyer',
          'nettoyer, essuyer',
          'y becomes i before a silent e, and in the future',
          "je nettoie, j'essuierai",
          'employer, appuyer, ennuyer',
        ],
      ],
    },
    notes: ['∗ *protéger* changes twice: je protège, nous protégeons.'],
  },
  {
    number: 2,
    title: 'Group 2: infinitive in -ir with -iss-',
    intro: ['Fully regular. Model: **finir** (fini, avoir). The test: *nous* ends in **-issons**.'],
    model: 'finir',
    verbs: [
      'finir', 'agir', 'choisir', 'réussir', 'réfléchir', 'saisir', 'remplir', 'grandir', 'réunir', 'obéir', 'subir', 'établir',
    ].map(verbId),
  },
  {
    number: 3,
    title: 'Group 3: everything else',
    intro: ['The group of the irregular verbs, but it has small patterns that save work:'],
    model: 'attendre',
    verbs: [
      'attendre', 'entendre', 'rendre', 'perdre', 'répondre', 'vendre', 'défendre', 'tendre', 'descendre',
    ].map(verbId),
    table: {
      head: ['Pattern', 'Model', 'How it works', 'Same pattern'],
      rows: [
        [
          'Regular -re',
          'attendre (attendu)',
          "j'attends, tu attends, il attend, nous attendons, vous attendez, ils attendent",
          'entendre, rendre, perdre, répondre, vendre, défendre, tendre, descendre',
        ],
        [
          '-tir, -mir, -vir',
          'partir (parti)',
          'loses the last consonant of the stem in the singular: je pars, nous partons',
          'sortir, sentir, mentir, dormir, servir',
        ],
        [
          '-vrir, -frir',
          'ouvrir (ouvert)',
          "takes the group 1 endings in the présent: j'ouvre",
          'couvrir, découvrir, offrir, souffrir',
        ],
        [
          '-enir',
          'venir (venu)',
          'je viens, nous venons, ils viennent, je viendrai',
          'devenir, revenir, tenir, obtenir',
        ],
        [
          '-uire',
          'conduire (conduit)',
          'je conduis, nous conduisons',
          'produire, construire, détruire, traduire',
        ],
        [
          '-indre',
          'craindre (craint)',
          'je crains, nous craignons',
          'peindre, éteindre, atteindre, rejoindre',
        ],
      ],
    },
  },
]
