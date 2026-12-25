# Language Trainer

A personal, dark-mode web app for learning vocabulary with flashcards, quizzes and spaced repetition. It starts with the 5,000 most useful French words; German, and maybe Italian, will follow. The full plan for French is in [French learning and vocab SPEC.md](French%20learning%20and%20vocab%20SPEC.md), and the build follows the order in its section 9.

## Run it

You need Node.js 22.22 or later.

```sh
npm install   # first time only
npm run dev   # then open http://localhost:5173
```

## Other commands

- `npm run build`: type-check and build the static site into `dist/`
- `npm run preview`: serve the built site locally
- `npm run lint`: check the code with oxlint
- `npm test`: run the unit tests
- `npm run check:pages`: with `npm run dev` running, drives the app in headless Chrome: every screen, a whole study round (list, flashcards, quiz, results), quick sort, the Learnt toggle, a review, the grammar menu, conjugation tables, a lesson's quick practice, a conjugation practice quiz, a "tense in context" session, grammar questions in the daily review, the phone layout and the keyboard (the focus after answers, grades and new pages, the hidden side of a flashcard, Space on a grade button, the shortcuts turned off, no sideways scrolling at 320px), with no console errors allowed. Screenshots go to your temp folder. Add `-- --all` to also follow every link in the app (every tense, verb, topic, lesson and drill page) on a phone and a desktop, which takes several minutes; `-- http://localhost:4173/ --smoke` checks a built site (`npm run preview`).
- `npm run validate:words`: checks the finished word files (spec section 3.3), and that the list and the details files fit together
- `npm run fetch:backgrounds`: downloads the background photos from Wikimedia Commons and writes their credits
- `npm run check:grammar` / `npm run build:grammar`: check the grammar topic files, then merge them into the file the app loads
- `npm run check:drills` / `npm run build:drills`: the same for the "tense in context" sets

## The word data

1. `npm run build:wordlist:fr` ranks the words from Lexique and adds CEFR levels from FLELex: `data/fr/wordlist.raw.json`, with a report to check it in `data/fr/wordlist-check.md`.
2. Meanings, an example sentence and common phrases are written in batches of 100 words, following the guide in `scripts/fr/ENRICH.md`, into `data/fr/enriched/batch-NNN.json`. `node scripts/fr/enrich.ts status` shows which batches are done, `input N` lists a batch's words and `check N` checks a batch.
3. `node scripts/fr/enrich.ts merge` joins them into the files the app loads, in `public/data/fr/words/` (`merge --partial` while some batches are missing): `list.json` has every word with what the lists, search and multiple choice need, and `details-1.json` to `details-10.json` have the examples, phrases and notes, 500 words each by rank. The app loads the list at once and a details file when one of its words is opened, studied or reviewed, so the word pages open several times faster on a phone. The layout is described in `src/lib/wordFiles.ts`.

If you change the cleaning rules in `scripts/fr/rules.ts` (for example to drop a word or bring one back), rebuild the list with step 1, then `node scripts/fr/enrich.ts prune` deletes the entries of words that left the list and `node scripts/fr/enrich.ts todo` lists the words that still need an entry.

## The grammar section

