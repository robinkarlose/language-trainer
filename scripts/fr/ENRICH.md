# Writing the French word batches (build step 3)

You are adding English meanings, one example sentence and a few common phrases to French words for a
personal vocabulary app. The learner is an English speaker, a strong B1 in French aiming for B2 and C1.
The words are the 5,000 most frequent French words, in batches of 100. Everything you write will be
studied as correct French, so accuracy matters more than speed.

## How to do one batch

1. `node scripts/fr/enrich.ts input <N>` prints the batch's words: rank, id, lemma, part of speech,
   the gender from the word list (nouns), and the CEFR level.
2. Write `data/fr/enriched/batch-<NNN>.json` (three digits: batch 7 is `batch-007.json`): a JSON array
   with one object per word, in the same order, **one object per line**.
3. `node scripts/fr/enrich.ts check <N>`. Fix every ERROR. Read the warnings and fix the real problems
   (a warning about a gender you deliberately changed, or a word with no good phrase, can stay).
4. Re-read your batch once as a strict French teacher and historian: unnatural French, a wrong fact,
   a wrong gender, a meaning that is not the main one. Fix what you find, then run the check again.

## Format

```json
[
{"id":"fr:décision-n","gender":"f","meanings":["decision"],"example":"La décision de construire la tour Eiffel pour l'Exposition universelle de 1889 a fait scandale.","exampleEn":"The decision to build the Eiffel Tower for the 1889 World's Fair caused an outcry.","cloze":"décision","phrases":[["prendre une décision","to make a decision","décision"],["une décision difficile","a difficult decision","décision"]],"topic":"19th-century"},
{"id":"fr:prendre-v","meanings":["to take","to have (food or drink)","to catch (a train, a bus)"],"example":"Les visiteurs prennent le petit train qui traverse les jardins de Versailles.","exampleEn":"Visitors take the little train that crosses the gardens of Versailles.","cloze":"prennent","phrases":[["prendre une décision","to make a decision","prendre"],["prendre le temps de","to take the time to","prendre"],["prendre un café","to have a coffee","prendre"]],"topic":"baroque"},
{"id":"fr:souvenir-v","display":"se souvenir","meanings":["to remember"],"example":"Au début du XXe siècle, de vieux Parisiens se souvenaient encore de la Commune.","exampleEn":"At the start of the 20th century, some old Parisians still remembered the Commune.","cloze":"souvenaient","phrases":[["se souvenir de quelque chose","to remember something","souvenir"],["si je me souviens bien","if I remember rightly","souviens"]],"topic":"19th-century","notes":"Always with de: je me souviens de lui. Same meaning as se rappeler (no de)."},
{"id":"fr:le-det","meanings":["the","him, her, it (object pronoun)"],"example":"Le château de Versailles devient la résidence officielle de la cour en 1682.","exampleEn":"The Palace of Versailles becomes the official residence of the court in 1682.","cloze":"Le","phrases":[],"topic":"baroque","notes":"la (f), l' before a vowel, les (plural)."}
]
```

Fields, in this order:

- `id`: copy it exactly from the input.
- `gender` (nouns only, always): `"m"`, `"f"` or `"m/f"`. Keep the word list's gender unless it is wrong.
  The word list says `m/f` both for real two-gender nouns and for nouns it had no gender for, so
  decide each of those:
  - `"m/f"` only when the same meaning takes either article: mostly people (le/la collègue, un/une élève).
  - When the two genders mean different things (le livre = book, la livre = pound; le tour, la tour),
    give the gender of the most common meaning and put the other one in `notes`.
  - Nouns of people with a separate feminine form (l'ouvrier / l'ouvrière, l'habitant / l'habitante):
    `"m"`, with the feminine in `notes` ("f: ouvrière").
- `display` (optional, usually left out): the app builds it from the gender, e.g. "la maison",
  "l'arbre (m)", "le/la collègue". Add it only when that would be wrong or unnatural:
  - nouns normally used in the plural: `"les vacances (f)"`, `"les gens (m)"`, `"les ciseaux (m)"`
  - verbs normally used as pronominal verbs: `"se souvenir"`, `"s'asseoir"`, `"se taire"`
    (not verbs that are just as common without se, like lever / se lever)
