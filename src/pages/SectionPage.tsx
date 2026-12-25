import { useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { Link, useParams } from 'react-router'
import PageHeader from '../components/PageHeader.tsx'
import ProgressBar, { ProgressLegend } from '../components/ProgressBar.tsx'
import PhraseList from '../components/section/PhraseList.tsx'
import QuickSort from '../components/section/QuickSort.tsx'
import WordTable from '../components/section/WordTable.tsx'
import { buttonPrimary, buttonSecondary } from '../components/ui.ts'
import {
  LEVEL_NAMES,
  findLevel,
  findRankSection,
  rankSections,
  sectionKey,
  type SectionRef,
} from '../lib/sections.ts'
import { statusOf } from '../lib/words.ts'
import { useDueCount, useLanguage, usePrefetchDetails, useProgress, useStatusCounts, useWordList } from '../state/index.ts'
import NotFoundPage from './NotFoundPage.tsx'

const TABS = ['words', 'phrases'] as const
type Tab = (typeof TABS)[number]

type SectionPageProps = {
  /** "rank" for a General section (/general/3), "level" for a CEFR level (/levels/b1). */
  kind: 'rank' | 'level'
}

export default function SectionPage({ kind }: SectionPageProps) {
  const { sectionNumber, level } = useParams()
  const { wordCount } = useLanguage()
  let sectionRef: SectionRef | undefined
  if (kind === 'rank') {
    const section = findRankSection(sectionNumber, wordCount)
    if (section) sectionRef = { kind: 'rank', section }
  } else {
    const found = findLevel(level)
    if (found) sectionRef = { kind: 'level', level: found }
  }
  if (!sectionRef) return <NotFoundPage />
  // A new key for each section, so moving between sections starts fresh (search, tabs, modes).
  return <Section key={sectionKey(sectionRef)} sectionRef={sectionRef} />
}

function Section({ sectionRef }: { sectionRef: SectionRef }) {
  const { wordCount } = useLanguage()
  const list = useWordList()
  const words = list.wordsOf(sectionRef)
  const ids = list.idsOf(sectionRef)
  const counts = useStatusCounts(ids)
  const due = useDueCount(ids)
  const [tab, setTab] = useState<Tab>('words')
  const [mode, setMode] = useState<'browse' | 'select' | 'sort'>('browse')
  // Back from quick sort, its button takes the focus again.
  const [fromSort, setFromSort] = useState(false)
  const tabsId = useId()
  const tabRefs = useRef<Partial<Record<Tab, HTMLButtonElement | null>>>({})
  const phraseCount = list.phraseCountOf(sectionRef)
  // "Learn next 10" needs these words' examples: load them while the learner looks at the list.
  const progress = useProgress()
  const nextToLearn = useMemo(() => words.filter((word) => statusOf(progress[word.id]) === 'new').slice(0, 10), [words, progress])
  usePrefetchDetails(nextToLearn)
  const key = sectionKey(sectionRef)

  const heading =
    sectionRef.kind === 'rank'
      ? {
          title: `Words ${sectionRef.section.label}`,
          subtitle: `Section ${sectionRef.section.number} of ${rankSections(wordCount).length}, in frequency order.`,
          back: { to: '/general', label: 'General' },
        }
      : {
          title: `Level ${sectionRef.level}`,
          subtitle: `${LEVEL_NAMES[sectionRef.level]}. ${words.length.toLocaleString('en')} words at this CEFR level, most common first.`,
          back: { to: '/levels', label: 'Official levels' },
        }

  function selectTab(name: Tab) {
    setTab(name)
    setFromSort(false)
  }

  function onTabKey(event: KeyboardEvent) {
    const index = TABS.indexOf(tab)
    const next =
      event.key === 'ArrowRight' ? TABS[(index + 1) % TABS.length]
      : event.key === 'ArrowLeft' ? TABS[(index + TABS.length - 1) % TABS.length]
      : event.key === 'Home' ? TABS[0]
      : event.key === 'End' ? TABS[TABS.length - 1]
      : undefined
    if (!next) return
    event.preventDefault()
    selectTab(next)
    tabRefs.current[next]?.focus()
  }

  return (
    <>
      <PageHeader title={heading.title} subtitle={heading.subtitle} back={heading.back} />

      {words.length === 0 ? (
        <p className="text-fg-muted">The words for this section are not ready yet.</p>
      ) : (
        <>
          <div className="space-y-3">
            <ProgressBar counts={counts} className="h-2" />
            <ProgressLegend counts={counts} />
          </div>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
            {counts.new > 0 ? (
              <Link to={`/study?section=${key}`} className={buttonPrimary}>
                Learn next 10
              </Link>
            ) : (
              <span className={`${buttonPrimary} cursor-default opacity-50`} aria-disabled="true">
                Every word started
              </span>
            )}
            <Link to={`/review?section=${key}`} className={buttonSecondary}>
              Review this section
              {due > 0 && <span className="rounded-full bg-accent/15 px-2 py-0.5 text-xs font-semibold text-accent tabular-nums">{due} due</span>}
            </Link>
            <Link to={`/quiz?section=${key}`} className={buttonSecondary}>
              Quiz me on this section
            </Link>
          </div>

          {/* Tabs as screen readers expect them: Left and Right (Home, End) move between them. */}
          <div role="tablist" aria-label="Section contents" onKeyDown={onTabKey} className="mt-10 flex gap-1 border-b border-line">
            {TABS.map((name) => (
              <TabButton
                key={name}
                ref={(element) => {
                  tabRefs.current[name] = element
                }}
                id={`${tabsId}-${name}`}
                panelId={`${tabsId}-panel`}
                selected={tab === name}
                onSelect={() => selectTab(name)}
              >
                {name === 'words' ? 'Words' : 'Phrases'}{' '}
                <span className="text-fg-muted tabular-nums">{name === 'words' ? words.length : phraseCount}</span>
              </TabButton>
            ))}
          </div>

          <div role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`} className="mt-5">
            {tab === 'phrases' ? (
              <PhraseList words={words} />
            ) : mode === 'sort' ? (
              <QuickSort
                words={words}
                onDone={() => {
                  setMode('browse')
                  setFromSort(true)
                }}
              />
            ) : (
              <WordTable
                words={words}
                selecting={mode === 'select'}
                onSelectingChange={(selecting) => setMode(selecting ? 'select' : 'browse')}
                onQuickSort={() => setMode('sort')}
                focusQuickSort={fromSort}
              />
            )}
          </div>
        </>
      )}
    </>
  )
}

type TabButtonProps = {
  ref: (element: HTMLButtonElement | null) => void
  id: string
  panelId: string
  selected: boolean
  onSelect: () => void
  children: ReactNode
}

/** Only the selected tab is a Tab stop; the arrows reach the other. */
function TabButton({ ref, id, panelId, selected, onSelect, children }: TabButtonProps) {
  return (
    <button
      ref={ref}
      type="button"
      role="tab"
      id={id}
      aria-selected={selected}
      aria-controls={panelId}
      tabIndex={selected ? 0 : -1}
      onClick={onSelect}
      className={`-mb-px inline-flex min-h-11 cursor-pointer items-center gap-2 border-b-2 px-4 font-medium transition-colors ${
        selected ? 'border-accent text-fg' : 'border-transparent text-fg-muted hover:text-fg'
      }`}
    >
      {children}
    </button>
  )
}
