import { describe, expect, it } from 'vitest'
import { checkSentence } from '../../../lib/grammar/sentenceCheck.ts'
import { frenchGrammar } from './index.ts'
import { frenchAccentMatters, SENTENCE_RULES } from './sentenceRules.ts'

const check = (typed: string, model: string) => checkSentence(typed, [model], { rules: SENTENCE_RULES })

describe('French gender swaps in typed sentences', () => {
  it('is the pack’s rule set', () => {
    expect(frenchGrammar.sentenceRules).toBe(SENTENCE_RULES)
  })

  it.each([
    ['Le table est dans la cuisine.', 'La table est dans la cuisine.', 'la table'],
    ['Il a acheté un voiture rouge.', 'Il a acheté une voiture rouge.', 'une voiture'],
    ['Cette livre est passionnant.', 'Ce livre est passionnant.', 'ce livre'],
    ['Ce affiche est belle.', 'Cette affiche est belle.', 'cette affiche'],
    ['Cette homme est mon voisin.', 'Cet homme est mon voisin.', 'cet homme'],
    ['Ma frère habite à Lyon.', 'Mon frère habite à Lyon.', 'mon frère'],
    ['Ton maison est grande.', 'Ta maison est grande.', 'ta maison'],
    ['Elle a perdu son clé.', 'Elle a perdu sa clé.', 'sa clé'],
    ['Ma amie arrive demain.', 'Mon amie arrive demain.', 'mon amie'],
    ['Il boit de la café.', 'Il boit du café.', 'du café'],
    ['On va au plage.', 'On va à la plage.', 'à la plage'],
    ["Je pense à la hôpital.", "Je pense à l'hôpital.", "à l'hôpital"],
    ['Quel heure est-il ?', 'Quelle heure est-il ?', 'quelle heure'],
    ['Quelles films as-tu vus ?', 'Quels films as-tu vus ?', 'quels films'],
    ["Je n'ai aucun idée.", "Je n'ai aucune idée.", 'aucune idée'],
    ["Le eau est froide.", "L'eau est froide.", "l'eau"],
  ])('forgives %s for %s', (typed, model, slip) => {
    expect(check(typed, model)).toMatchObject({ kind: 'correct', genderSlips: [slip] })
  })

  it.each([
    // Pronouns that stand for a noun: the note names the pronoun alone
    ['Ta voiture est rouge ; le mien est au garage.', 'Ta voiture est rouge ; la mienne est au garage.', 'la mienne'],
    ['Ce stylo est à toi ? Non, ce n’est pas la tienne.', 'Ce stylo est à toi ? Non, ce n’est pas le tien.', 'le tien'],
    ['Elle pense à son fils, et lui à la sienne.', 'Elle pense à son fils, et lui au sien.', 'au sien'],
    ['Il parle de ses idées et des miens.', 'Il parle de ses idées et des miennes.', 'des miennes'],
    ['Tu préfères quelle robe ? Celui de gauche.', 'Tu préfères quelle robe ? Celle de gauche.', 'celle'],
    ['Ces gâteaux sont bons, surtout celles-ci.', 'Ces gâteaux sont bons, surtout ceux-ci.', 'ceux-ci'],
    ['J’ai deux billets : laquelle veux-tu ?', 'J’ai deux billets : lequel veux-tu ?', 'lequel'],
    ['Parmi ces films, lesquelles préfères-tu ?', 'Parmi ces films, lesquels préfères-tu ?', 'lesquels'],
    ['Chacune de ces livres coûte dix euros.', 'Chacun de ces livres coûte dix euros.', 'chacun'],
  ])('forgives the pronoun in %s for %s', (typed, model, slip) => {
    expect(check(typed, model)).toMatchObject({ kind: 'correct', genderSlips: [slip] })
  })

  it('swaps auquel with à laquelle, duquel with de laquelle, and le nôtre with la nôtre', () => {
    expect(check('Voici le projet à laquelle je pense.', 'Voici le projet auquel je pense.')).toMatchObject({ kind: 'correct', genderSlips: ['auquel'] })
    expect(check('La femme duquel je parle est là.', 'La femme de laquelle je parle est là.')).toMatchObject({ kind: 'correct', genderSlips: ['de laquelle'] })
    expect(check('Votre maison est plus grande que le nôtre.', 'Votre maison est plus grande que la nôtre.')).toMatchObject({ kind: 'correct', genderSlips: ['la nôtre'] })
  })

  it('names every slip', () => {
    expect(check('La chat du voisine dort sur une canapé.', 'Le chat de la voisine dort sur un canapé.')).toMatchObject({
      kind: 'correct',
      genderSlips: ['le chat', 'de la voisine', 'un canapé'],
    })
  })

  it.each([
    // Object pronouns: who is meant, not a noun's gender
    ['Je le vois tous les jours.', 'Je la vois tous les jours.'],
    ['Tu ne la connais pas.', 'Tu ne le connais pas.'],
    ['Elle me le donne.', 'Elle me la donne.'],
    ['Nous la avons vue.', "Nous l'avons vue."],
    // Agreement that is not a determiner
    ['Elle est content.', 'Elle est contente.'],
    ['Un vieux maison.', 'Une vieille maison.'],
    // Adjective and participle endings: agreement the lessons teach
    ['Elle est allé au marché.', 'Elle est allée au marché.'],
    ['Nous sommes fatigué.', 'Nous sommes fatigués.'],
    // A plural pronoun is not a singular one, nor one person another
    ['Ces robes ? Je préfère celle de gauche.', 'Ces robes ? Je préfère celles de gauche.'],
    ['Ce livre est les miens.', 'Ce livre est le mien.'],
    ['Ce livre est le tien.', 'Ce livre est le sien.'],
    // Article and pronoun that disagree with each other
    ['Ta voiture est rouge ; le mienne est bleue.', 'Ta voiture est rouge ; la mienne est bleue.'],
    // A different word, not another gender
    ['J’ai deux billets : quel veux-tu ?', 'J’ai deux billets : lequel veux-tu ?'],
    // The contraction itself is the mistake
    ['Je parle de le film.', 'Je parle du film.'],
    ['Il va à le cinéma.', 'Il va au cinéma.'],
  ])('leaves %s for the learner to compare with %s', (typed, model) => {
    expect(check(typed, model).kind).toBe('compare')
  })
})

