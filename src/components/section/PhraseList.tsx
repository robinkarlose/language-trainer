/*
  The Phrases tab of a section (spec section 4.4): every common phrase of the section's words,
  searchable, with audio. Phrases belong to their word, so they are learned with it.
  The phrases are in the words' details files, loaded when the tab is first opened.
  A level can have thousands of phrases: the list follows the search box a moment later
  (useDeferredValue), and rows off the screen are not laid out until they come near.
*/
import { memo, useDeferredValue, useMemo, useState } from 'react'
import type { Word, WordEntry } from '../../lib/types.ts'
import { searchable, spokenText } from '../../lib/words.ts'
import { useFullWords, useLanguage } from '../../state/index.ts'
import Loading, { LoadFailed } from '../Loading.tsx'
import SpeakButton from '../SpeakButton.tsx'
import SearchBox from './SearchBox.tsx'

/** Memoised: the section page redraws on every change of progress, which does not touch the phrases. */
export default memo(function PhraseList({ words }: { words: readonly WordEntry[] }) {
  const { words: full, failed, retry } = useFullWords(words)
  if (full) return <Phrases words={full} />
  if (failed) return <LoadFailed what="The phrases" onRetry={retry} />
  return <Loading label="Loading the phrases…" />
})

function Phrases({ words }: { words: readonly Word[] }) {
  const language = useLanguage()
  const [query, setQuery] = useState('')
  const shownQuery = useDeferredValue(query)
  const phrases = useMemo(
    () =>
      words.flatMap((word) =>
        word.collocations.map((collocation) => ({
          ...collocation,
          word,
          key: `${word.id}|${collocation.phrase}`,
          searchText: searchable(`${collocation.phrase} ${collocation.en} ${word.display}`),
        })),
      ),
    [words],
  )
  const shown = useMemo(() => {
    const wanted = searchable(shownQuery)
    return wanted ? phrases.filter((phrase) => phrase.searchText.includes(wanted)) : phrases
  }, [phrases, shownQuery])

  return (
    <div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search phrases" />
      {shown.length === 0 ? (
        <p className="mt-6 text-fg-muted">{phrases.length === 0 ? 'No phrases in this section yet.' : `No phrases match “${shownQuery}”.`}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
          {shown.map((phrase) => (
            <li key={phrase.key} className="flex items-center gap-1 pr-1 pl-4 [content-visibility:auto] [contain-intrinsic-size:auto_69px]">
              <div className="min-w-0 flex-1 py-3">
                <p lang={language.code} className="text-fg">
                  {phrase.phrase}
                </p>
                <p className="text-sm text-fg-muted">
                  {phrase.en}
                  {' · '}
                  <span lang={language.code}>{spokenText(phrase.word)}</span>
                </p>
              </div>
              <SpeakButton text={phrase.phrase} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