The plan is in [GRAMMAR SPEC.md](GRAMMAR%20SPEC.md). It adds, under `/#/grammar`, the 21 tenses and four everyday constructions, the three verb groups, the top 50 irregular verbs (and ten more for B2/C1), six "when to use what" guides, twenty grammar topics with short lessons (the spec's ten, then ten more toward C1), "tense in context" sentence drills, and conjugation practice. Conjugations, lesson questions and drill sentences all come back in the daily review.

- **Conjugation engine:** `src/languages/fr/grammar/verbs.ts` holds only what cannot be worked out by rule (présent, futur stem, participle, passé simple and the odd extra form); `conjugate.ts` builds everything else. `conjugate.test.ts` compares every simple form of every verb with the `french-verbs-lefff` data (a dev dependency, never loaded by the app) and explains each difference.
- **Page content:** `tenses.ts`, `groups.ts` and `guides.ts` are copied from sections 3, 4 and 6 of the spec.
- **Topics:** one JSON file per topic in `data/fr/grammar/`, in the format of `src/lib/grammar/types.ts`. `npm run check:grammar` checks them (every lesson has 3 examples, a common mistake and 8 questions, and each answer is among its options); `npm run build:grammar` merges them into `public/data/fr/grammar.json`, which the app loads. No question may depend on a noun's gender: where something agrees, the gender is visible in the sentence.
- **Tense in context:** one JSON file per set in `data/fr/drills/` (the format is described at the top of `scripts/fr/grammar-drills.ts`). Each sentence has one gap; the engine conjugates the answer from the verb, person and tense, so the checker can make sure every choice is a different form and fits the gap. New sentences are multiple choice, started ones are typed; an optional `also` list names a second tense that is just as right when typed.
- **Practice and review:** a practised item is one verb in one tense (`fr:conj:recevoir:passe-compose`), a lesson question (`fr:lesson:<topic>:<lesson>:<key>`, the key made from the question's wording, so fixing an answer keeps its progress) or a drill sentence (`fr:drill:<set>:<id>`). Daily Review asks due words first, then due conjugations, then due grammar questions, each with its own cap in Settings.
- Grammar pages and data load only when a grammar page is opened, so the vocabulary pages stay as fast as before.

## Where things are

- `src/pages/`: one file per screen
- `src/components/`: the page layout and shared pieces
- `src/languages/`: one file per language (`fr.ts`): its articles, special letters, voice and word sources. Everything else is language-neutral.
- `src/languages/fr/grammar/`: the French grammar: verbs, conjugation rules, tense, group and guide content, the topic and drill outlines, the answer and drill checkers, and `index.ts`, which hands it to the screens as a `GrammarPack`
- `src/pages/grammar/`, `src/components/grammar/`, `src/lib/grammar/`: the grammar screens and their language-neutral logic (`types.ts` is the contract between them and a language's grammar)
- `src/lib/`: app logic: sections and levels, spaced repetition, saved progress, answer checking and the quiz engine. Saved progress that cannot be read (damaged, or from a newer version of the app) is copied to the `language-trainer:unreadable` key in the browser's storage before anything overwrites it.
- `src/state/`: the progress store and the React hooks that read it
- `src/index.css`: the dark theme's colours and fonts
- `scripts/fr/`: the French word-list builder and the batch tools for meanings and examples
- `scripts/lib/`: the checks shared by the word scripts
- `data/fr/`: the French word list, its sources, the report for checking it, the written batches, and the grammar topics and drill sets (`grammar/`, `drills/`)
- `public/data/`: the word files (`<code>/words/`) and grammar files the app loads; `public/images/backgrounds/`: the background photos and their credits

Page addresses use `#` (for example `/#/levels/b1`), so the built site works on any static host without extra setup.

## Adding a language

The app shows one language at a time (the `language` setting). Every word id starts with its language code (`fr:prendre-v`), so progress in different languages is kept apart automatically. To add one, German for example:

1. Write `src/languages/de.ts`, a language pack like `fr.ts`: name, voice, greeting, articles (der/die/das), special letters (ä, ö, ü, ß) and sources.
2. Add `'de'` to `LANGUAGE_CODES` in `src/languages/codes.ts` and register the pack in `src/languages/index.ts`.
3. Write a word-list builder in `scripts/de/` that writes `data/de/`, with ids starting with `de:`, and whose merge writes the app's files to `public/data/de/words/` with `writeWordFiles` from `scripts/lib/word-files.ts` (`npm run validate:words` then checks them too).
4. German also needs a neuter gender: add `'n'` to `Gender` in `src/lib/types.ts` and update the places that use `Gender`.
5. Grammar is optional: a language pack without `loadGrammar` shows no Grammar link or card. To add it, give the pack a `loadGrammar` that lazily imports a `GrammarPack` (see `src/languages/fr/grammar/index.ts`).