- `meanings`: 1 to 3 English meanings, the most common first, lower case, no full stop.
  - Each item is a different sense. Don't list synonyms of one sense as separate items.
  - The first one is used as a multiple-choice option: make it the main everyday sense, short (1 to 4 words).
  - Verbs start with "to". Add a few words in brackets when a sense needs it: "to have (food or drink)".
  - British English spelling (colour, centre, realise, holidays).
  - Meanings must reflect how the word is used in modern French, not old or rare senses.
- `example`: one natural French sentence, roughly B1 to B2, usually 8 to 20 words, using the word in
  its main sense (see the theme below).
  - Use the present (very common in French history writing), the passé composé or the imparfait.
    Avoid the passé simple.
  - The word must appear exactly once in the sentence, in a form that is not elided
    (write "je", "le", "que", "ne", not j', l', qu', n'). Pick a sentence where that works.
- `exampleEn`: a natural English translation of the example.
- `cloze`: the exact form of the word as it appears in the example (conjugated, plural, feminine...),
  same letters and accents. For pronominal verbs, only the verb ("souvenaient", not "se souvenaient").
  For multi-word words ("parce que", "tout à fait") the whole expression.
- `phrases`: 1 to 3 common phrases (collocations) that a B1 to B2 learner should know, as
  `[phrase, English, blank]`, where `blank` is the word's exact form inside the phrase.
  - Pick what French speakers really say most: verb + noun (prendre une décision), adjective + noun,
    noun + de + noun, fixed expressions (avoir lieu, en fait, au fur et à mesure).
  - Short (2 to 6 words), verbs in the infinitive, not whole sentences, not the example sentence again.
  - The blank must appear exactly once in the phrase, not elided.
  - Use `[]` only for basic grammar words (le, de, que, je...) where no phrase would help.
- `topic`: the theme of the example: `medieval`, `renaissance`, `baroque`, `19th-century`, `modern`,
  `art` or `everyday` (see below).
- `notes` (optional, most words have none): one short, useful tip, under about 15 words: false friends
  ("actuellement = currently, not actually"), the other gender's meaning ("la livre = pound"),
  a common construction ("penser à quelqu'un"), an irregular form worth knowing ("vieil before a vowel").
- `flag` (optional, rare): if the word itself looks wrong for the list (not a real word, wrong part of
  speech), say why in a few words. Still fill in everything else as well as you can.

