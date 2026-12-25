/*
  The word list of a section (spec section 4.5): searchable, each row with the word, its main
  meaning, its status, a "Learnt / Not known" toggle and audio. A row opens to show the whole word.
  A learnt word (marked as known, or mastered in study) has a green row.
  "I already know these" mode adds checkboxes to mark words as known in bulk.
  Changes are announced to screen readers, and the focus never falls back to the page: leaving a
  mode returns it to the button that opened it.
  Speed on phones: rows are memoised with stable callbacks, so a change redraws only the rows it
  touches; the search text of every word is worked out once, and the list follows the search box
  a moment later (useDeferredValue) so typing never waits for it.
*/
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import type { ItemStatus, WordEntry } from '../../lib/types.ts'
import { searchable, searchText, spokenText, statusOf } from '../../lib/words.ts'
import { forgetItems, markKnown, unmarkKnown, useLanguage, useProgress } from '../../state/index.ts'
import { CheckIcon } from '../icons.tsx'
import { StatusPill } from '../ProgressBar.tsx'
import SpeakButton from '../SpeakButton.tsx'
import { buttonPrimary, buttonSecondary } from '../ui.ts'
import { LazyWordDetails } from '../WordDetails.tsx'
import WordName from '../WordName.tsx'
import SearchBox from './SearchBox.tsx'

type WordTableProps = {
  words: readonly WordEntry[]
  /** True in "I already know these" mode */
  selecting: boolean
  onSelectingChange: (selecting: boolean) => void
  onQuickSort: () => void
  /** Back from quick sort: its button takes the focus. */
  focusQuickSort?: boolean
}

/** What the screen reader is told after a change: "<word> marked as learnt", "3 words marked as known". */
type Announcement = { word?: string; text: string }

const smallButton = 'inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-medium transition-colors'
/** Rows drawn at first; long lists (a level can have 1,500 words) show more on request, so phones stay quick. */
const PAGE_SIZE = 100
/**
 * Rows off the screen skip layout and painting until they come near (they stay in the
 * accessibility tree and find-in-page). Until a row has been drawn, it counts as 75px, the
 * height of a closed row (a few wrap to two lines).
 */
const offscreenRow = '[content-visibility:auto] [contain-intrinsic-size:auto_75px]'

/** Learnt: marked as known (it skips learning and reviews), or mastered in study. */
const isLearnt = (status: ItemStatus) => status === 'known' || status === 'mastered'

/** Not known becomes known; learnt becomes new again (a mastered word starts over). */
function toggleLearnt(id: string, status: ItemStatus) {
  if (status === 'known') unmarkKnown([id])
  else if (status === 'mastered') forgetItems([id])
  else markKnown([id])
}

const words = (count: number) => `${count} word${count === 1 ? '' : 's'}`

