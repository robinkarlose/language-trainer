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
- `npm run check:pages`: with `npm run dev` running, drives the app in headless Chrome: every screen, a whole study round (list, flashcards, quiz, results), quick sort, a review and the phone layout, with no console errors allowed. Screenshots go to your temp folder.
- `npm run validate:words`: checks the finished word files (spec section 3.3)
- `npm run fetch:backgrounds`: downloads the background photos from Wikimedia Commons and writes their credits

## The word data

1. `npm run build:wordlist:fr` ranks the words from Lexique and adds CEFR levels from FLELex: `data/fr/wordlist.raw.json`, with a report to check it in `data/fr/wordlist-check.md`.
2. Meanings, an example sentence and common phrases are written in batches of 100 words, following the guide in `scripts/fr/ENRICH.md`, into `data/fr/enriched/batch-NNN.json`. `node scripts/fr/enrich.ts status` shows which batches are done, `input N` lists a batch's words and `check N` checks a batch.
3. `node scripts/fr/enrich.ts merge` joins them into `public/data/fr/words.json`, the file the app loads (`merge --partial` while some batches are missing).

If you change the cleaning rules in `scripts/fr/rules.ts` (for example to drop a word or bring one back), rebuild the list with step 1, then `node scripts/fr/enrich.ts prune` deletes the entries of words that left the list and `node scripts/fr/enrich.ts todo` lists the words that still need an entry.

## Where things are

- `src/pages/`: one file per screen
- `src/components/`: the page layout and shared pieces
- `src/languages/`: one file per language (`fr.ts`): its articles, special letters, voice and word sources. Everything else is language-neutral.
- `src/lib/`: app logic: sections and levels, spaced repetition, saved progress, answer checking and the quiz engine
- `src/state/`: the progress store and the React hooks that read it
- `src/index.css`: the dark theme's colours and fonts
- `scripts/fr/`: the French word-list builder and the batch tools for meanings and examples
- `scripts/lib/`: the checks shared by the word scripts
- `data/fr/`: the French word list, its sources, the report for checking it, and the written batches
- `public/data/`: the word lists the app loads; `public/images/backgrounds/`: the background photos and their credits

Page addresses use `#` (for example `/#/levels/b1`), so the built site works on any static host without extra setup.

## Adding a language

The app shows one language at a time (the `language` setting). Every word id starts with its language code (`fr:prendre-v`), so progress in different languages is kept apart automatically. To add one, German for example:

1. Write `src/languages/de.ts`, a language pack like `fr.ts`: name, voice, greeting, articles (der/die/das), special letters (ä, ö, ü, ß) and sources.
2. Add `'de'` to `LANGUAGE_CODES` in `src/languages/codes.ts` and register the pack in `src/languages/index.ts`.
3. Write a word-list builder in `scripts/de/` that writes `data/de/`, with ids starting with `de:`.
4. German also needs a neuter gender: add `'n'` to `Gender` in `src/lib/types.ts` and update the places that use `Gender`.