JSON details: straight double quotes for JSON, straight apostrophes (') in the text. Never put a
double quote inside a text: use « » for quotes in French and ' ' in English.

## Theme of the example sentences

The learner loves European, especially French, history, art and architecture. **At least 70% of the
sentences in each batch** should be on that theme, spread across the periods:

| topic | what it covers |
|---|---|
| `medieval` | castles and cathedrals, the Capetians, Gothic architecture, Joan of Arc, the Hundred Years' War, abbeys, pilgrims, knights |
| `renaissance` | the Loire châteaux, François Ier, Leonardo da Vinci at Amboise, the wars of religion, Henri IV |
| `baroque` | Versailles, Louis XIV, Molière, Le Nôtre's gardens, the classical age, the 1600s and 1700s up to 1789 |
| `19th-century` | the Revolution (from 1789) and Napoleon, Haussmann's Paris, the railways, Victor Hugo, Impressionism, the Belle Époque, the Eiffel Tower |
| `modern` | from 1914: both World Wars, the Liberation, the Fifth Republic, museums and heritage today, restoration work, visitors |
| `art` | painting, sculpture, stained glass, tapestries, museums and architecture in general, not tied to one period |
| `everyday` | ordinary life, for words where a history sentence would feel forced |

- **Facts must be accurate**: names, dates, places, who built what. If you are not sure of a fact,
  write a sentence that does not depend on it (no date, or a general statement such as "Les bâtisseurs
  de cathédrales travaillaient souvent pendant des générations."). Never invent quotations.
- Vary the subjects: don't keep returning to Versailles and Louis XIV. Within a batch, use many
  different places, people and periods.
- **Spotlight subjects.** Batches are written separately, so to keep the whole list varied each batch
  has its own spotlight list below (use the line for the last digit of the batch number: batch 7 and
  batch 17 use line 7). Draw most themed sentences from your spotlight line, and use other subjects
  freely too, but avoid the most famous ones that every batch would pick: Versailles and Louis XIV,
  the Impressionists, the Louvre and Notre-Dame should each appear at most twice per batch.
- Some facts are already used many times in earlier batches, so don't use them again: the height of
  the Beauvais choir (48 m), its collapse in 1284, and Chambord's 426 rooms and double staircase. Pick
  another detail about the place, or another place.
- Natural French comes first. Basic or abstract words (pronouns, conjunctions, feelings) can still have
  a themed sentence ("Le guide nous explique pourquoi la tour penche."), but if it would sound forced,
  write an everyday sentence and use `everyday`.
- Daily-life words can be themed through visits, guides, museums, restorers, tourists, visitors.

## Spotlight subjects (by the last digit of the batch number)

0. Romanesque abbeys and churches (Vézelay, Conques, Cluny founded in 910, Fontenay), the Bayeux Tapestry and William the Conqueror (1066), Eleanor of Aquitaine, Mont-Saint-Michel; Fontainebleau and its Italian painters (Rosso, Primaticcio); Eiffel's Garabit viaduct (1884), Jules Verne; Le Corbusier's Villa Savoye.
1. Gothic cathedrals: Saint-Denis and Abbot Suger, Reims (coronations), Amiens, Beauvais's very tall choir, Chartres's stained glass; Chenonceau, Diane de Poitiers and Catherine de Médicis; Vauban's fortresses; Viollet-le-Duc's restorations (Carcassonne, Pierrefonds); the Centre Pompidou (1977).
2. The Hundred Years' War (Crécy 1346, Poitiers 1356, Agincourt 1415), Bertrand du Guesclin, the Palais des Papes in Avignon; Leonardo da Vinci at Amboise and Clos Lucé, François Ier and Marignan (1515); Molière's comedies and the Comédie-Française (founded in 1680, after Molière's death); Victor Hugo and Les Misérables (1862); Marie Curie.
3. The Cathars and Carcassonne, the Crusades, Saint Louis (Louis IX); Montaigne and Rabelais; Richelieu and the Académie française (1635), Corneille and Racine; Haussmann's boulevards, the Opéra Garnier (1875); Coco Chanel.
4. Troubadours, courtly love and the Song of Roland; Henri IV, the Edict of Nantes (1598), the Pont Neuf (finished in 1607); the Hall of Mirrors (1678 to 1684) and Charles Le Brun; the Arc de Triomphe; the 1900 World's Fair, the Grand Palais and Petit Palais, the first Métro line and Guimard's entrances (1900).
5. Philippe Auguste's fortress of the Louvre, the Sorbonne (founded by Robert de Sorbon in 1257); Chambord and its double staircase; Vaux-le-Vicomte, Fouquet's party and arrest (1661); Balzac and Alexandre Dumas; D-Day and the Normandy beaches (6 June 1944).
6. Joan of Arc (Orléans 1429, Charles VII crowned at Reims in 1429, Rouen 1431); Blois and Louis XII; Lully and the court ballets; Monet at Giverny, his water lilies and Rouen Cathedral series; Verdun (1916).
7. Castles and knights: Château Gaillard (built for Richard the Lionheart in 1196 to 1198), tournaments, sieges; Azay-le-Rideau, Villandry (its gardens were recreated in the 20th century); Marie-Antoinette's Hameau at the Petit Trianon; Courbet, Millet's L'Angélus, the Barbizon painters; the Musée d'Orsay (opened in 1986 in a former railway station).
8. Monks copying manuscripts, illuminated books such as the Très Riches Heures du Duc de Berry; the first printing press in Paris (1470), Ronsard and the Pléiade poets; Hardouin-Mansart's dome of the Invalides; Napoleon's remains brought back to the Invalides (1840), Louis Pasteur; Picasso and the Bateau-Lavoir in Montmartre.
9. Gargoyles, cathedral builders and their guilds, medieval markets and fairs; Pierre Lescot's wing of the Louvre, the Mona Lisa brought to France by Leonardo; the fountains of Versailles and the Machine de Marly; Rodin, Seurat and Toulouse-Lautrec; the restoration of Notre-Dame after the 2019 fire (reopened in December 2024).

## Quality checklist

- Is the gender right? Is the first meaning the one a French speaker thinks of first?
- Would a French person actually say or write this sentence? Is it free of anglicisms?
- Is every historical detail true?
- Does the cloze form appear exactly once, spelled exactly as in the sentence?
- Are the phrases ones a French speaker uses often, with a natural English equivalent?
