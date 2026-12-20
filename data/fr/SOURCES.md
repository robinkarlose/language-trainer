# Data sources

Both files are downloaded into `data/fr/raw/` (not committed) by `npm run build:wordlist:fr` when they are missing.
Download date: 2026-12-20.

## Lexique 3.83

- Page: https://lexique.org
- URL used: http://www.lexique.org/databases/Lexique383/Lexique383.zip
- File: `Lexique383.zip` (27,275,332 bytes), unzipped to `data/fr/raw/Lexique383/Lexique383.tsv` (25,850,780 bytes, 142,694 data rows, one row per word form)
- Licence: CC BY-SA 4.0 (see `data/fr/raw/Lexique383/CC.BY.SA.txt`)
- Citation: New, Pallier, Brysbaert and Ferrand (2004), Lexique 2.
- Columns used (found by name in the header row): `ortho`, `lemme`, `cgram`, `genre`, `freqlemfilms2`, `freqlemlivres`.
  - `lemme` + `cgram` identify one entry. The two lemma frequencies are the same on every form of a lemma.
  - `genre` is collected over all forms of the lemma + tag. A noun with both m and f, or with no gender recorded (livre, voile), becomes `m/f`.
  - `islem` is not needed: grouping by `lemme` + `cgram` already gives one row per lemma.

## FLELex (UCLouvain, CEFRLex)

- Page: https://cental.uclouvain.be/cefrlex/flelex/download/
- URL used: https://cental.uclouvain.be/cefrlex/static/resources/fr/FleLex_TT_Beacco.tsv
- File: `FleLex_TT_Beacco.tsv` (718,413 bytes, 14,235 data rows, TreeTagger version, Beacco level scale)
- Licence: CC BY-NC-SA 4.0 (personal, non-commercial use only)
- Columns: `word`, `tag`, `freq_A1` ... `freq_C2`, `freq_total`, `level`.
  - Used: `word`, `tag`, `freq_total`, `level`.
  - Tags mapped: NOM noun, VER verb, ADJ adj, ADV adv, PRO pron, KON conj, DET:* det, PRP and PRP:det prep. INT is ignored.
- About `level`: the file has per-level frequencies AND a published `level` column. Taking "the first level with frequency above 0" would give wrong answers (for example "abaisser" has 0.83 per million at A1, "abandonner" 20 at A1 but its published level is A2), so the build uses the published `level` column, which is FLELex's own "first level where the word appears" computed with a threshold. We could not reproduce it exactly from the frequencies.
