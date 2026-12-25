# Grammar Section: Build Spec (phase 2)

> Hand this file to Claude Code, in the project folder, and ask it to build the grammar section step by step, following section 10.
> It adds to the finished vocabulary site. The first spec (`French learning and vocab SPEC.md`) stays as it is: do not edit it.
> Follow the rules in section 2 of `HANDOFF 1.md`: no push without the user's approval, no personal details in the repo, say roughly what a large job will cost before starting it.
> **Agents:** the user wants agents to write the detailed content. Use them for section 7 (the grammar topics), at most 2 at a time, after giving the rough cost and getting a yes. Sections 3 to 6 are already written: copy them, do not rewrite them.
>
> Parts marked **(added)** were not in the user's request. They are suggestions, and any of them can be dropped without breaking the rest.

---

## 1. What we are building

A **Grammar** section, for a strong B1 learner aiming for B2 and C1. Verbs come first, then the rest of grammar:

1. **A repository of the 21 tenses.** A hamburger menu opens a panel at the side with every tense. Each tense has its own page: when to use it, how to form it, and 2 clear examples.
2. **The three verb groups**, with the patterns to learn for each.
3. **The top 50 irregular verbs**, each with its full conjugation.
4. **When to use which tense (added):** six short guides.
5. **Grammar topics:** prepositions, plus nine more topics (added), in short lessons (section 7).
6. **Conjugation practice (added):** quizzes that feed the daily review, so the forms stick.

**The top 4 tenses always come first**, in this order: **présent, passé composé, imparfait, futur simple**. They head the side menu, are the four large cards on the Grammar page, come first in every conjugation table, and are the tenses selected by default in practice.

---

## 2. Screens

| Address | Screen |
|---|---|
| `/#/grammar` | Grammar home |
| `/#/grammar/tenses/:slug` | One tense |
| `/#/grammar/groups/:number` | Verb group 1, 2 or 3 |
| `/#/grammar/verbs` | Top 50 irregular verbs |
| `/#/grammar/verbs/:verb` | One verb, fully conjugated |
| `/#/grammar/guides/:slug` | One guide (added) |
| `/#/grammar/topics/:topic` | One grammar topic, with its list of lessons |
| `/#/grammar/topics/:topic/:lesson` | One lesson |
| `/#/grammar/practice` | Conjugation practice (added) |

An unknown address shows the existing not-found page.

### 2.1 Getting there
- Add **Grammar** to the top navigation, between Home and Review. Four links do not fit beside the app name on a 390px phone, so hide "Home" below the `sm` breakpoint (the app name already links there).
- Add a **Grammar** card to the "Browse the words" grid on Home.

### 2.2 The hamburger menu
- A hamburger button (☰, labelled "Grammar menu") sits at the top left of **every grammar page**, on phone and desktop.
- It opens a panel that slides in from the **left**: about 320px wide on desktop, up to 85% of the screen on a phone. The page behind it dims.
- Contents, in this order:
  1. **Top 4:** présent, passé composé, imparfait, futur simple
  2. **The other 17 tenses**, under their mood: Indicatif (4), Subjonctif (4), Conditionnel (3), Impératif (2), Infinitif (2), Participe (2)
  3. **Also useful:** the four everyday constructions in section 3.4
  4. **Verbs:** Group 1, Group 2, Group 3, Top 50 irregular verbs
  5. **When to use what:** the six guides
  6. **Grammar topics:** the ten topics in section 7, each opening to show its lessons
  7. **Practice**
- Each tense shows its tag: **Everyday**, **Formal** or **Literary** (section 3).
- The current page is highlighted and scrolled into view when the panel opens.
- It closes on choosing a page, on Escape, on the close button and on a tap outside. Focus moves into the panel and returns to the hamburger button afterwards.
- **Use the native `<dialog>` element with `showModal()`**, rendered in the grammar pages. The site header has `backdrop-blur`, which traps `position: fixed` children inside it, so a panel built inside the header would be cut off. `showModal()` avoids that and handles Escape and focus.
- Respect `prefers-reduced-motion`, which `index.css` already covers for transitions.

### 2.3 Grammar home
- Four large cards for the top 4 tenses, each with its recipe line, for example "j'ai + reçu = j'ai reçu".
- Below them: the three groups, Top 50 irregular verbs, the guides, the grammar topics, and a **Practise** button with the number of conjugations due.

### 2.4 Tense page
From top to bottom:
1. French name, English name and tag. Literary tenses add the line "Learn to recognise it. You won't need to say it."
2. **Recipe:** the building blocks as small tiles, for example `j'ai` + `reçu` = `j'ai reçu`.
3. **When to use it**, then **How to form it**.
4. **Two examples**, large, with the verb form in the accent colour, the English under each, and a speaker button.
5. **Conjugation table** for a verb the learner picks. Default: `recevoir`. Quick choices: parler, finir, attendre, être, avoir, aller, faire, recevoir, plus a search over all the verbs in sections 4 and 5.
6. The "Watch out" line, when there is one.
7. **Practise this tense**, and links to the previous and next tense.

Infinitives and participles have no persons, so they show their one form instead of a six-row table.

### 2.5 Verb page
- Heading: the verb, its English meaning, its group, `avoir` or `être`, the past participle, and a speaker button.
- The top 4 tenses open at the top. The other Everyday tenses follow. Formal and Literary tenses are folded under "Show the literary tenses".
- Irregular forms, meaning forms the group's regular pattern would not give, are in the accent colour.
- "Conjugates the same way": the family from the table in section 5, as links. A family verb opens its own page.
- **Practise this verb**.

### 2.6 Top 50 page
Searchable list in frequency order. Each row: verb, meaning, `je` form of the présent, past participle, `avoir`/`être`, speaker button. The optional 10 from section 5.2 sit under their own heading.

---

## 3. The 21 tenses

The usual school count: 8 indicative + 4 subjunctive + 3 conditional + 2 imperative + 2 infinitive + 2 participle = 21. Some books count differently, for example by leaving out the conditionnel passé 2e forme or by adding the gérondif, so say this once, in small text, on the Grammar home.

**Tags**
- **Everyday** (14): used in normal speech. Learn to say these.
- **Formal** (2): mostly in writing or careful speech.
- **Literary** (5): books and speeches. Learn to recognise them.

The text below is the page content. Use it as written. In the examples, **bold** marks the verb form to highlight.

### 3.1 The top 4

