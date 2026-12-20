# French Vocabulary Trainer

A personal, dark-mode web app for learning the 5,000 most useful French words, with flashcards, quizzes and spaced repetition. The full plan is in [French learning and vocab SPEC.md](French%20learning%20and%20vocab%20SPEC.md); the build follows the order in its section 9.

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

## Where things are

- `src/pages/`: one file per screen
- `src/components/`: the page layout and shared pieces
- `src/lib/`: app logic (sections and levels for now; storage and spaced repetition later)
- `src/index.css`: the dark theme's colours and fonts
- `public/`: files served as they are (the word data and background photos go here later)

Page addresses use `#` (for example `/#/levels/b1`), so the built site works on any static host without extra setup.
