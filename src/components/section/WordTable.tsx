/*
  The word list of a section (spec section 4.5): searchable, each row with the word, its main
  meaning, its status, a "Learnt / Not known" toggle and audio. A row opens to show the whole word.
  A learnt word (marked as known, or mastered in study) has a green row.
  "I already know these" mode adds checkboxes to mark words as known in bulk.
*/
import { useMemo, useState } from 'react'
import type { ItemStatus, Word } from '../../lib/types.ts'
import { spokenText, statusOf, wordMatches } from '../../lib/words.ts'
import { forgetItems, markKnown, unmarkKnown, useProgress } from '../../state/index.ts'
import { CheckIcon } from '../icons.tsx'
import { StatusPill } from '../ProgressBar.tsx'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary, buttonSecondary } from '../ui.ts'
import WordDetails from '../WordDetails.tsx'
import WordName from '../WordName.tsx'
import SearchBox from './SearchBox.tsx'

type WordTableProps = {
  words: readonly Word[]
  /** True in "I already know these" mode */
  selecting: boolean
  onSelectingChange: (selecting: boolean) => void
  onQuickSort: () => void
}

const smallButton = 'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors'
/** Rows drawn at first; long lists (a level can have 1,500 words) show more on request, so phones stay quick. */
const PAGE_SIZE = 300

/** Learnt: marked as known (it skips learning and reviews), or mastered in study. */
const isLearnt = (status: ItemStatus) => status === 'known' || status === 'mastered'

/** Not known becomes known; learnt becomes new again (a mastered word starts over). */
function toggleLearnt(id: string, status: ItemStatus) {
  if (status === 'known') unmarkKnown([id])
  else if (status === 'mastered') forgetItems([id])
  else markKnown([id])
}

function LearntToggle({ word, status }: { word: Word; status: ItemStatus }) {
  const learnt = isLearnt(status)
  const name = spokenText(word)
  return (
    <button
      type="button"
      onClick={() => toggleLearnt(word.id, status)}
      aria-label={learnt ? `Learnt: mark ${name} as not known` : `Not known: mark ${name} as learnt`}
      title={learnt ? 'Mark as not known: it goes back to the new words' : 'Mark as learnt: it skips learning and never comes up for review'}
      className={`group inline-flex min-h-11 shrink-0 items-center px-1 text-xs font-medium ${learnt ? 'text-good' : 'text-fg-muted hover:text-fg'}`}
    >
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 transition-colors ${
          learnt ? 'border-good/60 bg-good/20' : 'border-line group-hover:border-good/60'
        }`}
      >
        {learnt && <CheckIcon className="h-3.5 w-3.5" />}
        {learnt ? 'Learnt' : 'Not known'}
      </span>
    </button>
  )
}

export default function WordTable({ words, selecting, onSelectingChange, onQuickSort }: WordTableProps) {
  const progress = useProgress()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [limit, setLimit] = useState(PAGE_SIZE)

  const shown = useMemo(() => words.filter((word) => wordMatches(word, query)), [words, query])
  const statusOfId = (id: string) => statusOf(progress[id])
  const hasNewWords = words.some((word) => statusOfId(word.id) === 'new')
  const newShown = shown.filter((word) => statusOfId(word.id) === 'new')
  const selectedToMark = [...selected].filter((id) => statusOfId(id) !== 'known')
  const selectedToUnmark = [...selected].filter((id) => statusOfId(id) === 'known')

  function toggle(id: string) {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function finishSelecting() {
    setSelected(new Set())
    onSelectingChange(false)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Search words or meanings" className="min-w-56 flex-1" />
        {!selecting && (
          <>
            <button type="button" onClick={() => onSelectingChange(true)} className={buttonSecondary}>
              I already know these
            </button>
            <button type="button" onClick={onQuickSort} disabled={!hasNewWords} className={`${buttonSecondary} disabled:opacity-50`}>
              Quick sort
            </button>
          </>
        )}
      </div>

      {selecting && (
        <div className="sticky top-14 z-[5] mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-panel-raised/95 p-3 backdrop-blur">
          <p className="mr-auto basis-full text-sm text-fg sm:basis-auto">
            Tick the words you already know: they skip learning and never come up for review.
          </p>
          <button
            type="button"
            onClick={() => setSelected((current) => new Set([...current, ...newShown.map((word) => word.id)]))}
            disabled={newShown.length === 0}
            className={`${smallButton} text-fg-muted hover:text-fg disabled:opacity-50`}
          >
            Tick all new ({newShown.length})
          </button>
          {selectedToUnmark.length > 0 && (
            <button
              type="button"
              onClick={() => {
                unmarkKnown(selectedToUnmark)
                setSelected(new Set())
              }}
              className={`${smallButton} border border-line text-fg hover:border-accent/60`}
            >
              Unmark {selectedToUnmark.length}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              markKnown(selectedToMark)
              setSelected(new Set())
            }}
            disabled={selectedToMark.length === 0}
            className={`${buttonPrimary} min-h-11 px-4 py-2 text-sm disabled:opacity-50`}
          >
            Mark {selectedToMark.length} as known
          </button>
          <button type="button" onClick={finishSelecting} className={`${smallButton} text-fg-muted hover:text-fg`}>
            Done
          </button>
        </div>
      )}

      {shown.length === 0 ? (
        <p className="mt-6 text-fg-muted">No words match “{query}”.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/70">
          {shown.slice(0, limit).map((word) => {
            const isOpen = openId === word.id && !selecting
            const isTicked = selected.has(word.id)
            const status = statusOfId(word.id)
            return (
              <li key={word.id} className={`transition-colors ${isTicked ? 'bg-accent/10' : isLearnt(status) ? 'bg-good/15' : ''}`}>
                <div className="flex items-center gap-1 pr-1 pl-3 sm:pl-4">
                  {selecting && (
                    <input
                      type="checkbox"
                      checked={isTicked}
                      onChange={() => toggle(word.id)}
                      aria-label={`I know ${spokenText(word)}`}
                      className="mr-2 h-5 w-5 shrink-0 cursor-pointer accent-accent"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => (selecting ? toggle(word.id) : setOpenId(isOpen ? null : word.id))}
                    aria-expanded={selecting ? undefined : isOpen}
                    className="min-w-0 flex-1 cursor-pointer py-3 text-left"
                  >
                    <span className="flex items-center gap-3">
                      <span className="w-10 shrink-0 text-xs text-fg-muted tabular-nums">{word.rank}</span>
                      <WordName word={word} className="min-w-0 text-lg text-fg" />
                      {/* New and Known say the same as the toggle; Learning and Mastered add something. */}
                      {(status === 'learning' || status === 'review' || status === 'mastered') && (
                        <StatusPill status={status} className="ml-auto shrink-0 pl-2" />
                      )}
                    </span>
                    <span className="mt-0.5 block truncate pl-13 text-sm text-fg-muted">{word.meanings[0]}</span>
                  </button>
                  {!selecting && <LearntToggle word={word} status={status} />}
                  <SpeakButton text={spokenText(word)} />
                </div>
                {isOpen && (
                  <div className="border-t border-line/50 px-4 pt-3 pb-5 sm:pl-17">
                    <WordDetails word={word} />
                    <p className="mt-4 text-xs text-fg-muted">
                      Rank {word.rank} · Level {word.level}
                      {word.levelEstimated ? ' (estimated from frequency)' : ''}
                    </p>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((value) => value + PAGE_SIZE)} className={`${buttonSecondary} mt-4 w-full`}>
          Show more ({shown.length - limit} left)
        </button>
      )}
    </div>
  )
}