describe('accents that are grammar', () => {
  it('knows the pairs, a final é and the circumflex before a final t', () => {
    for (const [typed, model] of [
      ['a', 'à'],
      ['ou', 'où'],
      ['la', 'là'],
      ['du', 'dû'],
      ['des', 'dès'],
      ['sur', 'sûr'],
      ["jusqu'a", "jusqu'à"],
      ['parle', 'parlé'],
      ['donnes', 'donnés'],
      ['allee', 'allée'],
      ['fut', 'fût'],
      ['eut', 'eût'],
      ['vint', 'vînt'],
    ]) {
      expect(frenchAccentMatters(typed!, model!), `${typed} / ${model}`).toBe(true)
      expect(frenchAccentMatters(model!, typed!), `${model} / ${typed}`).toBe(true)
    }
  })

  it('leaves ordinary missing accents as slips', () => {
    for (const [typed, model] of [
      ['etait', 'était'],
      ['eleve', 'élève'],
      ['tres', 'très'],
      ['apres', 'après'],
      ['connait', 'connaît'],
      ['cout', 'coût'],
      ['deja', 'déjà'],
      ['foret', 'forêt'],
    ]) {
      expect(frenchAccentMatters(typed!, model!), `${typed} / ${model}`).toBe(false)
    }
  })

  it('sends such a sentence to the comparison instead of "mind the accents"', () => {
    const rules = SENTENCE_RULES
    expect(checkSentence('Il est alle a Paris.', ['Il est allé à Paris.'], { rules }).kind).toBe('compare')
    expect(checkSentence("Bien qu'il fut tard, il continua.", ["Bien qu'il fût tard, il continua."], { rules }).kind).toBe('compare')
    expect(checkSentence('Il etait tres content.', ['Il était très content.'], { rules }).kind).toBe('accent')
    // A gender slip and an ordinary missing accent are still forgiven together
    expect(checkSentence('Je pose le tasse sur la table et je suis tres content.', ['Je pose la tasse sur la table et je suis très content.'], { rules }).kind).toBe('accent')
  })
})