#### 1. Présent · present · Everyday
- **Slug:** `present`
- **Recipe:** parl- + e = je parle
- **When:** what is happening now, habits and general facts. With *depuis*, it also covers something that started in the past and is still going on.
- **How:** drop the infinitive ending and add the group's endings. Group 1 (-er): -e, -es, -e, -ons, -ez, -ent. Group 2 (-ir): -is, -is, -it, -issons, -issez, -issent. Group 3: usually -s, -s, -t, -ons, -ez, -ent, often with a stem that changes.
- **Example 1:** J'**habite** ici depuis trois ans. (I have been living here for three years.)
- **Example 2:** Le Louvre **attire** des millions de visiteurs chaque année. (The Louvre attracts millions of visitors every year.)
- **Watch out:** French has one present. *Je parle* is both "I speak" and "I am speaking".

#### 2. Passé composé · past (completed) · Everyday
- **Slug:** `passe-compose`
- **Recipe:** j'ai + reçu = j'ai reçu
- **When:** a finished action or event in the past: what happened.
- **How:** présent of *avoir* or *être* + past participle. Participles: -er gives -é (parlé), group 2 gives -i (fini), regular -re gives -u (attendu). Irregular ones are learned one by one (reçu, pris, fait).
- **Example 1:** J'**ai reçu** ta lettre ce matin. (I got your letter this morning.)
- **Example 2:** Édith Piaf **est née** à Paris en 1915. (Édith Piaf was born in Paris in 1915.)
- **Watch out:** with *être*, the participle agrees with the subject: il est né, elle est née.

#### 3. Imparfait · imperfect · Everyday
- **Slug:** `imparfait`
- **Recipe:** (nous) recev- + ais = je recevais
- **When:** the background in the past: descriptions, habits ("used to") and actions in progress ("was doing").
- **How:** take the *nous* form of the présent, drop -ons, add -ais, -ais, -ait, -ions, -iez, -aient. The only exception is *être*: j'étais.
- **Example 1:** Enfant, je **jouais** dehors tous les soirs. (As a child, I used to play outside every evening.)
- **Example 2:** Au Moyen Âge, les pèlerins **marchaient** jusqu'à Saint-Jacques-de-Compostelle. (In the Middle Ages, pilgrims walked all the way to Santiago de Compostela.)
- **Watch out:** the spelling follows the sound: je mangeais, but nous mangions; je commençais, but nous commencions.

#### 4. Futur simple · future · Everyday
- **Slug:** `futur-simple`
- **Recipe:** recevr- + ai = je recevrai
- **When:** what will happen: plans, predictions and promises.
- **How:** take the infinitive (drop the final -e of -re verbs) and add -ai, -as, -a, -ons, -ez, -ont. Some verbs have a special stem: ser- (être), aur- (avoir), ir- (aller), fer- (faire), recevr- (recevoir).
- **Example 1:** Je t'**appellerai** demain. (I will call you tomorrow.)
- **Example 2:** Nous **visiterons** Versailles au printemps. (We will visit Versailles in the spring.)
- **Watch out:** after *quand* about the future, French uses the future: quand tu arriveras ("when you arrive").

### 3.2 The rest of the indicatif

#### 5. Plus-que-parfait · past perfect · Everyday
- **Slug:** `plus-que-parfait`
- **Recipe:** j'avais + reçu = j'avais reçu
- **When:** something that had already happened before another past event ("had done").
- **How:** imparfait of *avoir* or *être* + past participle.
- **Example 1:** J'**avais** déjà **mangé** quand tu as appelé. (I had already eaten when you called.)
- **Example 2:** Le train **était parti** quand nous sommes arrivés. (The train had left when we arrived.)

#### 6. Passé simple · simple past · Literary
- **Slug:** `passe-simple`
- **Recipe:** reç- + us = je reçus
- **When:** completed events in novels, tales and history books. Speech uses the passé composé instead.
- **How:** -er verbs take -ai, -as, -a, -âmes, -âtes, -èrent. Most others take -is, -is, -it, -îmes, -îtes, -irent or -us, -us, -ut, -ûmes, -ûtes, -urent. *Venir* and *tenir* take -ins, -ins, -int, -înmes, -întes, -inrent.
- **Example 1:** Ils **vécurent** heureux et **eurent** beaucoup d'enfants. (They lived happily ever after. Literally: they lived happy and had many children.)
- **Example 2:** Louis XIV **mourut** en 1715. (Louis XIV died in 1715.)

#### 7. Passé antérieur · past anterior · Literary
- **Slug:** `passe-anterieur`
- **Recipe:** j'eus + reçu = j'eus reçu
- **When:** in literary writing, something that happened just before an event told in the passé simple, often after *quand*, *dès que* or *après que*.
- **How:** passé simple of *avoir* or *être* + past participle.
- **Example 1:** Dès qu'il **eut fini** son discours, la foule applaudit. (As soon as he had finished his speech, the crowd applauded.)
- **Example 2:** Quand elle **fut partie**, la maison devint silencieuse. (When she had left, the house became silent.)

#### 8. Futur antérieur · future perfect · Everyday
- **Slug:** `futur-anterieur`
- **Recipe:** j'aurai + reçu = j'aurai reçu
- **When:** something that will be finished before a moment in the future ("will have done").
- **How:** futur simple of *avoir* or *être* + past participle.
- **Example 1:** J'**aurai fini** avant midi. (I will have finished before noon.)
- **Example 2:** Quand tu arriveras, ils **seront** déjà **partis**. (When you arrive, they will already have left.)

### 3.3 The other moods

#### 9. Subjonctif présent · present subjunctive · Everyday
- **Slug:** `subjonctif-present`
- **Recipe:** (ils) reçoiv- + e = que je reçoive
- **When:** after expressions of need, wish, feeling or doubt, and after some conjunctions: il faut que, vouloir que, pour que, avant que, bien que.
- **How:** take the *ils* form of the présent, drop -ent, add -e, -es, -e, -ent. *Nous* and *vous* are the same as in the imparfait. Irregular: être, avoir, aller, faire, pouvoir, savoir, vouloir, valoir, falloir.
- **Example 1:** Il faut que tu **viennes** ce soir. (You have to come this evening.)
- **Example 2:** Je veux que nous **fassions** le tour du château. (I want us to walk around the château.)
- **Watch out:** with the same subject in both parts, use the infinitive: je veux partir.

