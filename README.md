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

## Where things are

- `src/pages/`: one file per screen
- `src/components/`: the page layout and shared pieces
- `src/lib/`: app logic: sections and levels, spaced repetition, saved progress, answer checking and the quiz engine
- `src/state/`: the progress store and the React hooks that read it
- `src/index.css`: the dark theme's colours and fonts
- `scripts/`: the word-list builder (`npm run build:wordlist`)
- `data/`: the generated word list, where it came from, and a report for checking it
- `public/`: files served as they are (the word data and background photos go here later)

Page addresses use `#` (for example `/#/levels/b1`), so the built site works on any static host without extra setup.
