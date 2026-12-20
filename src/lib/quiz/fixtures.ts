/* A small French word list shared by the quiz tests. Not used by the app. */
import type { Collocation, Word } from '../types.ts'

type Spec = Partial<Word> & Pick<Word, 'id' | 'rank' | 'lemma' | 'pos' | 'meanings'>

function word(spec: Spec): Word {
  return {
    display: spec.lemma,
    example: `Je parle de ${spec.lemma} ici.`,
    exampleEn: 'I talk about it here.',
    exampleClozeForm: spec.lemma,
    collocations: [],
    level: 'A1',
    levelEstimated: false,
    ...spec,
  } as Word
}

const decision: Collocation = { phrase: 'prendre une décision', en: 'to make a decision', blank: 'décision' }

export const WORDS: Word[] = [
  word({ id: 'fr:maison-n', rank: 100, lemma: 'maison', pos: 'noun', gender: 'f', display: 'la maison', meanings: ['house'] }),
  word({ id: 'fr:livre-n', rank: 120, lemma: 'livre', pos: 'noun', gender: 'm', display: 'le livre', meanings: ['book'] }),
  word({
    id: 'fr:decision-n',
    rank: 130,
    lemma: 'décision',
    pos: 'noun',
    gender: 'f',
    display: 'la décision',
    meanings: ['decision'],
    example: 'Elle a pris une décision difficile.',
    exampleEn: 'She made a difficult decision.',
    exampleClozeForm: 'décision',
    collocations: [decision],
  }),
  word({ id: 'fr:arbre-n', rank: 150, lemma: 'arbre', pos: 'noun', gender: 'm', display: "l'arbre (m)", meanings: ['tree'] }),
  word({ id: 'fr:chat-n', rank: 160, lemma: 'chat', pos: 'noun', gender: 'm', display: 'le chat', meanings: ['cat'] }),
  word({ id: 'fr:ecole-n', rank: 170, lemma: 'école', pos: 'noun', gender: 'f', display: "l'école", meanings: ['school'] }),
  word({
    id: 'fr:prendre-v',
    rank: 50,
    lemma: 'prendre',
    pos: 'verb',
    display: 'prendre',
    meanings: ['to take'],
    example: 'Il va prendre le train.',
    exampleEn: 'He is going to take the train.',
    exampleClozeForm: 'prendre',
    collocations: [{ phrase: 'prendre un café', en: 'to have a coffee', blank: 'prendre' }],
  }),
  word({ id: 'fr:manger-v', rank: 60, lemma: 'manger', pos: 'verb', display: 'manger', meanings: ['to eat'] }),
  word({ id: 'fr:voir-v', rank: 70, lemma: 'voir', pos: 'verb', display: 'voir', meanings: ['to see'] }),
  word({ id: 'fr:aller-v', rank: 80, lemma: 'aller', pos: 'verb', display: 'aller', meanings: ['to go'] }),
  word({ id: 'fr:petit-a', rank: 90, lemma: 'petit', pos: 'adj', display: 'petit', meanings: ['small'] }),
  word({ id: 'fr:grand-a', rank: 95, lemma: 'grand', pos: 'adj', display: 'grand', meanings: ['big'] }),
  word({ id: 'fr:vite-r', rank: 300, lemma: 'vite', pos: 'adv', display: 'vite', meanings: ['quickly'] }),
  word({ id: 'fr:bien-r', rank: 310, lemma: 'bien', pos: 'adv', display: 'bien', meanings: ['well'] }),
]