#### 10. Subjonctif passé · past subjunctive · Everyday
- **Slug:** `subjonctif-passe`
- **Recipe:** que j'aie + reçu = que j'aie reçu
- **When:** in the same places as the subjonctif présent, when the action is already finished.
- **How:** subjonctif présent of *avoir* or *être* + past participle.
- **Example 1:** C'est dommage qu'elle **soit partie** si tôt. (It's a shame that she left so early.)
- **Example 2:** Il est possible qu'ils **aient oublié**. (They may have forgotten.)

#### 11. Subjonctif imparfait · imperfect subjunctive · Literary
- **Slug:** `subjonctif-imparfait`
- **Recipe:** (tu) reçus + se = que je reçusse
- **When:** the subjunctive after a past verb, in classical and literary writing. Speech uses the subjonctif présent instead.
- **How:** take the *tu* form of the passé simple and add -se, -ses, -sions, -siez, -sent. The *il* form drops the s and takes a circumflex and a t: qu'il reçût, qu'il parlât.
- **Example 1:** Il fallait qu'il **partît** avant l'aube. (He had to leave before dawn.)
- **Example 2:** Le roi voulait que ses ministres **vinssent** à Versailles. (The king wanted his ministers to come to Versailles.)

#### 12. Subjonctif plus-que-parfait · pluperfect subjunctive · Literary
- **Slug:** `subjonctif-plus-que-parfait`
- **Recipe:** que j'eusse + reçu = que j'eusse reçu
- **When:** in literary writing, for an action finished before another past action, where the subjunctive is needed.
- **How:** subjonctif imparfait of *avoir* or *être* + past participle.
- **Example 1:** Je regrettais qu'il **fût parti** sans un mot. (I was sorry that he had left without a word.)
- **Example 2:** Bien qu'elle **eût gagné** le procès, elle restait inquiète. (Although she had won the case, she was still worried.)

#### 13. Conditionnel présent · present conditional · Everyday
- **Slug:** `conditionnel-present`
- **Recipe:** recevr- + ais = je recevrais
- **When:** what would happen, polite requests, and advice (tu devrais).
- **How:** the futur simple stem + the imparfait endings: -ais, -ais, -ait, -ions, -iez, -aient.
- **Example 1:** Je **voudrais** un café, s'il vous plaît. (I would like a coffee, please.)
- **Example 2:** Si j'avais le temps, je **visiterais** tous les châteaux de la Loire. (If I had the time, I would visit all the châteaux of the Loire.)
- **Watch out:** one letter separates je recevrai (I will) from je recevrais (I would).

#### 14. Conditionnel passé · past conditional · Everyday
- **Slug:** `conditionnel-passe`
- **Recipe:** j'aurais + reçu = j'aurais reçu
- **When:** what would have happened, and regrets (j'aurais dû, "I should have").
- **How:** conditionnel présent of *avoir* or *être* + past participle.
- **Example 1:** J'**aurais dû** te prévenir. (I should have warned you.)
- **Example 2:** Si nous étions partis plus tôt, nous **aurions vu** le coucher du soleil. (If we had left earlier, we would have seen the sunset.)

#### 15. Conditionnel passé 2e forme · second past conditional · Literary
- **Slug:** `conditionnel-passe-2`
- **Recipe:** j'eusse + reçu = j'eusse reçu
- **When:** the same meaning as the conditionnel passé, in older or very literary texts.
- **How:** exactly the forms of the subjonctif plus-que-parfait, without *que*.
- **Example 1:** Il **eût préféré** rester seul. (He would have preferred to stay alone.)
- **Example 2:** Si elle l'avait su, elle **fût venue** plus tôt. (Had she known, she would have come earlier.)

#### 16. Impératif présent · imperative · Everyday
- **Slug:** `imperatif-present`
- **Recipe:** (tu) reçois, without the pronoun = Reçois !
- **When:** orders, advice, invitations and instructions.
- **How:** the *tu*, *nous* and *vous* forms of the présent, without the pronoun. The *tu* form loses its -s when it ends in -es, and *vas* becomes *va*: parle, ouvre, va. Irregular: sois (être), aie (avoir), sache (savoir), veuillez (vouloir).
- **Example 1:** **Prends** ton manteau, il fait froid. (Take your coat, it's cold.)
- **Example 2:** **Allons** voir l'exposition ce week-end. (Let's go and see the exhibition this weekend.)
- **Watch out:** the -s comes back before *y* and *en*: vas-y, manges-en.

#### 17. Impératif passé · past imperative · Formal
- **Slug:** `imperatif-passe`
- **Recipe:** aie + reçu = Aie reçu !
- **When:** an order to have something finished by a certain time. Rare.
- **How:** impératif présent of *avoir* or *être* + past participle.
- **Example 1:** **Aie fini** tes devoirs avant le dîner. (Have your homework finished before dinner.)
- **Example 2:** **Soyez rentrés** avant minuit. (Be home before midnight.)

#### 18. Infinitif présent · infinitive · Everyday
- **Slug:** `infinitif-present`
- **Recipe:** recevoir = to receive
- **When:** the dictionary form. Used after another verb (j'aime lire), after a preposition (avant de partir) and in instructions.
- **How:** nothing to build: it ends in -er, -ir, -oir or -re.
- **Example 1:** J'aime **lire** avant de **dormir**. (I like to read before going to sleep.)
- **Example 2:** Il faut **réserver** les billets à l'avance. (You have to book the tickets in advance.)

#### 19. Infinitif passé · past infinitive · Everyday
- **Slug:** `infinitif-passe`
- **Recipe:** avoir + reçu = avoir reçu
- **When:** an action finished before the main one, especially after *après*.
- **How:** *avoir* or *être* in the infinitive + past participle.
- **Example 1:** Après **avoir mangé**, nous sommes sortis. (After eating, we went out.)
- **Example 2:** Elle regrette d'**être partie** si vite. (She regrets leaving so quickly.)

#### 20. Participe présent · present participle · Formal
- **Slug:** `participe-present`
- **Recipe:** (nous) recev- + ant = recevant
- **When:** mostly in writing, to replace *qui* + verb or to give a reason.
- **How:** take the *nous* form of the présent, drop -ons, add -ant. Irregular: étant (être), ayant (avoir), sachant (savoir).
- **Example 1:** Nous cherchons une personne **parlant** français et anglais. (We are looking for a person who speaks French and English.)
- **Example 2:** **Habitant** loin du centre, je prends le train. (As I live far from the centre, I take the train.)
- **Watch out:** it is not the English "-ing" for something in progress: "I am speaking" is *je parle*.

#### 21. Participe passé · past participle · Everyday
- **Slug:** `participe-passe`
- **Recipe:** recevoir → reçu
- **When:** in every compound tense (j'ai reçu), and as an adjective.
- **How:** -er gives -é, group 2 gives -i, regular -re gives -u, and the irregular ones are learned one by one. As an adjective it agrees: ouvert, ouverte, ouverts, ouvertes.
- **Example 1:** La porte est **ouverte**. (The door is open.)
- **Example 2:** **Construite** pour l'Exposition universelle de 1889, la tour Eiffel devait être provisoire. (Built for the 1889 World's Fair, the Eiffel Tower was meant to be temporary.)

### 3.4 Also useful: four everyday constructions (added)

Not counted in the 21, but heard all the time. They get the same page layout, without a conjugation table for the gérondif.

#### Futur proche · near future
- **Slug:** `futur-proche`
- **Recipe:** je vais + recevoir = je vais recevoir
- **When:** what is going to happen. In speech it is more common than the futur simple for plans that are near or already decided.
- **How:** présent of *aller* + infinitive.
- **Example 1:** Je **vais partir** dans cinq minutes. (I am going to leave in five minutes.)
- **Example 2:** Ils **vont restaurer** la façade l'année prochaine. (They are going to restore the façade next year.)

#### Passé récent · recent past
- **Slug:** `passe-recent`
- **Recipe:** je viens de + recevoir = je viens de recevoir
- **When:** what has just happened.
- **How:** présent of *venir* + *de* + infinitive.
- **Example 1:** Je **viens d'arriver**. (I have just arrived.)
- **Example 2:** Le musée **vient d'ouvrir** une nouvelle salle. (The museum has just opened a new room.)

#### Présent continu · "in the middle of doing"
- **Slug:** `etre-en-train-de`
- **Recipe:** je suis en train de + lire = je suis en train de lire
- **When:** to stress that something is happening right now. The plain présent is usually enough.
- **How:** présent of *être* + *en train de* + infinitive. The imparfait works too: j'étais en train de lire.
- **Example 1:** Attends, je **suis en train de manger**. (Wait, I'm in the middle of eating.)
- **Example 2:** Elle **est en train de peindre** le salon. (She is painting the living room.)

#### Gérondif · "while doing, by doing"
- **Slug:** `gerondif`
- **Recipe:** en + recevant = en recevant
- **When:** two actions by the same person at the same time, or how something is done.
- **How:** *en* + participe présent.
- **Example 1:** J'écoute la radio **en cuisinant**. (I listen to the radio while cooking.)
- **Example 2:** On apprend beaucoup **en voyageant**. (You learn a lot by travelling.)

---

## 4. The three verb groups

Each group page shows: how to recognise the group, a model verb in the top 4 tenses, the list of common verbs, and a **Practise this group** button.

### 4.1 Group 1: infinitive in -er
About nine French verbs in ten. Model: **parler** (parlé, avoir). The only common -er verb that is **not** in group 1 is *aller*.

Common regular verbs: parler, passer, aimer, penser, trouver, regarder, laisser, donner, arriver, demander, rester, chercher, jouer, tomber, entrer, aider.

**Spelling changes.** These verbs are regular to the ear, but the spelling shifts:

| Type | Model | What changes | Example | Same pattern |
|---|---|---|---|---|
| -ger | manger | g becomes ge before a and o | nous mangeons, je mangeais | changer, bouger, protéger*, obliger |
| -cer | commencer | c becomes ç before a and o | nous commençons, je commençais | avancer, lancer, placer, annoncer |
| e + consonant + er | acheter | e becomes è before a silent e, and in the future | j'achète, j'achèterai | lever, mener, emmener, amener, enlever |
| é + consonant + er | préférer | é becomes è before a silent e, but not in the future | je préfère, je préférerai (je préfèrerai is also right) | espérer, répéter, inquiéter, posséder |
| -eler, -eter | appeler, jeter | the consonant doubles before a silent e, and in the future | j'appelle, je jetterai | rappeler, rejeter |
| -ayer | payer | y can become i before a silent e: both are right | je paie or je paye | essayer |
| -oyer, -uyer | nettoyer, essuyer | y becomes i before a silent e, and in the future | je nettoie, j'essuierai | employer, appuyer, ennuyer |

\* *protéger* changes twice: je protège, nous protégeons.

### 4.2 Group 2: infinitive in -ir with -iss-
Fully regular. Model: **finir** (fini, avoir). The test: *nous* ends in **-issons**.

Common verbs: finir, agir, choisir, réussir, réfléchir, saisir, remplir, grandir, réunir, obéir, subir, établir.

### 4.3 Group 3: everything else
The group of the irregular verbs, but it has small patterns that save work:

| Pattern | Model | How it works | Same pattern |
|---|---|---|---|
| Regular -re | attendre (attendu) | j'attends, tu attends, il attend, nous attendons, vous attendez, ils attendent | entendre, rendre, perdre, répondre, vendre, défendre, tendre, descendre |
| -tir, -mir, -vir | partir (parti) | loses the last consonant of the stem in the singular: je pars, nous partons | sortir, sentir, mentir, dormir, servir |
| -vrir, -frir | ouvrir (ouvert) | takes the group 1 endings in the présent: j'ouvre | couvrir, découvrir, offrir, souffrir |
| -enir | venir (venu) | je viens, nous venons, ils viennent, je viendrai | devenir, revenir, tenir, obtenir |
| -uire | conduire (conduit) | je conduis, nous conduisons | produire, construire, détruire, traduire |
| -indre | craindre (craint) | je crains, nous craignons | peindre, éteindre, atteindre, rejoindre |

---

## 5. The top 50 irregular verbs

Chosen from the site's own frequency ranking (`data/fr/wordlist.raw.json`), most common first. A verb that is built on one already in the list goes under "Same pattern" instead of taking a place of its own: *comprendre* follows *prendre*. So the 50 rows cover about 125 verbs. One vulgar verb was skipped.

**How to read the tables.** They hold only what cannot be worked out by rule. Section 8.3 gives the rules that build every other form.
- **Présent:** je, tu, il, nous, vous, ils.
- **Futur stem:** add -ai, -as, -a, -ons, -ez, -ont.
- **PS:** the *je* form of the passé simple (*il* form for falloir and pleuvoir).
- **Extra:** subjunctive (*il* form / *nous* form), imperative (tu, nous, vous) and present participle, only where the rules do not give the right form. "no imp." means the imperative is not used: show a dash and never ask for it.

### 5.1 The 50

| # | Verb | Meaning | Aux. | Présent | Futur stem | Participe passé | PS | Extra | Same pattern |
|---|---|---|---|---|---|---|---|---|---|
| 1 | être | to be | avoir | suis, es, est, sommes, êtes, sont | ser | été | fus | imparfait ét-; subj. sois, sois, soit, soyons, soyez, soient; imp. sois, soyons, soyez; p. prés. étant | |
| 2 | avoir | to have | avoir | ai, as, a, avons, avez, ont | aur | eu | eus | subj. aie, aies, ait, ayons, ayez, aient; imp. aie, ayons, ayez; p. prés. ayant | |
| 3 | faire | to do, to make | avoir | fais, fais, fait, faisons, faites, font | fer | fait | fis | subj. fasse / fassions | refaire, défaire, satisfaire |
| 4 | aller | to go | être | vais, vas, va, allons, allez, vont | ir | allé | allai | subj. aille / allions; imp. va, allons, allez | |
| 5 | dire | to say, to tell | avoir | dis, dis, dit, disons, dites, disent | dir | dit | dis | | redire; interdire (but vous interdisez) |
| 6 | pouvoir | can, to be able to | avoir | peux, peux, peut, pouvons, pouvez, peuvent | pourr | pu | pus | subj. puisse / puissions; no imp. | |
| 7 | vouloir | to want | avoir | veux, veux, veut, voulons, voulez, veulent | voudr | voulu | voulus | subj. veuille / voulions; imp. veuille, veuillons, veuillez | |
| 8 | voir | to see | avoir | vois, vois, voit, voyons, voyez, voient | verr | vu | vis | | revoir, entrevoir; prévoir (but je prévoirai) |
| 9 | savoir | to know (a fact, how to) | avoir | sais, sais, sait, savons, savez, savent | saur | su | sus | subj. sache / sachions; imp. sache, sachons, sachez; p. prés. sachant | |
| 10 | devoir | must, to have to, to owe | avoir | dois, dois, doit, devons, devez, doivent | devr | dû | dus | no imp. | |
| 11 | venir | to come | être | viens, viens, vient, venons, venez, viennent | viendr | venu | vins | | revenir, devenir, parvenir, se souvenir, intervenir; prévenir (with avoir) |
| 12 | prendre | to take | avoir | prends, prends, prend, prenons, prenez, prennent | prendr | pris | pris | | comprendre, apprendre, reprendre, surprendre, entreprendre |
| 13 | suivre | to follow | avoir | suis, suis, suit, suivons, suivez, suivent | suivr | suivi | suivis | | poursuivre |
| 14 | falloir | to be necessary (il only) | avoir | –, –, faut, –, –, – | faudr | fallu | fallut | imparfait il fallait; subj. il faille; no imp.; no p. prés. | |
| 15 | croire | to believe | avoir | crois, crois, croit, croyons, croyez, croient | croir | cru | crus | | |
| 16 | mettre | to put | avoir | mets, mets, met, mettons, mettez, mettent | mettr | mis | mis | | permettre, promettre, remettre, admettre, commettre, transmettre |
| 17 | partir | to leave | être | pars, pars, part, partons, partez, partent | partir | parti | partis | | repartir |
| 18 | connaître | to know (a person, a place) | avoir | connais, connais, connaît, connaissons, connaissez, connaissent | connaîtr | connu | connus | | reconnaître |
| 19 | sortir | to go out | être | sors, sors, sort, sortons, sortez, sortent | sortir | sorti | sortis | | ressortir |
| 20 | mourir | to die | être | meurs, meurs, meurt, mourons, mourez, meurent | mourr | mort | mourus | | |
| 21 | sentir | to feel, to smell | avoir | sens, sens, sent, sentons, sentez, sentent | sentir | senti | sentis | | ressentir, consentir |
| 22 | tenir | to hold | avoir | tiens, tiens, tient, tenons, tenez, tiennent | tiendr | tenu | tins | | obtenir, retenir, maintenir, appartenir, soutenir, contenir |
| 23 | vivre | to live | avoir | vis, vis, vit, vivons, vivez, vivent | vivr | vécu | vécus | | survivre, revivre |
| 24 | ouvrir | to open | avoir | ouvre, ouvres, ouvre, ouvrons, ouvrez, ouvrent | ouvrir | ouvert | ouvris | | rouvrir, entrouvrir |
| 25 | plaire | to please | avoir | plais, plais, plaît, plaisons, plaisez, plaisent | plair | plu | plus | | déplaire |
| 26 | s'asseoir | to sit down | être | assieds, assieds, assied, asseyons, asseyez, asseyent | assiér | assis | assis | also right: assois, assois, assoit, assoyons, assoyez, assoient, futur assoir- | |
| 27 | dormir | to sleep | avoir | dors, dors, dort, dormons, dormez, dorment | dormir | dormi | dormis | | endormir; s'endormir (with être) |
| 28 | écrire | to write | avoir | écris, écris, écrit, écrivons, écrivez, écrivent | écrir | écrit | écrivis | | décrire, inscrire, prescrire |
| 29 | boire | to drink | avoir | bois, bois, boit, buvons, buvez, boivent | boir | bu | bus | | |
| 30 | lire | to read | avoir | lis, lis, lit, lisons, lisez, lisent | lir | lu | lus | | relire, élire |
| 31 | servir | to serve | avoir | sers, sers, sert, servons, servez, servent | servir | servi | servis | | |
| 32 | paraître | to seem, to appear | avoir | parais, parais, paraît, paraissons, paraissez, paraissent | paraîtr | paru | parus | | disparaître, apparaître |
| 33 | envoyer | to send | avoir | envoie, envoies, envoie, envoyons, envoyez, envoient | enverr | envoyé | envoyai | | renvoyer |
| 34 | rire | to laugh | avoir | ris, ris, rit, rions, riez, rient | rir | ri | ris | | sourire |
| 35 | recevoir | to receive | avoir | reçois, reçois, reçoit, recevons, recevez, reçoivent | recevr | reçu | reçus | | apercevoir, décevoir, concevoir, percevoir |
| 36 | valoir | to be worth | avoir | vaux, vaux, vaut, valons, valez, valent | vaudr | valu | valus | subj. vaille / valions; no imp. | |
| 37 | courir | to run | avoir | cours, cours, court, courons, courez, courent | courr | couru | courus | | parcourir |
| 38 | offrir | to offer, to give | avoir | offre, offres, offre, offrons, offrez, offrent | offrir | offert | offris | | |
| 39 | suffire | to be enough | avoir | suffis, suffis, suffit, suffisons, suffisez, suffisent | suffir | suffi | suffis | | |
| 40 | battre | to beat | avoir | bats, bats, bat, battons, battez, battent | battr | battu | battis | | combattre, abattre, débattre |
| 41 | conduire | to drive, to lead | avoir | conduis, conduis, conduit, conduisons, conduisez, conduisent | conduir | conduit | conduisis | | détruire, produire, construire, réduire, traduire, cuire |
| 42 | se taire | to be quiet | être | tais, tais, tait, taisons, taisez, taisent | tair | tu | tus | | |
| 43 | mentir | to lie | avoir | mens, mens, ment, mentons, mentez, mentent | mentir | menti | mentis | | |
| 44 | naître | to be born | être | nais, nais, naît, naissons, naissez, naissent | naîtr | né | naquis | | |
| 45 | souffrir | to suffer | avoir | souffre, souffres, souffre, souffrons, souffrez, souffrent | souffrir | souffert | souffris | | |
| 46 | rejoindre | to join, to meet up with | avoir | rejoins, rejoins, rejoint, rejoignons, rejoignez, rejoignent | rejoindr | rejoint | rejoignis | | joindre |
| 47 | craindre | to fear | avoir | crains, crains, craint, craignons, craignez, craignent | craindr | craint | craignis | | plaindre, contraindre |
| 48 | couvrir | to cover | avoir | couvre, couvres, couvre, couvrons, couvrez, couvrent | couvrir | couvert | couvris | | découvrir, recouvrir |
| 49 | atteindre | to reach | avoir | atteins, atteins, atteint, atteignons, atteignez, atteignent | atteindr | atteint | atteignis | | éteindre, peindre |
| 50 | fuir | to flee | avoir | fuis, fuis, fuit, fuyons, fuyez, fuient | fuir | fui | fuis | | s'enfuir (with être) |

### 5.2 Ten more for B2 and C1 (added, optional)

| # | Verb | Meaning | Aux. | Présent | Futur stem | Participe passé | PS | Extra | Same pattern |
|---|---|---|---|---|---|---|---|---|---|
| 51 | pleuvoir | to rain (il only) | avoir | –, –, pleut, –, –, – | pleuvr | plu | plut | imparfait il pleuvait; subj. il pleuve; no imp.; p. prés. pleuvant | |
| 52 | convaincre | to convince | avoir | convaincs, convaincs, convainc, convainquons, convainquez, convainquent | convaincr | convaincu | convainquis | | vaincre |
| 53 | rompre | to break (off) | avoir | romps, romps, rompt, rompons, rompez, rompent | rompr | rompu | rompis | | interrompre |
| 54 | haïr | to hate | avoir | hais, hais, hait, haïssons, haïssez, haïssent | haïr | haï | haïs | | |
| 55 | accueillir | to welcome | avoir | accueille, accueilles, accueille, accueillons, accueillez, accueillent | accueiller | accueilli | accueillis | | cueillir, recueillir |
| 56 | conclure | to conclude | avoir | conclus, conclus, conclut, concluons, concluez, concluent | conclur | conclu | conclus | | exclure |
| 57 | résoudre | to solve | avoir | résous, résous, résout, résolvons, résolvez, résolvent | résoudr | résolu | résolus | | |
| 58 | émouvoir | to move (emotionally) | avoir | émeus, émeus, émeut, émouvons, émouvez, émeuvent | émouvr | ému | émus | | |
| 59 | acquérir | to acquire | avoir | acquiers, acquiers, acquiert, acquérons, acquérez, acquièrent | acquerr | acquis | acquis | | conquérir |
| 60 | bouillir | to boil | avoir | bous, bous, bout, bouillons, bouillez, bouillent | bouillir | bouilli | bouillis | | |

---

## 6. When to use what: six guides (added)

One short page each. Use the content below, with a **Try it** link to practice.

### 6.1 Être or avoir? (`etre-ou-avoir`)
- Most verbs take **avoir**.
- These take **être**: aller, arriver, descendre, devenir, entrer, monter, mourir, naître, partir, passer, rentrer, rester, retourner, revenir, sortir, tomber, venir.
- **All reflexive verbs** take être: je me suis levé.
- Six of them take **avoir** when they have a direct object: descendre, monter, passer, rentrer, retourner, sortir. *Je suis sorti.* (I went out.) *J'ai sorti la poubelle.* (I took out the bin.)

### 6.2 When does the participle agree? (`accord-du-participe`)
- With **être**, it agrees with the subject: elle est partie, ils sont partis.
- With **avoir**, it does not: elle a mangé.
- But it agrees with a direct object that comes **before** the verb: la lettre que j'ai reçue.
- Reflexive verbs: elle s'est lavée, but elle s'est lavé les mains, because the direct object (*les mains*) comes after.

### 6.3 Passé composé or imparfait? (`passe-compose-ou-imparfait`)
- **Passé composé:** what happened. **Imparfait:** what was going on, or what used to happen.
- *Je lisais quand tu as appelé.* (I was reading when you called.)
- *Il pleuvait, alors nous avons pris un taxi.* (It was raining, so we took a taxi.)
- Clues for the passé composé: hier, soudain, une fois, puis. Clues for the imparfait: d'habitude, tous les jours, pendant que, à l'époque.
- Some verbs change meaning: je savais (I knew), j'ai su (I found out); je connaissais (I knew), j'ai connu (I met, I got to know).

### 6.4 Subjunctive or not? (`subjonctif-ou-indicatif`)
- **Subjunctive after:** il faut que, vouloir que, avant que, pour que, bien que, à moins que, jusqu'à ce que, être content que, avoir peur que, douter que, il est possible que.
- **Indicative after:** penser que, croire que, espérer que, savoir que, parce que, pendant que, après que, il est probable que.
- *Penser* and *croire* often take the subjunctive in the negative: *Je ne pense pas qu'il vienne.*
- Same subject in both parts: use the infinitive. *Je veux partir*, not "je veux que je parte".

### 6.5 Sentences with si (`phrases-avec-si`)

| After si | In the other part | Example |
|---|---|---|
| présent | futur, présent or impératif | Si j'ai le temps, je viendrai. (If I have time, I will come.) |
| imparfait | conditionnel présent | Si j'avais le temps, je viendrais. (If I had time, I would come.) |
| plus-que-parfait | conditionnel passé | Si j'avais eu le temps, je serais venu. (If I had had time, I would have come.) |

- No future or conditional right after *si* meaning "if".
- When *si* means "whether", the future is fine: *Je ne sais pas s'il viendra.*

### 6.6 Where do ne, pas and pronouns go? (`negation-et-pronoms`)
- **Simple tense:** Je **ne** le vois **pas**.
- **Compound tense:** both go around avoir or être: Je **ne** l'ai **pas** reçu.
- **Two verbs:** the pronoun goes before the infinitive: Je vais **le** voir. Je ne vais pas **le** voir.
- **Imperative:** Prends-**le** ! but Ne **le** prends pas !
- **Before an infinitive**, *ne pas* stays together: Je préfère **ne pas** venir.
- *Personne* goes after the participle: Je n'ai vu **personne**.

---

## 7. Grammar topics

Everything in grammar that is not a verb form. This section is an **outline**: agents write the lessons, following the template and rules below. **Prepositions** come first. The other nine topics are **(added)**, in the order recommended for a strong B1.

| # | Topic | Lessons |
|---|---|---|
| 1 | **Prepositions** (`prepositions`) | verbs with à, with de, or with nothing (commencer à, décider de, vouloir partir); places (à Paris, en France, au Canada, chez le médecin); time (depuis, pendant, il y a, dans, en); the common ones that get mixed up (à / de, par / pour, dans / en, sur / au-dessus de) |
| 2 | **Pronouns** (`pronouns`) | le, la, les or lui, leur; y and en; the order of two pronouns; qui, que, dont, où; lequel and its forms; celui, celle, ceux; le mien, le tien |
| 3 | **Connectors** (`connectors`) | cause (parce que, puisque, car); contrast (mais, pourtant, cependant, alors que); result (donc, alors, du coup); purpose (pour que, afin de); which ones take the subjunctive |
| 4 | **Articles** (`articles`) | le, un or du; de after a negative or a quantity; c'est or il est |
| 5 | **Adjectives and adverbs** (`adjectives-adverbs`) | agreement; before or after the noun, and when that changes the meaning (un ancien ami); plus, moins, aussi; meilleur or mieux; adverbs in -ment |
| 6 | **Negatives** (`negatives`) | ne … plus, jamais, rien, personne, aucun; ne … que; ni … ni; dropping *ne* in speech |
| 7 | **Questions** (`questions`) | est-ce que, inversion and rising tone; quel or lequel; qu'est-ce qui or qu'est-ce que; indirect questions |
| 8 | **Reflexive verbs** (`reflexive-verbs`) | how they work; each other (ils se parlent); verbs that change meaning (tromper, se tromper) |
| 9 | **Passive, on and faire** (`passive-faire`) | être + participle; *on* and *se* instead of the passive; faire + infinitive (faire réparer) |
| 10 | **Reported speech** (`reported-speech`) | il dit que, il a dit que; how the tenses shift; reported questions and orders |

### 7.1 Lesson template
Every lesson has the same parts, so one page component shows them all:
1. **Title and one-line answer:** the rule in one sentence.
2. **The rule:** 2 to 5 short points, with a table when there are forms to compare.
3. **Three examples** with English and a speaker button. The key words are highlighted.
4. **Common mistake:** one wrong sentence, the right one, and why.
5. **Quick practice:** 8 questions, multiple choice or fill in the blank, with a one-line explanation shown after each answer. This is practice only: it is not scheduled for review in this version.

### 7.2 Rules for the agents
- One JSON file per topic, `data/fr/grammar/<topic>.json`, merged into `public/data/fr/grammar.json` and checked by a script, as with the word batches.
- Modern, standard French that a B1 to B2 learner can follow. Natural sentences, not textbook-stiff.
- Each example shows only the point being taught. Any historical fact in an example must be accurate; if unsure, use an everyday sentence.
- Each question has exactly one right answer. If two are possible, change the sentence.
- Say when a rule has exceptions or when speech differs from writing. Do not state a tendency as a rule.
- No gender quizzes (see the handoff).
- After writing, re-read the topic as a strict French teacher. List any point the agent is unsure of, so it can be checked.

---

## 8. How it fits the existing code

### 8.1 Where things go
- The verb content is French-only code, so it goes in `src/languages/fr/grammar/`: `tenses.ts` (section 3), `verbs.ts` (sections 4 and 5), `guides.ts` (section 6), `conjugate.ts` (the rules). The topics are JSON (section 7.2).
- `LanguagePack` gets an optional `loadGrammar?: () => Promise<GrammarPack>`. A language without it shows no Grammar link, so German is not affected.
- Screens go in `src/pages/grammar/` and `src/components/grammar/`, language-neutral.
- Load the grammar pages and content lazily, so the vocabulary site does not get slower to open.
- Reuse `PageHeader`, `SpeakButton`, `AccentBar`, `QuizRunner`, `ui.ts` and the colours in `index.css`. Add the hamburger and close icons to `icons.tsx`. No icon library.

### 8.2 The conjugation function
`conjugate(verb, tense)` returns the forms for each person, or `null` where a form does not exist (falloir, pleuvoir, imperatives marked "no imp."). Each form is a **list of accepted spellings**, the one to show first: `["paie", "paye"]`.

### 8.3 The rules
1. **Imparfait:** *nous* présent without -ons + -ais, -ais, -ait, -ions, -iez, -aient. Exception: ét- for être.
2. **Futur:** futur stem + -ai, -as, -a, -ons, -ez, -ont. **Conditionnel présent:** futur stem + the imparfait endings.
3. **Subjonctif présent:** *ils* présent without -ent + -e, -es, -e, -ent. *Nous* and *vous* are the imparfait forms. If "Extra" gives two forms (il / nous), build je, tu, il, ils from the first and nous, vous from the second.
4. **Passé simple**, from the *je* form:
   - -ai: -ai, -as, -a, -âmes, -âtes, -èrent
   - -is: -is, -is, -it, -îmes, -îtes, -irent
   - -us: -us, -us, -ut, -ûmes, -ûtes, -urent
   - -ins: -ins, -ins, -int, -înmes, -întes, -inrent
   - *haïr* keeps ï everywhere and takes no circumflex: haïmes, haïtes, haït.
5. **Subjonctif imparfait:** *tu* form of the passé simple + -se, -ses, -sions, -siez, -sent. The *il* form is the passé simple *il* form with a circumflex on the last vowel, ending in -t: parlât, prît, reçût, vînt.
6. **Participe présent:** *nous* présent without -ons + -ant, unless "Extra" gives one.
7. **Impératif:** *tu*, *nous*, *vous* présent. Drop the -s of *tu* after -e.
8. **Compound tenses:** the auxiliary in its simple tense + past participle. Passé composé: présent. Plus-que-parfait: imparfait. Passé antérieur: passé simple. Futur antérieur: futur. The same goes for the subjunctive, conditional, imperative and infinitive. Conditionnel passé 2e forme = subjonctif plus-que-parfait.
9. **Group 1:** stem + endings, with the spelling changes in section 4.1. Group 1 verbs whose stem ends in -g or -c keep the soft sound before a and o in **every** tense: il mangea, qu'il commençât.
10. **Group 2:** stem + -is, -is, -it, -issons, -issez, -issent; futur stem = the infinitive; participle -i; passé simple -is.
11. **Regular -re:** stem + -s, -s, nothing, -ons, -ez, -ent; futur stem = infinitive without -e; participle -u; passé simple -is.
12. **Pronouns:** *je* becomes *j'* before a vowel or silent h: j'ai, j'habite, but je hais (*haïr* has an aspirated h). *Que* becomes *qu'* before il, elle, on, ils, elles.
13. **Reflexive verbs** (s'asseoir, se taire, se souvenir): me, te, se, nous, vous, se before the verb, with *m'*, *t'*, *s'* before a vowel. Always être. Imperative: assieds-toi, asseyons-nous, asseyez-vous.
14. **Agreement with être:** show il/ils forms in the masculine and elle/elles forms in the feminine.

### 8.4 Things in the current code that need care
1. **Item ids.** A practised item is one verb in one tense: `fr:conj:recevoir:passe-compose`. The scheduler and storage already accept any id, so saved progress and `SCHEMA_VERSION` do not change. Add an `isConjugationId(id)` helper next to `languageOfItem`.
2. **The review cap.** `useDueItems` applies the cap **before** `ReviewPage` drops ids that are not words. Without a change, conjugations would silently use up places in the daily word review. Make `selectDueItems` and `countDueItems` filter by kind (word or conjugation) before the cap.
3. **Tricky words** have the same problem: `selectTrickyItems` applies its limit first. Keep that list words only.
4. **Stats.** `selectStats` counts every saved item as a word. Count only words in "Words learned" and "Mastered".
5. **Practice and new items.** `gradeQuizAnswer(id, true, practice = true)` changes nothing for an item that is not due, and a new item is never due. So a right answer on a **new** conjugation would never be scheduled. Pass `practice = false` when the item is new.
6. **Results screen.** `QuizResults` looks missed items up in the word list, so conjugations would be missing. Let it also list missed conjugations: verb, tense, right form, link to the verb page.
7. **`Question.wordId`** is really an item id. Keep the name, to avoid touching the whole quiz engine, and say so in its comment.

---

## 9. Conjugation practice (added)

### 9.1 Practice page
- Choose **tenses** (chips, the top 4 selected) and **verbs** (Top 50, Group 1, Group 2, Group 3 regular -re, or one verb). Then **Start**: 15 questions.
- "Practise this tense", "this verb" and "this group" open it with the choice already made.
- Which items: due ones first, then up to 10 new ones, most common verbs first, then others from the selection.
- Literary and Formal tenses can be selected, but only ever get question type 3 below, and are not scheduled for review.

### 9.2 Question types

| Type | The learner sees | The learner does | Used for |
|---|---|---|---|
| `conj-choice` | "nous _____" · recevoir · passé composé | picks from 4 forms | new items |
| `conj-type` | the same | types the form | items already started |
| `conj-tense` | "nous avions reçu" | picks the tense from 4 names | about 1 question in 5 |

- Use the existing `BLANK` text in the prompt, so the feedback shows the completed form. Put the verb, its meaning and the tense in the hint. Subjunctive prompts start with *que*.
- Pick the person at random. Skip persons that do not exist for the verb.
- **Wrong options for `conj-choice`:** the same verb in another tense for the same person, or the same tense for another person. All four must be spelled differently.
- **`conj-tense`:** some forms belong to two tenses (*je finis* is présent and passé simple; *je parle* is indicative and subjunctive). Never offer a second right answer: leave the other matching tense out of the options.

### 9.3 Checking answers: stricter than for words
Do **not** use `checkAnswer` as it is. It accepts missing accents and offers "I was right" for one-letter slips. In conjugation those slips are usually the mistake itself: *parle* / *parlé*, *recevrai* / *recevrais*, *finis* / *finit*. Write `checkConjugation`:
- **Correct:** matches any accepted spelling, ignoring case, spaces and œ/oe. The pronoun is optional: "avons reçu" and "nous avons reçu" both count.
- **Correct, with the accent warning:** only accents differ, **and** the last word typed is not itself another form of the same verb. *J'ai prefere* gets the warning. *J'ai parle* is wrong, because *parle* is a real form. *Il eut fini* for *il eût fini* is wrong too.
- **Wrong:** everything else. Never "almost".
- **Agreement:** for je, tu, nous and vous with être, accept every agreement that person can have (je suis parti or partie; vous êtes parti, partie, partis or parties). For il, elle, ils and elles, the agreement must be right.

### 9.4 Daily review
- Daily Review asks due words first, as now, then due conjugations.
- New setting: **Conjugation reviews per day**, default 15, next to the review cap. Add it to `DEFAULT_SETTINGS` and `sanitizeSettings`, so older saves and backups get the default.
- The number on the Home "Review" button counts both, and the review page says how many of each: "32 words and 12 conjugations".
- Conjugations count for the streak and "Reviews today". They do not count towards the daily goal of new words.

---

## 10. Build order for Claude Code

After each step, run the checks in section 11, show the learner the result and commit locally. **Do not push until the learner says so: a push to `main` updates the live site.**

1. **Conjugation engine:** `verbs.ts`, `conjugate.ts` and their tests. No screens yet.
2. **Content:** `tenses.ts` and `guides.ts`, copied from this file.
3. **Tense repository:** Grammar home, hamburger menu, tense pages, navigation link and Home card. *This is the first version worth using: stop here for feedback.*
4. **Verbs:** group pages, Top 50 page, verb pages.
5. **Guides (added).**
6. **Grammar topics:** the page component and checking script first, then Prepositions. Show the learner that topic before the agents write the other nine.
7. **Practice (added):** section 8.4 first, then question types, `checkConjugation`, the practice page, daily review and the setting.
8. **Finish:** phone layout, keyboard use, README, and a new handoff note.

---

## 11. Checks

- **Conjugations against a reference.** Add `french-verbs-lefff` (npm) as a **dev dependency**. It has every simple form of thousands of French verbs, in `dist/conjugations.json`. Its keys: P présent, I imparfait, F futur, J passé simple, C conditionnel, S subjonctif présent, T subjonctif imparfait, Y impératif, G participe présent, K participe passé. A Vitest test compares every simple tense of every verb in sections 4 and 5 with it, including the "Same pattern" verbs. If a form differs, look it up and record the reason in the test; do not just change the test. Known differences:
  - It lists some imperatives this app hides ("no imp."), and plural forms of pleuvoir.
  - It gives another accepted spelling for some verbs: paye (payer), essaye (essayer), assois (s'asseoir), puis (pouvoir).
  - It has *taît* for se taire: keep *tait*. It has *résous* as the participle of résoudre: keep *résolu*.
  - It conjugates ressortir like finir, which is a different verb: ressortir "to go out again" follows sortir.
  - It must not be imported by the app itself: only by tests.
- **Compound tenses:** test a hand-written set: j'ai reçu, elle est née, nous nous sommes assis, qu'ils aient oublié, il eût préféré, aie fini.
- **Topic checks:** the script confirms that every lesson has all its parts, 3 examples and 8 questions, and that each answer is among its options.
- **Content tests:** 21 tenses with the right number per mood and tag, the top 4 first, exactly 2 examples each, and each highlighted form really present in its sentence.
- **`checkConjugation` tests:** every example in section 9.3.
- **Store tests:** the seven points in section 8.4, especially that conjugations never reduce the number of words in a review.
- **Browser checks:** add the new routes to `scripts/dev/check-pages.mjs`, plus: open the menu, choose a tense, press Escape, finish one practice quiz, and the phone layout.
- Everything in section 6 of the handoff still passes.

---

## 12. Not in this version

Possible later steps: scheduling the topic questions for review, "choose the tense" quizzes with full sentences, and grammar for other languages.
