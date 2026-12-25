import { lazy } from 'react'

// The grammar pages are their own chunk, so the vocabulary pages open no slower.
const GrammarSection = lazy(() => import('./GrammarSection.tsx'))

/** The grammar route. The layout's Suspense shows "Loading" while the chunk arrives. */
export default function GrammarRoute() {
  return <GrammarSection />
}
