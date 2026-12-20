/*
  The Phrases tab of a section (spec section 4.4): every common phrase of the section's words,
  searchable, with audio. Phrases belong to their word, so they are learned with it.
*/
import { useMemo, useState } from 'react'
import type { Word } from '../../lib/types.ts'
import { searchable, spokenText } from '../../lib/words.ts'
import { useLanguage } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'
import SearchBox from './SearchBox.tsx'

export default function PhraseList({ words }: { words: readonly Word[] }) {
  const language = useLanguage()
  const [query, setQuery] = useState('')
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
  const wanted = searchable(query)
  const shown = wanted ? phrases.filter((phrase) => phrase.searchText.includes(wanted)) : phrases

  return (
    <div>
      <SearchBox value={query} onChange={setQuery} placeholder="Search phrases" />
      {shown.length === 0 ? (
        <p className="mt-6 text-fg-muted">{phrases.length === 0 ? 'No phrases in this section yet.' : `No phrases match “${query}”.`}</p>
      ) : (
        <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
          {shown.map((phrase) => (
            <li key={phrase.key} className="flex items-center gap-1 pr-1 pl-4">
              <div className="min-w-0 flex-1 py-3">
                <p lang={language.code} className="text-fg">
                  {phrase.phrase}
                </p>
                <p className="text-sm text-fg-muted">
                  {phrase.en}
                  <span className="text-fg-muted/70">
                    {' · '}
                    <span lang={language.code}>{spokenText(phrase.word)}</span>
                  </span>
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
