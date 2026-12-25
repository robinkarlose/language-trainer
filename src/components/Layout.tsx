import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation } from 'react-router'
import { APP_NAME } from '../lib/app.ts'
import { photoOfTheDay, photoUrl, useBackgroundPhotos, type BackgroundPhoto } from '../lib/backgrounds.ts'
import { focusPageHeading } from '../lib/keyboard.ts'
import { wordListLoad } from '../lib/wordList.ts'
import { store, useLanguage, useSettings } from '../state/index.ts'
import Loading from './Loading.tsx'

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/grammar', label: 'Grammar', end: false },
  { to: '/review', label: 'Review', end: false },
  { to: '/settings', label: 'Settings', end: false },
]

export default function Layout() {
  const language = useLanguage()
  const { backgroundsEnabled, backgroundOpacity } = useSettings()
  const dataSettled = usePageDataSettled()
  const photo = photoOfTheDay(useBackgroundPhotos(backgroundsEnabled && dataSettled), store.getToday())
  const hasGrammar = language.loadGrammar !== undefined
  const navItems = NAV_ITEMS.filter((item) => item.to !== '/grammar' || hasGrammar)

  // A new page takes the focus to its heading, as a page load would put a screen reader at the
  // top; otherwise the focus is lost with the link that was followed. Not on the first load.
  const { pathname } = useLocation()
  const shownPath = useRef(pathname)
  useEffect(() => {
    if (shownPath.current === pathname) return
    shownPath.current = pathname
    return focusPageHeading()
  }, [pathname])

  return (
    <div className="relative isolate flex min-h-dvh flex-col">
      {/* Atmospheric background: today's photo, very faint (spec 8.1), under a soft glow. */}
      {backgroundsEnabled && photo && <Backdrop key={photo.file} photo={photo} opacity={backgroundOpacity / 100} />}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-[radial-gradient(120%_60%_at_50%_-10%,rgba(212,180,106,0.10),transparent_70%)]"
      />

      <header className="sticky top-0 z-10 border-b border-line/70 bg-canvas/85 backdrop-blur">
        {/* One row down to 320px wide; it wraps rather than scroll sideways with larger text. */}
        <div className="mx-auto flex min-h-14 max-w-5xl flex-wrap items-center justify-between gap-x-2 px-4 py-1 sm:gap-x-3">
          <Link to="/" className="font-display text-base tracking-wide text-fg min-[360px]:text-lg sm:text-xl">
            {APP_NAME}
          </Link>
          <nav aria-label="Main">
            <ul className="flex items-center">
              {navItems.map((item) => (
                // Four links do not fit on a phone: the app name already links Home.
                <li key={item.to} className={hasGrammar && item.to === '/' ? 'max-sm:hidden' : undefined}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `inline-flex min-h-11 items-center rounded-lg px-1 text-sm font-medium transition-colors min-[360px]:px-2 sm:px-3 ${
                        isActive ? 'text-accent' : 'text-fg-muted hover:text-fg'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:py-12">
        {/* Pages that need the word list wait for it here (useWordList suspends). */}
        <Suspense fallback={<Loading />}>
          <Outlet />
        </Suspense>
      </main>

      <footer className="border-t border-line/70">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-x-4 px-4 py-2 text-sm text-fg-muted">
          <span>{hasGrammar ? `Your personal ${language.name} trainer: words and grammar` : `Your personal ${language.name} vocabulary trainer`}</span>
          <Link to="/credits" className="inline-flex min-h-11 items-center transition-colors hover:text-fg">
            Credits
          </Link>
        </div>
      </footer>

      <ScrollRestoration />
    </div>
  )
}

/**
 * False until the word list has come, if the first page asked for it: the background photo,
 * much bigger and only decoration, waits so that it does not slow the words down on a phone.
 */
function usePageDataSettled(): boolean {
  const { code } = useLanguage()
  const [settled, setSettled] = useState(false)
  useEffect(() => {
    // Effects run after the first render, when a page that needs the words has started loading them.
    let current = true
    const done = () => current && setSettled(true)
    void (wordListLoad(code) ?? Promise.resolve()).then(done, done)
    return () => {
      current = false
    }
  }, [code])
  return settled
}

/** The background photo. It fades in once loaded and stays put while scrolling. */
function Backdrop({ photo, opacity }: { photo: BackgroundPhoto; opacity: number }) {
  const [loaded, setLoaded] = useState(false)
  return (
    <img
      src={photoUrl(photo)}
      alt=""
      aria-hidden="true"
      fetchPriority="low"
      decoding="async"
      onLoad={() => setLoaded(true)}
      className="pointer-events-none fixed inset-0 -z-20 h-full w-full object-cover transition-opacity duration-1000"
      style={{ opacity: loaded ? opacity : 0 }}
    />
  )
}