function LearntToggle({ word, status, onToggled }: { word: WordEntry; status: ItemStatus; onToggled: (word: WordEntry, learnt: boolean) => void }) {
  const language = useLanguage()
  const learnt = isLearnt(status)
  return (
    <button
      type="button"
      onClick={() => {
        toggleLearnt(word.id, status)
        onToggled(word, !learnt)
      }}
      className={`group inline-flex min-h-11 shrink-0 items-center px-1 text-xs font-medium ${learnt ? 'text-good' : 'text-fg-muted hover:text-fg'}`}
    >
      {/* A light fill, so the green text keeps its contrast on the green row. */}
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 transition-colors ${
          learnt ? 'border-good/60 bg-good/10' : 'border-line group-hover:border-good/60'
        }`}
      >
        {learnt && <CheckIcon className="h-3.5 w-3.5" />}
        {learnt ? 'Learnt' : 'Not known'}
      </span>
      {/* The name: "Not known (mark <word> as learnt)", the word in its language. */}
      <span className="sr-only">
        {' '}
        (mark <span lang={language.code}>{spokenText(word)}</span> as {learnt ? 'not known' : 'learnt'})
      </span>
    </button>
  )
}

export default function WordTable({ words: allWords, selecting, onSelectingChange, onQuickSort, focusQuickSort = false }: WordTableProps) {
  const progress = useProgress()
  const language = useLanguage()
  const [query, setQuery] = useState('')
  const [openId, setOpenId] = useState<string | null>(null)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [announcement, setAnnouncement] = useState<Announcement | null>(null)
  // The button to focus when the mode buttons come back (they are hidden while ticking words).
  const [returnTo, setReturnTo] = useState<'sort' | 'select' | null>(focusQuickSort ? 'sort' : null)
  const instructionRef = useRef<HTMLParagraphElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const wasSelecting = useRef(selecting)

  const searchTexts = useMemo(() => allWords.map(searchText), [allWords])
  const shownQuery = useDeferredValue(query)
  const shown = useMemo(() => {
    const wanted = searchable(shownQuery)
    return wanted === '' ? allWords : allWords.filter((_, index) => searchTexts[index].includes(wanted))
  }, [allWords, searchTexts, shownQuery])
  const statusOfId = (id: string) => statusOf(progress[id])
  const hasNewWords = allWords.some((word) => statusOfId(word.id) === 'new')
  const newShown = shown.filter((word) => statusOfId(word.id) === 'new')
  const selectedToMark = [...selected].filter((id) => statusOfId(id) !== 'known')
  const selectedToUnmark = [...selected].filter((id) => statusOfId(id) === 'known')
  const markRef = useRef<HTMLButtonElement>(null)

  // Ticking words starts with what to do (the button that opened it is gone).
  useEffect(() => {
    if (selecting && !wasSelecting.current) instructionRef.current?.focus()
    wasSelecting.current = selecting
  }, [selecting])

  // The ticking bar sticks under the header: whatever takes the focus scrolls clear of both.
  useEffect(() => {
    const bar = barRef.current
    if (!selecting || !bar) return
    const root = document.documentElement
    const observer = new ResizeObserver(() => {
      root.style.scrollPaddingTop = `${bar.getBoundingClientRect().height + parseFloat(getComputedStyle(bar).top) + 8}px`
    })
    observer.observe(bar)
    return () => {
      observer.disconnect()
      root.style.scrollPaddingTop = ''
    }
  }, [selecting])

  // Stable callbacks (they only set state), so the memoised rows are not redrawn for them.
  const toggle = useCallback((id: string) => {
    setSelected((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])
  const toggleOpen = useCallback((id: string) => setOpenId((current) => (current === id ? null : id)), [])
  const announceToggled = useCallback(
    (word: WordEntry, learnt: boolean) => setAnnouncement({ word: spokenText(word), text: learnt ? 'marked as learnt' : 'marked as not known' }),
    [],
  )

  function finishSelecting() {
    setSelected(new Set())
    setReturnTo('select')
    onSelectingChange(false)
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox value={query} onChange={setQuery} placeholder="Search words or meanings" className="min-w-56 flex-1" />
        {!selecting && (
          <>
            {/* autoFocus acts when the buttons come back, after quick sort or ticking words. */}
            <button
              type="button"
              onClick={() => onSelectingChange(true)}
              autoFocus={returnTo === 'select' || (returnTo === 'sort' && !hasNewWords)}
              className={buttonSecondary}
            >
              I already know these
            </button>
            <button
              type="button"
              onClick={onQuickSort}
              disabled={!hasNewWords}
              autoFocus={returnTo === 'sort' && hasNewWords}
              className={`${buttonSecondary} disabled:opacity-50`}
            >
              Quick sort
            </button>
          </>
        )}
      </div>
      {!selecting && (
        <p className="mt-3 text-sm text-fg-muted">
          Tap “Not known” on a word you already know: it turns green and skips learning and reviews. Tap “Learnt” to make it new
          again.
        </p>
      )}

      {selecting && (
        <div ref={barRef} className="sticky top-14 z-[5] mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-accent/40 bg-panel-raised/95 p-3 backdrop-blur">
          <p ref={instructionRef} tabIndex={-1} className="mr-auto basis-full text-sm text-fg sm:basis-auto">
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
                setAnnouncement({ text: `${words(selectedToUnmark.length)} unmarked` })
                // This button goes away: the focus moves to its neighbour.
                markRef.current?.focus()
              }}
              className={`${smallButton} border border-line text-fg hover:border-accent/60`}
            >
              Unmark {selectedToUnmark.length}
            </button>
          )}
          {/* aria-disabled, not disabled: after marking, the focus stays here instead of falling to the page. */}
          <button
            ref={markRef}
            type="button"
            onClick={() => {
              if (selectedToMark.length === 0) return
              markKnown(selectedToMark)
              setSelected(new Set())
              setAnnouncement({ text: `${words(selectedToMark.length)} marked as known` })
            }}
            aria-disabled={selectedToMark.length === 0}
            className={`${buttonPrimary} min-h-11 px-4 py-2 text-sm aria-disabled:cursor-default aria-disabled:opacity-50 aria-disabled:hover:bg-accent`}
          >
            Mark {selectedToMark.length} as known
          </button>
          <button type="button" onClick={finishSelecting} className={`${smallButton} text-fg-muted hover:text-fg`}>
            Done
          </button>
        </div>
      )}

      <p className="sr-only" aria-live="polite">
        {announcement?.word && <span lang={language.code}>{announcement.word} </span>}
        {announcement?.text}
      </p>

      {shown.length === 0 ? (
        <p className="mt-6 text-fg-muted">No words match “{shownQuery}”.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-2xl border border-line bg-panel/80">
          {shown.slice(0, limit).map((word) => (
            <WordRow
              key={word.id}
              word={word}
              status={statusOfId(word.id)}
              isOpen={openId === word.id && !selecting}
              isTicked={selected.has(word.id)}
              selecting={selecting}
              onToggleOpen={toggleOpen}
              onTick={toggle}
              onToggled={announceToggled}
            />
          ))}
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

type WordRowProps = {
  word: WordEntry
  status: ItemStatus
  isOpen: boolean
  isTicked: boolean
  selecting: boolean
  onToggleOpen: (id: string) => void
  onTick: (id: string) => void
  onToggled: (word: WordEntry, learnt: boolean) => void
}

/** One word of the list. Memoised: it is drawn again only when its own props change. */
const WordRow = memo(function WordRow({ word, status, isOpen, isTicked, selecting, onToggleOpen, onTick, onToggled }: WordRowProps) {
  const language = useLanguage()
  return (
    <li className={`${offscreenRow} transition-colors ${isTicked ? 'bg-accent/10' : isLearnt(status) ? 'bg-good/15' : ''}`}>
      <div className="flex items-center gap-1 pr-1 pl-3 sm:pl-4">
        {selecting && (
          <label className="mr-2 inline-flex shrink-0 cursor-pointer">
            <input type="checkbox" checked={isTicked} onChange={() => onTick(word.id)} className="h-6 w-6 cursor-pointer accent-accent" />
            <span className="sr-only">
              I know <span lang={language.code}>{spokenText(word)}</span>
            </span>
          </label>
        )}
        {/* In tick mode the row ticks the box too, so it is not a second Tab stop. Its ring is
            drawn inside, where the list's rounded corners do not cut it off. */}
        <button
          type="button"
          onClick={() => (selecting ? onTick(word.id) : onToggleOpen(word.id))}
          aria-expanded={selecting ? undefined : isOpen}
          tabIndex={selecting ? -1 : undefined}
          className="min-w-0 flex-1 cursor-pointer rounded-lg py-3 text-left focus-visible:-outline-offset-2"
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
        {!selecting && <LearntToggle word={word} status={status} onToggled={onToggled} />}
        <SpeakButton text={spokenText(word)} />
      </div>
      {isOpen && (
        <div className="border-t border-line/50 px-4 pt-3 pb-5 sm:pl-17">
          <LazyWordDetails word={word} />
          <p className="mt-4 text-xs text-fg-muted">
            Rank {word.rank} · Level {word.level}
            {word.levelEstimated ? ' (estimated from frequency)' : ''}
          </p>
        </div>
      )}
    </li>
  )
})
