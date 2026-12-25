/*
  The hamburger menu (GRAMMAR SPEC.md 2.2): a native modal <dialog> that slides in from the left.
  It is rendered in the grammar pages, not the header, whose backdrop blur would trap it.
  showModal() gives Escape, the dimmed page and focus inside the panel. Closed without choosing
  another page, it gives the focus back to its button; a new page gives it to its heading (Layout).
*/
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, useLocation } from 'react-router'
import type { GrammarPack, TenseInfo } from '../../lib/grammar/types.ts'
import { useTopics } from '../../lib/grammar/useGrammar.ts'
import { useLanguage } from '../../state/index.ts'
import { CloseIcon, MenuIcon } from '../icons.tsx'
import TagPill from './TagPill.tsx'

export default function GrammarMenu({ pack }: { pack: GrammarPack }) {
  const [open, setOpen] = useState(false)
  const buttonRef = useRef<HTMLButtonElement>(null)
  // Loaded before the menu opens, so the lessons are there.
  const { topics } = useTopics(pack)

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Grammar menu"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Grammar menu"
        className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-xl border border-line bg-panel text-fg transition-colors hover:border-accent/60"
      >
        <MenuIcon />
      </button>
      {open && (
        <Panel
          pack={pack}
          topics={topics}
          onClosed={(navigated) => {
            setOpen(false)
            if (!navigated) buttonRef.current?.focus({ preventScroll: true })
          }}
        />
      )}
    </>
  )
}

type PanelProps = {
  pack: GrammarPack
  topics: ReturnType<typeof useTopics>['topics']
  /** `navigated`: another page was chosen (its heading takes the focus). */
  onClosed: (navigated: boolean) => void
}

function Panel({ pack, topics, onClosed }: PanelProps) {
  const language = useLanguage()
  const { pathname } = useLocation()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const listRef = useRef<HTMLElement>(null)
  const openedAt = useRef(pathname)
  const navigated = useRef(false)
  const close = () => dialogRef.current?.close()
  /** Closes the menu as a link is followed. */
  const follow = (to: string) => {
    navigated.current = to !== pathname
    close()
  }

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog || dialog.open) return
    dialog.showModal()
    closeRef.current?.focus({ preventScroll: true })
    // Bring the current page into view, scrolling only the list.
    const list = listRef.current
    const current = list?.querySelector<HTMLElement>('[aria-current="page"]')
    if (list && current) {
      const offset = current.getBoundingClientRect().top - list.getBoundingClientRect().top
      list.scrollTop += offset - list.clientHeight / 2
    }
  }, [])

  // The browser's Back button changes the page too.
  useEffect(() => {
    if (pathname === openedAt.current) return
    navigated.current = true
    close()
  }, [pathname])

  const item = (to: string, label: ReactNode, extra?: ReactNode) => (
    <li key={to}>
      <NavLink
        to={to}
        end
        onClick={() => follow(to)}
        className={({ isActive }) =>
          `flex min-h-11 items-center justify-between gap-2 rounded-lg px-3 py-1.5 transition-colors ${
            isActive ? 'bg-panel-raised font-medium text-accent' : 'text-fg hover:bg-panel-raised'
          }`
        }
      >
        <span className="min-w-0">{label}</span>
        {extra}
      </NavLink>
    </li>
  )
  const tense = (info: TenseInfo) =>
    item(`/grammar/tenses/${info.slug}`, <span lang={language.code}>{info.name}</span>, <TagPill tag={info.tag} />)

  const byMood = pack.moods.map((mood) => ({
    mood,
    tenses: pack.tenses.filter((info) => info.mood === mood.id && !info.top4),
  }))

  return (
    <dialog
      ref={dialogRef}
      aria-label="Grammar menu"
      onClose={() => onClosed(navigated.current)}
      // A tap on the dimmed page hits the dialog itself; taps inside hit its contents.
      onClick={(event) => event.target === event.currentTarget && close()}
      className="fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-80 max-w-[85vw] border-r border-line bg-panel p-0 text-fg transition-transform duration-200 backdrop:bg-black/60 starting:open:-translate-x-full"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-line px-3 py-2">
          <NavLink to="/grammar" end onClick={() => follow('/grammar')} className="inline-flex min-h-11 items-center px-3 font-display text-xl">
            Grammar
          </NavLink>
          <button
            ref={closeRef}
            type="button"
            onClick={close}
            aria-label="Close the menu"
            className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-fg-muted hover:bg-panel-raised hover:text-fg"
          >
            <CloseIcon />
          </button>
        </div>

        <nav ref={listRef} aria-label="Grammar" className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-3 py-4">
          <Group title="Top 4">{pack.tenses.filter((info) => info.top4).map(tense)}</Group>
          {byMood.map(
            ({ mood, tenses }) =>
              tenses.length > 0 && (
                <Group key={mood.id} title={mood.name}>
                  {tenses.map(tense)}
                </Group>
              ),
          )}
          <Group title="Verbs">
            {pack.groups.map((group) => item(`/grammar/groups/${group.number}`, `Group ${group.number}`))}
            {item('/grammar/verbs', 'Top 50 irregular verbs')}
          </Group>
          <Group title="When to use what">{pack.guides.map((guide) => item(`/grammar/guides/${guide.slug}`, guide.title))}</Group>
          <Group title="Tense in context">
            {item('/grammar/drills', 'All sets')}
            {pack.drillOutline.map((set) => item(`/grammar/drills/${set.slug}`, set.title))}
          </Group>
          {[
            { title: 'Grammar topics', outlines: pack.topicOutline.filter((outline) => !outline.level) },
            { title: 'Toward C1', outlines: pack.topicOutline.filter((outline) => outline.level === 'c1') },
          ].map(({ title, outlines }) => (
          <Group key={title} title={title}>
            {outlines.map((outline) => {
              const lessons = topics?.find((topic) => topic.slug === outline.slug)?.lessons ?? []
              const base = `/grammar/topics/${outline.slug}`
              if (lessons.length === 0) return item(base, outline.title)
              return (
                <li key={outline.slug}>
                  <details open={pathname === base || pathname.startsWith(`${base}/`)}>
                    <summary className="flex min-h-11 cursor-pointer items-center rounded-lg px-3 py-1.5 hover:bg-panel-raised">
                      {outline.title}
                    </summary>
                    <ul className="ml-3 border-l border-line pl-2">
                      {item(base, 'All lessons')}
                      {lessons.map((lesson) => item(`${base}/${lesson.slug}`, lesson.title))}
                    </ul>
                  </details>
                </li>
              )
            })}
          </Group>
          ))}
          <Group title="Practice">{item('/grammar/practice', 'Conjugation practice')}</Group>
        </nav>
      </div>
    </dialog>
  )
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="mb-1 px-3 text-xs font-semibold tracking-widest text-fg-muted uppercase">{title}</h2>
      <ul>{children}</ul>
    </div>
  )
}
