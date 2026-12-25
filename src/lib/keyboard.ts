/*
  Keyboard support shared by the screens: page-wide shortcuts that leave focused controls and
  text fields alone, and moving the focus to a page's heading when the page changes.
*/

/** Controls that use Space or Enter themselves. */
const CONTROLS = 'a[href], button, input, select, textarea, summary, [contenteditable]:not([contenteditable="false"])'

/** Input types that take no typing. */
const NOT_TYPED = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'range', 'reset', 'submit'])

/** True when Space or Enter belongs to a focused control (a button, link, field...), not to the page. */
export function onControl(event: KeyboardEvent): boolean {
  return event.target instanceof Element && event.target.closest(CONTROLS) !== null
}

/** True for a field that takes typing (or picks an option by letter): there, keys are never shortcuts. */
export function isTextField(element: EventTarget | null): boolean {
  if (!(element instanceof HTMLElement)) return false
  if (element.isContentEditable || element instanceof HTMLTextAreaElement || element instanceof HTMLSelectElement) return true
  return element instanceof HTMLInputElement && !NOT_TYPED.has(element.type)
}

/** True for a key pressed with Ctrl, Alt or Cmd: those belong to the browser. */
export const withModifier = (event: KeyboardEvent): boolean => event.metaKey || event.ctrlKey || event.altKey

/**
 * Moves the focus to the main heading (an h1 with tabIndex -1), so keyboard and screen reader
 * users start on the new page instead of nowhere. A page that is still loading is waited for
 * (up to about 3 seconds). It never takes the focus from a text field the learner is typing in.
 * Returns a function that stops the waiting.
 */
export function focusPageHeading(): () => void {
  let frame = 0
  let tries = 0
  const attempt = () => {
    if (isTextField(document.activeElement)) return
    const heading = document.querySelector<HTMLElement>('main h1')
    if (heading) heading.focus({ preventScroll: true })
    else if (++tries < 180) frame = requestAnimationFrame(attempt)
  }
  // After the next paint, so the new page is the one on screen.
  frame = requestAnimationFrame(attempt)
  return () => cancelAnimationFrame(frame)
}
