/*
  Shared Tailwind class lists, so buttons and cards look the same on every screen.
*/

/** A dark card with a subtle border. Add padding where it is used. */
export const surface = 'rounded-2xl border border-line bg-panel/80'

/** A card that is also a link or a button. */
export const interactiveSurface = `${surface} block transition-colors hover:border-accent/60 hover:bg-panel-raised`

const buttonBase =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-5 py-2.5 font-medium transition-colors'

/** The main action on a screen. */
export const buttonPrimary = `${buttonBase} bg-accent text-accent-fg hover:bg-accent-hover`

/** Any other action. */
export const buttonSecondary = `${buttonBase} border border-line bg-panel text-fg hover:border-accent/60`
