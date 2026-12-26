/*
  Drives the running app in headless Chrome through the DevTools protocol (no extra packages):
  every screen must render without console errors, and a study round must work end to end
  (study list -> flashcards -> quiz -> results), plus quick sort, "I already know these", the
  "Learnt / Not known" toggle, a review and the settings page, a conjugation practice quiz, a
  "tense in context" session, lesson questions coming back in the review, the exercises (a typed
  translation round, word tiles, a "fix the mistake" round, the compare flow, a gender slip, a
  dictation with a stand-in voice, a mixed round, exercises in the review, a phone), *italic* marks in
  grammar text, review caps of 0, double clicks that must not delete, answer or grade, and the
  keyboard: the focus never falls to the page after an answer, a grade or a new page, the hidden
  side of a flashcard has no Tab stops, Space on a focused grade button grades, the shortcuts can
  be turned off, and nothing scrolls sideways on a 320px screen.

    npm run dev                      (in another terminal)
    npm run check:pages              [base URL, default http://localhost:5173/]
    npm run check:pages -- http://localhost:4173/ --smoke
                                     routes and console only, e.g. for the built site (npm run preview)
    npm run check:pages -- --all     also follows every link in the app from Home (all tenses, verbs,
                                     topics, lessons, drills and exercise rounds), on a phone and a desktop: each page
                                     needs a heading and no stray * mark, and must not scroll sideways
                                     (several minutes; combines with --smoke)

  Screenshots go to CHECK_SHOTS (default: <temp>/language-trainer-shots). A throwaway Chrome
  profile is used, so your own browser and progress are never touched.
  The quiz exposes the current answer as window.__quizAnswer (and the right order of word tiles
  as window.__quizTiles) in development builds only, so this script can answer correctly.
*/
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const args = process.argv.slice(2)
const SMOKE = args.includes('--smoke')
const ALL = args.includes('--all')
const BASE = (args.find((arg) => !arg.startsWith('--')) ?? 'http://localhost:5173/').replace(/\/?$/, '/')
const SHOTS = process.env.CHECK_SHOTS ?? join(tmpdir(), 'language-trainer-shots')
const PORT = 9300 + Math.floor(Math.random() * 600)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function findChrome() {
  const candidates = [
    process.env.CHROME,
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ]
  const found = candidates.find((path) => path && existsSync(path))
  if (!found) throw new Error('Chrome not found: set CHROME to its path.')
  return found
}

/** A minimal DevTools protocol client over the built-in WebSocket. */
class Cdp {
  constructor(socket) {
    this.socket = socket
    this.nextId = 1
    this.pending = new Map()
    this.listeners = new Set()
    socket.addEventListener('message', (event) => {
      const message = JSON.parse(event.data)
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)
        this.pending.delete(message.id)
        if (message.error) reject(new Error(`${message.error.message} (${message.error.code})`))
        else resolve(message.result)
      } else if (message.method) {
        for (const listener of this.listeners) listener(message)
      }
    })
  }
  send(method, params = {}, sessionId) {
    const id = this.nextId++
    this.socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }))
    return new Promise((resolve, reject) => this.pending.set(id, { resolve, reject }))
  }
}

class Page {
  constructor(cdp, sessionId) {
    this.cdp = cdp
    this.sessionId = sessionId
    this.errors = []
    cdp.listeners.add((message) => {
      if (message.sessionId !== sessionId) return
      if (message.method === 'Runtime.exceptionThrown') {
        this.errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text)
      } else if (message.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(message.params.type)) {
        this.errors.push(`console.${message.params.type}: ${message.params.args.map((arg) => arg.value ?? arg.description).join(' ')}`)
      } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
        this.errors.push(`${message.params.entry.source}: ${message.params.entry.text} ${message.params.entry.url ?? ''}`)
      }
    })
  }
  send(method, params) {
    return this.cdp.send(method, params, this.sessionId)
  }
  async init() {
    await this.send('Runtime.enable')
    await this.send('Page.enable')
    await this.send('Log.enable')
  }
  async eval(expression) {
    const result = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })
    if (result.exceptionDetails) throw new Error(`eval failed: ${result.exceptionDetails.exception?.description ?? expression}`)
    return result.result.value
  }
  async waitFor(expression, what, timeout = 8000) {
    const end = Date.now() + timeout
    while (Date.now() < end) {
      if (await this.eval(expression).catch(() => false)) return
      await sleep(80)
    }
    // Where the page was, to tell a slow page from a wrong one
    const where = await this.eval(`location.hash + ': ' + (document.querySelector('main') ?? document.body).innerText.replace(/\\s+/g, ' ').slice(0, 160)`).catch(() => '')
    throw new Error(`timed out waiting for ${what} (${where})`)
  }
  async goto(path) {
    await this.send('Page.navigate', { url: `${BASE}#/${path}` })
    await this.waitFor(`document.readyState === 'complete' && !!document.querySelector('h1')`, `a heading on #/${path}`)
    await sleep(150)
  }
  /** Reloads the app (to read what a check put in localStorage) and waits for the new page. */
  async reload() {
    await this.eval('window.__beforeReload = true')
    await this.send('Page.reload')
    await this.waitFor(`!window.__beforeReload && document.readyState === 'complete' && !!document.querySelector('h1')`, 'the reloaded page')
    await sleep(150)
  }
  text() {
    return this.eval('document.body.innerText')
  }
  /** Clicks the first button or link whose text includes `label`. */
  async click(label, selector = 'button, a') {
    const clicked = await this.eval(`(() => {
      const element = [...document.querySelectorAll(${JSON.stringify(selector)})]
        .find((el) => el.innerText.replace(/\\s+/g, ' ').includes(${JSON.stringify(label)}) && !el.disabled)
      if (!element) return false
      element.click()
      return true
    })()`)
    if (!clicked) throw new Error(`nothing to click with "${label}"`)
    await sleep(120)
  }
  /** A key press seen by the app's window listeners (they don't check event.isTrusted). */
  async key(key) {
    await this.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)}, bubbles: true }))`)
    await sleep(100)
  }
  /** A real key press (Tab, Enter, Space or a digit), sent to whatever has the focus. */
  async press(key, { shift = false } = {}) {
    const [code, keyCode, text] = KEYS[key]
    const base = { key, code, windowsVirtualKeyCode: keyCode, nativeVirtualKeyCode: keyCode, modifiers: shift ? 8 : 0 }
    await this.send('Input.dispatchKeyEvent', { type: text ? 'keyDown' : 'rawKeyDown', ...base, ...(text ? { text, unmodifiedText: text } : {}) })
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', ...base })
    await sleep(120)
  }
  /** What has the focus: "body" when nothing does. */
  focused() {
    return this.eval(`(() => {
      const element = document.activeElement
      if (!element || element === document.body || element === document.documentElement) return 'body'
      return element.tagName.toLowerCase() + ' "' + element.innerText.replace(/\\s+/g, ' ').trim().slice(0, 40) + '"'
    })()`)
  }
  /** Fails when the focus has fallen back to the page. */
  async expectFocus(after) {
    const focus = await this.focused()
    expect(focus !== 'body', `the focus fell back to the page after ${after}`)
  }
  /** Types into the focused (or first) text input like a user would. */
  async type(text) {
    await this.eval(`(document.activeElement?.tagName === 'INPUT' ? document.activeElement : document.querySelector('input:not([type=checkbox])'))?.focus()`)
    await this.send('Input.insertText', { text })
    await sleep(80)
  }
  /** Replaces what the sentence box holds, like a user selecting it all and typing. */
  async fill(text) {
    await this.eval(`(() => { const box = document.querySelector('form textarea'); box.focus(); box.select() })()`)
    await this.send('Input.insertText', { text })
    await sleep(80)
  }
  /** Taps word tiles in this order (each the first tile left with that text). */
  async tapTiles(tiles) {
    for (const tile of tiles) {
      const tapped = await this.eval(`(() => {
        const button = [...document.querySelectorAll('[aria-label="Words"] button')].find((b) => b.innerText.trim() === ${JSON.stringify(tile.trim())})
        button?.click()
        return !!button
      })()`)
      if (!tapped) throw new Error(`no tile "${tile}" left`)
      await sleep(40)
    }
  }
  async viewport(width, height, mobile = false) {
    await this.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: mobile ? 2 : 1, mobile })
  }
  async shot(name) {
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' })
    writeFileSync(join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'))
  }
}

async function waitForDebugger() {
  const end = Date.now() + 15000
  while (Date.now() < end) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/version`)
      return (await response.json()).webSocketDebuggerUrl
    } catch {
      await sleep(150)
    }
  }
  throw new Error('Chrome did not start')
}

// ---------- the checks ----------

const results = []
async function check(name, run) {
  try {
    await run()
    results.push({ name, ok: true })
    console.log(`  ok    ${name}`)
  } catch (error) {
    results.push({ name, ok: false })
    console.log(`  FAIL  ${name}: ${error.message}`)
  }
}

function expect(condition, message) {
  if (!condition) throw new Error(message)
}

const KEYS = { Tab: ['Tab', 9], Enter: ['Enter', 13, '\r'], ' ': ['Space', 32, ' '], 3: ['Digit3', 51, '3'] }

const MENU_BUTTON = 'button[aria-label="Grammar menu"]'

async function openMenu(page) {
  await page.waitFor(`!!document.querySelector('${MENU_BUTTON}')`, 'the menu button')
  await page.eval(`(() => { const button = document.querySelector('${MENU_BUTTON}'); button.focus(); button.click() })()`)
  await page.waitFor(`!!document.querySelector('dialog[open]')`, 'the menu')
  await sleep(300) // it slides in
}

const waitForHeading = (page, heading) =>
  page.waitFor(`document.querySelector('main h1')?.innerText === ${JSON.stringify(heading)}`, `the heading "${heading}"`)

/** Nothing wider than the screen. */
async function expectNoSideScroll(page, width, where) {
  const scrollWidth = await page.eval('document.documentElement.scrollWidth')
  expect(scrollWidth <= width, `${where} is ${scrollWidth}px wide on a ${width}px screen`)
}

/** In-app navigation: waits until the page has changed and stopped changing, and nothing is loading. */
async function visit(page, route) {
  await page.eval(`(() => {
    window.__changed = 0
    window.__observer?.disconnect()
    window.__observer = new MutationObserver(() => { window.__changed = Date.now() })
    window.__observer.observe(document.body, { subtree: true, childList: true, characterData: true })
    location.hash = ${JSON.stringify(`#/${route}`)}
  })()`)
  // A link to the page already shown changes nothing, so a timeout here is not an error.
  await page.waitFor(`window.__changed > 0 && Date.now() - window.__changed > 150 && !document.querySelector('[role=status]')`, `#/${route}`, 4000).catch(() => {})
}

/** --all: every page the app links to, found by following its links from Home. Returns the problems. */
async function crawlLinks(page) {
  const problems = []
  for (const [width, height, mobile] of [[390, 844, true], [1280, 900, false]]) {
    await page.viewport(width, height, mobile)
    await page.goto('')
    const seen = new Set([''])
    const queue = ['']
    while (queue.length > 0) {
      const route = queue.shift()
      await visit(page, route)
      const found = await page.eval(`({
        heading: document.querySelector('main h1')?.innerText ?? '',
        wide: document.documentElement.scrollWidth > ${width},
        star: /\\*/.test(document.querySelector('main')?.innerText ?? ''),
        links: [...document.querySelectorAll('a[href^="#/"]')].map((a) => a.getAttribute('href').slice(2)),
      })`)
      const where = `#/${route} (${width}px)`
      if (!found.heading || /^(Page not found|Something went wrong)$/.test(found.heading)) problems.push(`${where}: "${found.heading}"`)
      if (found.wide) problems.push(`${where}: wider than the screen`)
      if (found.star) problems.push(`${where}: a stray * mark`)
      for (const link of found.links) {
        if (!seen.has(link)) {
          seen.add(link)
          queue.push(link)
        }
      }
    }
    console.log(`        ${seen.size} pages at ${width}px`)
  }
  await page.viewport(1280, 900)
  return problems
}

/** Real mouse clicks in the middle of an element: [1, 2] is a double click, [2] its second click alone. */
async function clickAt(page, element, counts = [1]) {
  const { x, y } = await page.eval(`(() => {
    const element = ${element}
    element.scrollIntoView({ block: 'center' })
    const box = element.getBoundingClientRect()
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })()`)
  for (const clickCount of counts) {
    await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount })
    await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount })
  }
  await sleep(200)
}

/** Answers quiz questions until the results show. Gets the first one wrong on purpose. */
async function finishQuiz(page, { wrongFirst = true, checkFocus = false } = {}) {
  let answered = 0
  for (let guard = 0; guard < 80; guard++) {
    // After each answer, Continue and the results, something must have the focus.
    if (checkFocus) await page.expectFocus(`quiz step ${guard}`)
    const text = await page.text()
    if (text.includes('Right on the first try')) return answered
    const state = await page.eval(`({
      answer: window.__quizAnswer,
      tiles: window.__quizTiles,
      hasInput: !!document.querySelector('form input:not([readonly])'),
      hasBox: !!document.querySelector('form textarea:not([readonly])'),
      hasTiles: !!document.querySelector('[aria-label="Words"] button'),
      canContinue: [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Continue'),
      asked: /Was it just a typo\\?|Is yours right too\\?/.test(document.body.innerText),
    })`)
    if (state.answer === undefined && !state.asked && !state.canContinue) {
      throw new Error('no quiz answer to read: window.__quizAnswer is set only by the dev server, so quiz checks cannot run against a built site')
    }
    if (state.asked) await page.click('Count it wrong')
    else if (state.canContinue) {
      await page.eval(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Continue').click()`)
      await sleep(120)
    }
    else if (state.hasInput) {
      const wrong = wrongFirst && answered === 0
      await page.type(wrong ? 'zzzz' : String(state.answer).replace(/\s*\([^)]*\)\s*$/, ''))
      await page.click('Check')
      answered++
    } else if (state.hasBox) {
      await page.fill(wrongFirst && answered === 0 ? 'zzzz' : state.answer)
      await page.click('Check')
      answered++
    } else if (state.hasTiles) {
      // Wrong: the tiles as they are shown, which is never the answer.
      const shown = await page.eval(`[...document.querySelectorAll('[aria-label="Words"] button')].map((b) => b.innerText)`)
      await page.tapTiles(wrongFirst && answered === 0 ? shown : state.tiles)
      await page.click('Check')
      answered++
    } else {
      const wrong = wrongFirst && answered === 0
      const options = await page.eval(`[...document.querySelectorAll('ul button')].map((b) => b.innerText.replace(/^\\d\\s*/, '').trim())`)
      const pick = wrong ? options.find((option) => option !== state.answer) : state.answer
      // By position: "ai reçu" is also part of "aurai reçu".
      await page.eval(`document.querySelectorAll('ul button')[${options.indexOf(pick)}].click()`)
      await sleep(120)
      answered++
    }
    await sleep(60)
  }
  throw new Error('the quiz never finished')
}

async function main() {
  mkdirSync(SHOTS, { recursive: true })
  const profile = mkdtempSync(join(tmpdir(), 'lt-chrome-'))
  const chrome = spawn(findChrome(), [
    '--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--mute-audio', 'about:blank',
  ], { stdio: 'ignore' })

  try {
    const socket = new WebSocket(await waitForDebugger())
    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve)
      socket.addEventListener('error', reject)
    })
    const cdp = new Cdp(socket)
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true })
    const page = new Page(cdp, sessionId)
    await page.init()
    await page.viewport(1280, 900)

    console.log(`Checking ${BASE}`)
    const routes = ['', 'general', 'general/2', 'levels', 'levels/a1', 'study', 'quiz', 'review', 'review?tricky=1', 'settings', 'credits', 'general/99', 'nope',
      'grammar', 'grammar/tenses/present', 'grammar/tenses/gerondif', 'grammar/groups/1', 'grammar/groups/2', 'grammar/groups/3',
      'grammar/verbs', 'grammar/verbs/recevoir', 'grammar/verbs/s-asseoir', 'grammar/guides/etre-ou-avoir', 'grammar/guides/phrases-avec-si',
      'grammar/topics/prepositions', 'grammar/topics/pronouns', 'grammar/practice', 'grammar/practice?tense=present', 'grammar/nope',
      'grammar/drills', 'grammar/drills/passe-compose-imparfait', 'grammar/drills/mixed-c1',
      'grammar/exercises', 'grammar/exercises/mixed', 'grammar/exercises/prepositions/translate',
      'grammar/exercises/prepositions/verbs-with-a-de/fix', 'grammar/exercises/prepositions/verbs-with-a-de/listen',
      'grammar/exercises/nope/translate', 'grammar/exercises/prepositions/nope', 'grammar/exercises/prepositions/nope/translate']
    await check('every route renders a heading', async () => {
      for (const route of routes) {
        await page.goto(route)
        const heading = await page.eval(`document.querySelector('h1')?.innerText`)
        expect(heading, `no heading on #/${route}`)
      }
      await page.goto('')
      await page.shot('home-desktop')
    })

    await check('unknown exercise addresses show "Page not found" ("mixed" only at /grammar/exercises/mixed)', async () => {
      for (const route of ['grammar/exercises/nope/translate', 'grammar/exercises/prepositions/nope', 'grammar/exercises/prepositions/nope/translate',
        'grammar/exercises/prepositions/mixed', 'grammar/exercises/nope/mixed', 'grammar/exercises/prepositions/verbs-with-a-de/mixed']) {
        await page.goto(route)
        await page.waitFor(`document.querySelector('main h1')?.innerText === 'Page not found'`, `"Page not found" on #/${route}`)
      }
    })

    if (ALL) {
      await check('--all: every page the app links to, on a phone and a desktop', async () => {
        const problems = await crawlLinks(page)
        expect(problems.length === 0, `\n    ${problems.slice(0, 12).join('\n    ')}${problems.length > 12 ? `\n    and ${problems.length - 12} more` : ''}`)
      })
    }

    if (SMOKE) {
      await check('no errors in the console', async () => {
        expect(page.errors.length === 0, `\n    ${page.errors.slice(0, 8).join('\n    ')}`)
      })
      socket.close()
      return
    }

    // A section that has words (while the word list is being written, not all do).
    const section = await page.eval(`fetch('data/fr/words/list.json').then((r) => r.json()).then((words) => Math.ceil(words[0].rank / 500))`)

    await check(`a study round in section ${section}: list, flashcards, quiz, results`, async () => {
      await page.goto(`general/${section}`)
      await page.shot('section-desktop')
      await page.click('Learn next 10')
      await page.waitFor(`document.body.innerText.includes('Start flashcards')`, 'the study list')
      await page.shot('study-list')
      await page.click('Start flashcards')
      for (let card = 0; card < 30; card++) {
        const text = await page.text()
        if (!text.includes('Show the answer') && !text.includes('Again')) break
        if (text.includes('Show the answer')) await page.key(' ')
        if (card === 0) await page.shot('flashcard-back')
        await page.key(card === 0 ? '1' : '3') // Again on the first card, then Good
        await page.expectFocus(`grading card ${card + 1}`)
      }
      await page.waitFor(`document.body.innerText.includes('Question 1 of')`, 'the quiz')
      await page.shot('quiz-question')
      const answered = await finishQuiz(page, { checkFocus: true })
      expect(answered >= 10, `only ${answered} answers`)
      await page.shot('quiz-results')
    })

    await check('home shows the 10 learned words', async () => {
      await page.goto('')
      const text = await page.text()
      expect(/Words learned\s*10/.test(text), 'expected "Words learned 10"')
      expect(text.includes('10 of 10 new words'), 'expected the daily goal to be met')
    })

    await check('quick sort, "I already know these" and the Learnt toggle', async () => {
      await page.goto(`general/${section}`)
      await page.click('Quick sort')
      await page.key('ArrowRight')
      await page.key('ArrowLeft')
      await page.key('ArrowRight')
      await page.key('Backspace')
      await page.click('Finish')
      let text = await page.text()
      expect(/Already known\s*1\b/.test(text), 'expected 1 known word after quick sort')
      let focus = await page.focused()
      expect(focus.includes('Quick sort'), `after quick sort the focus is on ${focus}, not its button`)
      await page.click('I already know these')
      await page.eval(`document.querySelectorAll('input[type=checkbox]')[12].click()`)
      await page.click('as known')
      await page.click('Done')
      text = await page.text()
      expect(/Already known\s*2\b/.test(text), 'expected 2 known words')
      focus = await page.focused()
      expect(focus.includes('I already know these'), `after ticking words the focus is on ${focus}, not the button that started it`)
      // The "Learnt / Not known" toggle on one row: green when learnt, and back; a screen reader hears it.
      const toggle = (label) => page.eval(`[...document.querySelectorAll('main li button')].find((b) => b.innerText.startsWith(${JSON.stringify(label)})).click()`)
      await toggle('Not known')
      await sleep(150)
      text = await page.text()
      expect(/Already known\s*3\b/.test(text), 'expected 3 known words after the Learnt toggle')
      expect(await page.eval(`document.querySelectorAll('li.bg-good\\\\/15').length >= 3`), 'expected the learnt rows to be green')
      expect(await page.eval(`[...document.querySelectorAll('[aria-live]')].some((e) => /marked as learnt/.test(e.textContent))`), 'the toggle is not announced')
      await toggle('Learnt')
      await sleep(150)
      expect(/Already known\s*2\b/.test(await page.text()), 'expected 2 known words after toggling back')
      await page.click('Phrases')
      expect((await page.text()).includes('Search phrases'), 'the Phrases tab')
    })

    await check('section quiz (practice)', async () => {
      await page.goto(`quiz?section=general-${section}`)
      await page.waitFor(`document.body.innerText.includes('Question 1 of')`, 'the quiz')
      await finishQuiz(page, { wrongFirst: false })
    })

    await check('review and settings pages', async () => {
      await page.goto('review')
      expect((await page.text()).includes('Daily review'), 'review heading')
      await page.goto('settings')
      await page.shot('settings')
    })

    await check('phone layout', async () => {
      await page.viewport(390, 844, true)
      await page.goto('')
      await page.shot('home-phone')
      await page.goto(`general/${section}`)
      await page.shot('section-phone')
      await page.goto(`study?section=general-${section}`)
      await page.click('Start flashcards')
      await page.key(' ')
      await page.shot('flashcard-phone')
      await page.viewport(1280, 900)
    })

    await check('grammar menu: choose a tense, Escape, focus returns', async () => {
      await page.goto('grammar')
      await waitForHeading(page, 'Grammar')
      await page.shot('grammar-home')
      await openMenu(page)
      await page.shot('grammar-menu')
      await page.click('Futur simple', 'dialog a')
      await waitForHeading(page, 'Futur simple')
      await page.waitFor(`!document.querySelector('dialog')`, 'the menu to close')
      await openMenu(page)
      const current = await page.eval(`document.querySelector('dialog [aria-current="page"]')?.innerText`)
      expect(current?.includes('Futur simple'), 'the current page is highlighted')
      await page.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 })
      await page.waitFor(`!document.querySelector('dialog')`, 'Escape to close the menu')
      const focused = await page.eval(`document.activeElement?.getAttribute('aria-label')`)
      expect(focused === 'Grammar menu', `focus is on "${focused}", not the menu button`)
    })

    await check('tense and verb pages show conjugation tables', async () => {
      await page.goto('grammar/tenses/passe-compose')
      await waitForHeading(page, 'Passé composé')
      await page.waitFor(`document.querySelectorAll('[data-conjugation] tbody tr').length >= 6`, 'a conjugation table')
      await page.click('aller', 'button[aria-pressed]')
      expect((await page.text()).includes('elle est allée'), 'the agreement of aller')
      await page.shot('grammar-tense')
      await page.goto('grammar/verbs/recevoir')
      await waitForHeading(page, 'recevoir')
      expect((await page.text()).includes('je reçois'), 'recevoir in the présent')
      await page.shot('grammar-verb')
    })

    await check('a lesson and its quick practice', async () => {
      await page.goto('grammar/topics/prepositions')
      await waitForHeading(page, 'Prepositions')
      await page.waitFor(`!!document.querySelector('main ol a')`, 'the lessons')
      await page.eval(`document.querySelector('main ol a').click()`)
      await page.waitFor(`document.body.innerText.includes('Question 1 of 8')`, 'the quick practice')
      await page.shot('grammar-lesson')
      for (let question = 0; question < 8; question++) {
        if (await page.eval(`!!document.querySelector('[data-lesson-quiz] input')`)) {
          await page.eval(`document.querySelector('[data-lesson-quiz] input').focus()`)
          await page.type('zzzz')
          await page.click('Check')
        } else {
          await page.eval(`document.querySelector('[data-lesson-quiz] ul button').click()`)
          await sleep(120)
        }
        await page.click(question === 7 ? 'See your score' : 'Next question')
      }
      expect(/You got \d of 8/.test(await page.text()), 'the score')
      const saved = await page.eval(`Object.keys(JSON.parse(localStorage.getItem('language-trainer')).progress).filter((id) => id.startsWith('fr:lesson:')).length`)
      expect(saved === 8, `${saved} lesson questions scheduled, not 8`)
    })

    await check('finish one practice quiz', async () => {
      await page.goto('grammar/practice')
      await waitForHeading(page, 'Conjugation practice')
      await page.shot('practice-choices')
      await page.click('Start')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 15')`, 'the quiz')
      await page.shot('practice-question')
      const answered = await finishQuiz(page)
      expect(answered >= 15, `only ${answered} answers`)
      expect(/conjugations to look at again \(1\)/i.test(await page.text()), 'the missed conjugation')
      await page.shot('practice-results')
      const saved = await page.eval(`Object.keys(JSON.parse(localStorage.getItem('language-trainer')).progress).filter((id) => id.startsWith('fr:conj:')).length`)
      expect(saved === 10, `${saved} conjugations scheduled, not 10`)
    })

    await check('daily review asks due conjugations', async () => {
      await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        for (const [id, item] of Object.entries(data.progress)) {
          if (id.startsWith('fr:conj:')) Object.assign(item, { due: '2020-01-01', lastReviewed: '2019-12-31' })
        }
        localStorage.setItem('language-trainer', JSON.stringify(data))
      })()`)
      await page.reload()
      await page.goto('review')
      await waitForHeading(page, 'Daily review')
      const summary = await page.text()
      expect(summary.includes('10 conjugations are due'), `the count of due conjugations: ${summary.slice(0, 300)}`)
      await page.click('Start the review')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the review')
      await finishQuiz(page, { wrongFirst: false })
    })

    await check('a "tense in context" session to the end', async () => {
      await page.goto('grammar/guides/passe-compose-ou-imparfait')
      await page.waitFor(`document.body.innerText.includes('Practise in context')`, 'the link on the guide')
      await page.click('Practise in context')
      await waitForHeading(page, 'Passé composé or imparfait?')
      await page.waitFor(`document.body.innerText.includes('20 new')`, 'the set')
      await page.click('Start', 'main button')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the session')
      await page.shot('drill-question')
      const answered = await finishQuiz(page)
      expect(answered >= 10, `only ${answered} answers`)
      expect(/grammar to look at again \(1\)/i.test(await page.text()), 'the missed sentence')
      await page.shot('drill-results')
      const saved = await page.eval(`Object.keys(JSON.parse(localStorage.getItem('language-trainer')).progress).filter((id) => id.startsWith('fr:drill:')).length`)
      expect(saved === 10, `${saved} sentences scheduled, not 10`)
    })

    await check('daily review counts and asks due lesson questions and sentences', async () => {
      await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        for (const [id, item] of Object.entries(data.progress)) {
          const grammar = id.startsWith('fr:lesson:') || id.startsWith('fr:drill:')
          Object.assign(item, grammar ? { due: '2020-01-01', lastReviewed: '2019-12-31' } : item.due && { due: '2099-01-01' })
        }
        localStorage.setItem('language-trainer', JSON.stringify(data))
      })()`)
      await page.reload()
      await page.goto('grammar')
      await page.waitFor(`/Review grammar\\s*18 due/.test(document.body.innerText)`, 'the grammar items due on the Grammar home')
      await page.goto('review')
      await page.waitFor(`document.body.innerText.includes('10 grammar questions are due')`, 'the count of grammar questions')
      expect((await page.text()).includes('8 grammar questions more wait'), 'the cap message')
      await page.click('Start the review')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the review')
      await page.shot('review-grammar')
      await finishQuiz(page, { wrongFirst: false })
    })

    // ---------- The exercises: chosen from the content, so the checks follow what is written ----------
    const exerciseLesson = await page.eval(`Promise.all([fetch('data/fr/exercises.json'), fetch('data/fr/grammar.json')])
      .then(async ([a, b]) => [a.ok && a.headers.get('content-type')?.includes('json') ? await a.json() : [], await b.json()])
      .then(([exercises, topics]) => {
        // A topic whose new translations are all built from tiles (a sentence of one or two words is typed)
        const tiled = (topic) => topic.lessons.every((lesson) => lesson.translate.every((item) => item.fr.split(/\\s+/).filter((word) => /[\\p{L}\\p{N}]/u.test(word)).length >= 3))
        for (const topic of exercises.filter(tiled)) for (const lesson of topic.lessons) {
          const title = topics.find((t) => t.slug === topic.topic)?.lessons.find((l) => l.slug === lesson.lesson)?.title
          if (title && lesson.translate.length >= 10 && lesson.fix.length >= 10) return { topic: topic.topic, lesson: lesson.lesson, title }
        }
        return null
      })`)
    const skipped = () => console.log('        (no exercises written yet: skipped)')
    const exerciseRoute = (kind) => `grammar/exercises/${exerciseLesson.topic}/${exerciseLesson.lesson}/${kind}`
    const lessonTranslations = () => `fr:ex:${exerciseLesson.topic}:${exerciseLesson.lesson}:t`
    const savedIds = (prefix) =>
      page.eval(`Object.keys(JSON.parse(localStorage.getItem('language-trainer')).progress).filter((id) => id.startsWith(${JSON.stringify(prefix)}))`)
    const hasFrenchVoice = () => page.eval(`speechSynthesis.getVoices().some((voice) => voice.lang.toLowerCase().startsWith('fr'))`)
    const moreLink = (label) => `[...document.querySelectorAll('main a')].some((a) => a.innerText.startsWith(${JSON.stringify(label)}))`

    await check('exercises: "More practice" on a lesson, then a Translate round of new sentences built from word tiles', async () => {
      if (!exerciseLesson) return skipped()
      await page.goto(`grammar/topics/${exerciseLesson.topic}/${exerciseLesson.lesson}`)
      await page.waitFor(moreLink('Translate'), 'the More practice links')
      const listen = await page.eval(moreLink('Listen and write'))
      const voice = await hasFrenchVoice()
      expect(listen === voice, `"Listen and write" is ${listen ? 'offered' : 'hidden'} with${voice ? '' : 'out'} a French voice`)
      await page.eval(`[...document.querySelectorAll('main h2')].find((h) => /more practice/i.test(h.innerText)).scrollIntoView()`)
      await page.shot('exercises-lesson-card')
      await page.click('Translate', 'main a')
      await waitForHeading(page, `Translate: ${exerciseLesson.title}`)
      await page.click('Start', 'main button')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the round')
      expect(/build the sentence/i.test(await page.text()), 'a new sentence is not built from tiles')
      // A real tap on a tile puts it in the sentence and hands the focus to the next word; tapped again, it goes back.
      await clickAt(page, `document.querySelector('[aria-label="Words"] button')`)
      expect(await page.eval(`document.querySelectorAll('[aria-label="Your sentence"] button').length === 1`), 'the tapped tile is not in the sentence')
      await page.expectFocus('placing a tile')
      await page.eval(`document.querySelector('[aria-label="Your sentence"] button').click()`)
      await sleep(80)
      expect(await page.eval(`document.querySelectorAll('[aria-label="Your sentence"] button').length === 0`), 'the tile did not go back')
      await page.expectFocus('taking a tile back')
      await page.click('Check')
      expect((await page.text()).includes('Use every word'), 'Check with words left says nothing')
      await page.tapTiles(await page.eval('window.__quizTiles'))
      await page.shot('exercise-tiles')
      expect((await page.focused()).includes('Check'), `after the last tile the focus is on ${await page.focused()}, not Check`)
      await page.click('Check')
      await page.waitFor(`!!document.querySelector('main [data-feedback]')`, 'the feedback')
      expect((await page.text()).includes('Correct'), 'the tiles in order are not correct')
      await page.expectFocus('checking the tiles')
      await page.click('Continue')
      const answered = await finishQuiz(page, { checkFocus: true })
      expect(answered >= 9, `only ${answered + 1} answers`)
      expect(/grammar to look at again \(1\)/i.test(await page.text()), 'the missed sentence')
      await page.shot('exercise-results')
      const saved = await savedIds(lessonTranslations())
      expect(saved.length === 10, `${saved.length} sentences scheduled, not 10`)
    })

    await check('exercises: a "Fix the mistake" round, the box starting with the wrong sentence', async () => {
      if (!exerciseLesson) return skipped()
      await page.goto(exerciseRoute('fix'))
      await waitForHeading(page, `Fix the mistake: ${exerciseLesson.title}`)
      await page.click('Start', 'main button')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the round')
      const { box, prompt, focused } = await page.eval(`({
        box: document.querySelector('form textarea').value,
        prompt: document.querySelector('main p[tabindex="-1"]').innerText,
        focused: document.activeElement === document.querySelector('form textarea'),
      })`)
      expect(box.length > 0 && box === prompt, `the box holds "${box}", not the sentence "${prompt}"`)
      expect(focused, 'the box does not have the focus')
      await page.shot('exercise-fix')
      // Sent back as it was, it is simply wrong: nothing to decide.
      await page.click('Check')
      await page.waitFor(`!!document.querySelector('main [data-feedback]')`, 'the feedback')
      const text = await page.text()
      expect(text.includes('the sentence is unchanged') && !text.includes('Mine was right too'), 'an unchanged sentence is not simply wrong')
      expect(await page.eval(`!!document.querySelector('main [data-diff] mark')`), 'the mistake is not marked')
      // A screen reader hears the right sentence too, not only the verdict (the sentence shown is outside the live region).
      await page.waitFor(
        `[...document.querySelectorAll('main [aria-live]')].some((region) => region.innerText.includes(window.__quizAnswer))`,
        'the right sentence in the announcement',
      )
      await page.click('Continue')
      await finishQuiz(page, { wrongFirst: false })
      expect(/grammar to look at again \(1\)/i.test(await page.text()), 'the missed fix')
      expect((await savedIds(`fr:ex:${exerciseLesson.topic}:${exerciseLesson.lesson}:f`)).length === 10, 'not 10 fixes scheduled')
    })

    await check('exercises: a typed Translate round, Enter to check, "Mine was right too" and a gender slip forgiven', async () => {
      if (!exerciseLesson) return skipped()
      // The sentences answered above, due today: now they are typed.
      await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        for (const [id, item] of Object.entries(data.progress)) {
          if (id.startsWith(${JSON.stringify(lessonTranslations())})) Object.assign(item, { status: 'learning', interval: 1, due: '2020-01-01', lastReviewed: '2019-12-31' })
        }
        localStorage.setItem('language-trainer', JSON.stringify(data))
      })()`)
      await page.reload()
      await page.goto(exerciseRoute('translate'))
      await page.waitFor(`/10 due/.test(document.body.innerText)`, 'the due sentences')
      await page.click('Start', 'main button')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the round')
      // Determiners whose gender can be swapped (not le or la, which can be pronouns)
      const swap = { une: 'un', un: 'une', sa: 'son', son: 'sa', ma: 'mon', mon: 'ma', du: 'de la', au: 'à la' }
      let compared = false
      let forgiven = false
      for (let question = 0; question < 10; question++) {
        expect(await page.eval(`!!document.querySelector('form textarea') && !document.querySelector('[aria-label="Words"]')`), `question ${question + 1} is not typed`)
        const answer = await page.eval('window.__quizAnswer')
        const found = forgiven ? null : /(^|\s)(une|un|sa|son|ma|mon|du|au) /i.exec(answer)
        const typed = found
          ? `${answer.slice(0, found.index)}${found[1]}${swap[found[2].toLowerCase()]} ${answer.slice(found.index + found[0].length)}`
          : compared
            ? answer
            : answer.replace(/\s*[\p{L}\p{N}'’-]+[^\p{L}\p{N}]*$/u, '') // one word short: not an accepted answer
        await page.fill(typed)
        await page.press('Enter')
        await page.waitFor(`!!document.querySelector('main [data-feedback]')`, 'Enter to check')
        if (found) {
          const text = await page.text()
          expect(text.includes('Right!') && text.includes('The model answer says'), `the gender slip in "${typed}" was not forgiven`)
          forgiven = true
          await page.shot('exercise-gender-note')
        } else if (!compared) {
          await page.waitFor(`document.body.innerText.includes('Is yours right too?')`, 'the comparison')
          expect(await page.eval(`document.querySelectorAll('main [data-diff] mark').length > 0`), 'no word is marked in the comparison')
          await page.shot('exercise-compare')
          await page.click('Mine was right too')
          compared = true
        }
        await page.expectFocus(`answering question ${question + 1}`)
        await page.click('Continue')
      }
      expect(compared, 'the comparison never showed')
      await page.waitFor(`document.body.innerText.includes('Right on the first try')`, 'the results')
      expect(/10\s*\/\s*10/.test(await page.text()), 'the answer marked right by the learner did not count as right')
      // Each was right on the first try, so each moves on in the schedule: none starts over.
      const intervals = await page.eval(`Object.entries(JSON.parse(localStorage.getItem('language-trainer')).progress)
        .filter(([id]) => id.startsWith(${JSON.stringify(lessonTranslations())})).map(([, item]) => item.interval)`)
      expect(intervals.length === 10 && intervals.every((interval) => interval === 3), `intervals after the round: ${intervals.join(', ')}`)
      if (!forgiven) console.log('        (no determiner to swap in this round: the gender note was not seen)')
    })

    await check('exercises: "Listen and write" is hidden without a French voice, and with one it is practice only', async () => {
      if (!exerciseLesson) return skipped()
      if (!(await hasFrenchVoice())) {
        await page.goto(exerciseRoute('listen'))
        await page.waitFor(`document.body.innerText.includes('no French voice')`, 'the page to say there is no voice')
      }
      // A French voice that says nothing, for this check only
      const { identifier } = await page.send('Page.addScriptToEvaluateOnNewDocument', {
        source: `(() => {
          const voice = { name: 'Test voice', lang: 'fr-FR', default: false, localService: true, voiceURI: 'test' }
          const installed = speechSynthesis.getVoices.bind(speechSynthesis)
          speechSynthesis.getVoices = () => [...installed(), voice]
          speechSynthesis.speak = (utterance) => { window.__spoken = [...(window.__spoken ?? []), { text: utterance.text, rate: utterance.rate }] }
          Object.defineProperty(SpeechSynthesisUtterance.prototype, 'voice', { configurable: true, get() { return null }, set() {} })
        })()`,
      })
      try {
        await page.reload()
        const before = await page.eval(`localStorage.getItem('language-trainer')`)
        await page.goto(`grammar/topics/${exerciseLesson.topic}/${exerciseLesson.lesson}`)
        await page.waitFor(moreLink('Listen and write'), 'the Listen and write link')
        await page.click('Listen and write', 'main a')
        await waitForHeading(page, `Listen and write: ${exerciseLesson.title}`)
        await page.click('Start', 'main button')
        await page.waitFor(`document.body.innerText.includes('Question 1 of 10')`, 'the round')
        await page.waitFor(`window.__spoken?.at(-1)?.text === window.__quizAnswer`, 'the sentence to be said')
        expect(!(await page.text()).includes(await page.eval('window.__quizAnswer')), 'the sentence to write down is shown')
        await page.click('Again, slowly')
        expect(await page.eval(`window.__spoken.at(-1).rate < 0.9`), 'the slow repeat is not slower')
        await page.shot('exercise-listen')
        await finishQuiz(page)
        expect((await page.eval(`localStorage.getItem('language-trainer')`)) === before, 'a dictation changed the saved progress')
      } finally {
        await page.send('Page.removeScriptToEvaluateOnNewDocument', { identifier })
        await page.reload()
      }
    })

    await check('exercises: the Grammar home, the menu, the Exercises page and a mixed round', async () => {
      if (!exerciseLesson) return skipped()
      await page.goto('grammar')
      expect((await page.text()).includes('Translate, fix and rewrite'), 'the Grammar home has no Exercises entry')
      await openMenu(page)
      await page.click('All topics', 'dialog a')
      await waitForHeading(page, 'Exercises')
      await page.waitFor(`document.body.innerText.includes('Start a mixed round')`, 'the exercises')
      expect(/toward c1/i.test(await page.text()), 'no "Toward C1" heading')
      await page.shot('exercises-page')
      await page.click('Start a mixed round')
      await waitForHeading(page, 'Mixed round')
      await page.click('Start', 'main button')
      await page.waitFor(`/Question 1 of \\d+/.test(document.body.innerText)`, 'the round')
      await finishQuiz(page, { wrongFirst: false })
    })

    await check('daily review asks due exercises, typed, and Home counts them', async () => {
      if (!exerciseLesson) return skipped()
      await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        const mine = Object.keys(data.progress).filter((id) => id.startsWith('fr:ex:')).slice(0, 3)
        for (const [id, item] of Object.entries(data.progress)) if (item.due) item.due = mine.includes(id) ? '2020-01-01' : '2099-01-01'
        // Not answered today either, or answering them again today would change nothing
        for (const id of mine) data.progress[id].lastReviewed = '2019-12-31'
        localStorage.setItem('language-trainer', JSON.stringify(data))
      })()`)
      await page.reload()
      await page.goto('')
      expect(/Review\s*3 due/.test(await page.text()), 'Home does not count the due exercises')
      await page.goto('review')
      await page.waitFor(`document.body.innerText.includes('3 grammar questions are due')`, 'the due exercises in the review')
      await page.click('Start the review')
      await page.waitFor(`document.body.innerText.includes('Question 1 of 3')`, 'the review')
      expect(await page.eval(`!!document.querySelector('form textarea')`), 'an exercise in the review is not typed')
      await page.shot('review-exercise')
      await finishQuiz(page, { wrongFirst: false })
      // Each answered right in the review moves on: none is due any more.
      const stillDue = await page.eval(`Object.entries(JSON.parse(localStorage.getItem('language-trainer')).progress).filter(([, item]) => item.due === '2020-01-01').length`)
      expect(stillDue === 0, `${stillDue} exercises answered in the review are still due`)
    })

    await check('the review goes on without the exercises when their file fails to load', async () => {
      if (!exerciseLesson) return skipped()
      // Two exercises and one other grammar item due, nothing else
      const mine = await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        const ids = Object.keys(data.progress)
        const mine = [...ids.filter((id) => id.startsWith('fr:ex:')).slice(0, 2), ids.find((id) => /^fr:(lesson|drill):/.test(id) && data.progress[id].due)]
        for (const [id, item] of Object.entries(data.progress)) if (item.due) item.due = mine.includes(id) ? '2020-01-01' : '2099-01-01'
        for (const id of mine) data.progress[id].lastReviewed = '2019-12-31'
        localStorage.setItem('language-trainer', JSON.stringify(data))
        return mine
      })()`)
      expect(mine.length === 3 && mine.every(Boolean), `not enough items to set up: ${JSON.stringify(mine)}`)
      // Every request for the exercises fails
      const block = (message) => {
        if (message.sessionId === page.sessionId && message.method === 'Fetch.requestPaused') {
          page.send('Fetch.failRequest', { requestId: message.params.requestId, errorReason: 'Failed' }).catch(() => {})
        }
      }
      page.cdp.listeners.add(block)
      await page.send('Fetch.enable', { patterns: [{ urlPattern: '*exercises.json*' }] })
      try {
        await page.reload()
        await page.goto('review')
        await page.waitFor(`[...document.querySelectorAll('button')].some((b) => b.innerText.includes('Start the review'))`, 'the review with the other grammar item')
        expect(!/could not be loaded/.test(await page.text()), 'the whole grammar is left out when only the exercises fail')
        await page.click('Start the review')
        await page.waitFor(`document.body.innerText.includes('Question 1 of 1')`, 'one question: the grammar item that loaded')
        await finishQuiz(page, { wrongFirst: false })
        // The exercises that could not load keep their progress, still due
        const kept = await page.eval(`(() => {
          const progress = JSON.parse(localStorage.getItem('language-trainer')).progress
          return ${JSON.stringify(mine.slice(0, 2))}.filter((id) => progress[id]?.due === '2020-01-01').length
        })()`)
        expect(kept === 2, `${2 - kept} exercises lost their progress when their file failed to load`)
      } finally {
        await page.send('Fetch.disable')
        page.cdp.listeners.delete(block)
        // The blocked request is logged as an error on purpose
        page.errors = page.errors.filter((error) => !/exercises\.json|ERR_FAILED/.test(error))
      }
    })

    await check('exercises on a phone (390 and 320px): no sideways scrolling with tiles, the box or a comparison', async () => {
      if (!exerciseLesson) return skipped()
      for (const [width, height] of [[390, 844], [320, 640]]) {
        await page.viewport(width, height, true)
        const pages = ['grammar/exercises', `grammar/topics/${exerciseLesson.topic}/${exerciseLesson.lesson}`, `grammar/topics/${exerciseLesson.topic}`, exerciseRoute('rewrite')]
        for (const route of pages) {
          await page.goto(route)
          await page.waitFor(`!document.querySelector('[role=status]')`, `#/${route} to load`)
          await expectNoSideScroll(page, width, `#/${route}`)
        }
        // The topic's round: the other lessons' sentences are new, so built from tiles.
        await page.goto(`grammar/exercises/${exerciseLesson.topic}/translate`)
        await page.click('Start', 'main button')
        await page.waitFor(`!!document.querySelector('[aria-label="Words"] button')`, 'a sentence built from tiles')
        await expectNoSideScroll(page, width, 'word tiles')
        await page.shot(`phone-${width}-exercise-tiles`)
        await page.goto(exerciseRoute('fix'))
        await page.click('Start', 'main button')
        await page.waitFor(`!!document.querySelector('form textarea')`, 'the box')
        await page.fill('Une phrase qui n’a rien à voir avec la question, assez longue pour passer à la ligne sur un téléphone.')
        await expectNoSideScroll(page, width, 'the box')
        const grew = await page.eval(`document.querySelector('form textarea').offsetHeight > 60`)
        expect(grew, 'the box did not grow with a long sentence')
        await page.click('Check')
        await page.waitFor(`document.body.innerText.includes('Is yours right too?')`, 'the comparison')
        await expectNoSideScroll(page, width, 'the comparison')
        await page.shot(`phone-${width}-exercise-compare`)
      }
      await page.viewport(1280, 900)
    })

    await check('grammar on a phone: no sideways scrolling', async () => {
      await page.viewport(390, 844, true)
      const pages = [
        ['grammar', 'Grammar'],
        ['grammar/tenses/subjonctif-plus-que-parfait', 'Subjonctif plus-que-parfait'],
        ['grammar/verbs', 'Top 50 irregular verbs'],
        ['grammar/verbs/s-asseoir', "s'asseoir"],
        ['grammar/groups/1', 'Group 1: infinitive in -er'],
        ['grammar/practice?tenses=present,subjonctif-plus-que-parfait', 'Conjugation practice'],
        ['grammar/drills', 'Tense in context'],
      ]
      for (const [route, heading] of pages) {
        await page.goto(route)
        await waitForHeading(page, heading)
        await expectNoSideScroll(page, 390, `#/${route}`)
        await page.shot(`phone-${route.replace(/\?.*/, '').replaceAll('/', '-')}`)
      }
      await openMenu(page)
      await expectNoSideScroll(page, 390, 'the menu')
      const fits = await page.eval(`(() => {
        const nav = document.querySelector('dialog nav')
        return document.querySelector('dialog').getBoundingClientRect().width <= 390 * 0.86 && nav.scrollWidth <= nav.clientWidth
      })()`)
      expect(fits, 'the menu is wider than 85% of the screen, or scrolls sideways')
      await page.shot('phone-grammar-menu')
      await page.viewport(1280, 900)
    })

    await check('*italic* marks in topic intros, lesson explanations and the review show as italics', async () => {
      // Chosen from the content, so the check follows the written topics.
      const { intro, lesson } = await page.eval(`fetch('data/fr/grammar.json').then((r) => r.json()).then((topics) => ({
        intro: topics.find((topic) => topic.intro.includes('*'))?.slug,
        lesson: topics.flatMap((topic) => topic.lessons.map((lesson) => ({ topic: topic.slug, lesson: lesson.slug, first: lesson.questions[0] })))
          .find(({ first }) => first.type === 'choice' && first.explanation.includes('*')),
      }))`)
      const stray = (selector) => page.eval(`/\\*/.test(document.querySelector(${JSON.stringify(selector)})?.innerText ?? '')`)
      if (intro) {
        await page.goto(`grammar/topics/${intro}`)
        await page.waitFor(`!!document.querySelector('main header em')`, `the italics in the intro of ${intro}`)
        expect(!(await stray('main header')), `a stray * in the intro of ${intro}`)
      }
      if (lesson) {
        await page.goto(`grammar/topics/${lesson.topic}/${lesson.lesson}`)
        await page.waitFor(`document.body.innerText.includes('Question 1 of 8')`, 'the quick practice')
        await page.eval(`document.querySelector('[data-lesson-quiz] ul button').click()`)
        await page.waitFor(`!!document.querySelector('[data-lesson-quiz] [data-feedback] em')`, 'the italics in the explanation')
        expect(!(await stray('[data-lesson-quiz]')), 'a stray * in the explanation')
        // The same question in the Daily Review, alone.
        await page.eval(`(() => {
          const data = JSON.parse(localStorage.getItem('language-trainer'))
          const mine = ${JSON.stringify(`fr:lesson:${lesson.topic}:${lesson.lesson}:`)}
          for (const [id, item] of Object.entries(data.progress)) if (item.due) item.due = id.startsWith(mine) ? '2020-01-01' : '2099-01-01'
          localStorage.setItem('language-trainer', JSON.stringify(data))
        })()`)
        await page.reload()
        await page.goto('review')
        await page.waitFor(`document.body.innerText.includes('1 grammar question is due')`, 'the question in the review')
        await page.click('Start the review')
        await page.waitFor(`document.body.innerText.includes('Question 1 of 1')`, 'the review')
        await page.eval(`[...document.querySelectorAll('main ul button')].find((b) => b.innerText.includes(window.__quizAnswer)).click()`)
        await page.waitFor(`!!document.querySelector('main [data-feedback] em')`, 'the italics in the review feedback')
        expect(!(await stray('main [data-feedback]')), 'a stray * in the review feedback')
      }
    })

    await check('a review cap of 0 leaves that kind out of the due counts', async () => {
      await page.eval(`(() => {
        const data = JSON.parse(localStorage.getItem('language-trainer'))
        const ids = Object.keys(data.progress).filter((id) => data.progress[id].due)
        const kinds = [ids.find((id) => !/^fr:(conj|lesson|drill):/.test(id)), ids.find((id) => id.startsWith('fr:conj:')), ids.find((id) => id.startsWith('fr:lesson:'))]
        for (const id of ids) data.progress[id].due = kinds.includes(id) ? '2020-01-01' : '2099-01-01'
        Object.assign(data.settings, { conjugationReviewCap: 0, grammarReviewCap: 0 })
        localStorage.setItem('language-trainer', JSON.stringify(data))
      })()`)
      await page.reload()
      await page.goto('')
      const home = await page.text()
      expect(/Review\s*1 due/.test(home), `Home counts conjugations and grammar questions that the review leaves out: ${home.slice(0, 300)}`)
      await page.goto('review')
      await page.waitFor(`document.body.innerText.includes('1 word is due')`, 'one due word in the review')
      expect(!(await page.text()).includes('cap is 0'), 'the review says turned-off items "wait for tomorrow"')
      await page.goto('grammar')
      await waitForHeading(page, 'Grammar')
      expect(!(await page.text()).includes('Review grammar'), 'the grammar home offers a review with no grammar questions')
    })

    await check('settings: a double click on "Delete all progress" deletes nothing', async () => {
      await page.goto('settings')
      const count = () => page.eval(`Object.keys(JSON.parse(localStorage.getItem('language-trainer')).progress).length`)
      const before = await count()
      await clickAt(page, `[...document.querySelectorAll('main button')].find((b) => b.innerText.includes('Delete all progress'))`, [1, 2])
      await sleep(300) // a deletion would be saved just after the next frame
      expect(before > 0 && (await count()) === before, 'the double click deleted the progress')
      expect((await page.text()).includes('Click again to delete everything'), 'the button still asks for a second click')
    })

    await check('the second click of a double click never answers or grades', async () => {
      // As when the button double-clicked (Next question, Continue, Show the answer) gives way to answers.
      const lesson = await page.eval(`fetch('data/fr/grammar.json').then((r) => r.json()).then((topics) => topics
        .flatMap((topic) => topic.lessons.map((lesson) => ({ path: topic.slug + '/' + lesson.slug, first: lesson.questions[0] })))
        .find(({ first }) => first.type === 'choice').path)`)
      await page.goto(`grammar/topics/${lesson}`)
      await page.waitFor(`document.body.innerText.includes('Question 1 of 8')`, 'the quick practice')
      await clickAt(page, `document.querySelector('[data-lesson-quiz] ul button')`, [2])
      expect(!(await page.eval(`!!document.querySelector('[data-lesson-quiz] [data-feedback]')`)), 'it answered a lesson question')
      await page.goto('grammar/drills/passe-compose-imparfait')
      await page.click('Start', 'main button')
      await page.waitFor(`/which form fits/i.test(document.body.innerText)`, 'a new sentence')
      await clickAt(page, `document.querySelector('main ul button')`, [2])
      expect(!(await page.eval(`!!document.querySelector('main [data-feedback]')`)), 'it answered a quiz question')
      await page.goto(`study?section=general-${section}`)
      await page.click('Start flashcards')
      await page.key(' ')
      await clickAt(page, `[...document.querySelectorAll('main button')].find((b) => b.innerText.includes('Good'))`, [2])
      expect((await page.text()).includes('Card 1 of'), 'it graded a flashcard')
    })

    await check('keyboard: hidden card side, Space on a grade, a new page and the lesson score keep the focus', async () => {
      await page.goto('') // the last check left this study page open: going there again would change nothing
      await page.goto(`study?section=general-${section}`)
      await page.click('Start flashcards')
      await page.expectFocus('starting the flashcards')
      // The back of the card is hidden: Tab must never land on it.
      const intoHidden = `!!document.activeElement?.closest('.flip-face[aria-hidden="true"]')`
      for (let tab = 0; tab < 6; tab++) {
        await page.press('Tab')
        expect(!(await page.eval(intoHidden)), `Tab ${tab + 1} reached the hidden side of the card`)
      }
      await page.eval(`document.activeElement.blur()`)
      await page.key(' ')
      expect(await page.eval(`!!document.querySelector('.flip-card-inner.is-flipped')`), 'Space did not turn the card')
      await page.expectFocus('turning the card')
      for (let tab = 0; tab < 4; tab++) {
        await page.press('Tab')
        expect(!(await page.eval(intoHidden)), `Tab ${tab + 1} reached the hidden front of the card`)
      }
      // Space on a focused grade button grades (it used to turn the card back).
      const card = () => page.eval(`document.body.innerText.match(/Card (\\d+) of/)?.[1]`)
      const before = await card()
      await page.eval(`[...document.querySelectorAll('main button')].find((b) => b.innerText.includes('Good')).focus()`)
      await page.press(' ')
      expect((await card()) !== before, 'Space on "Good" did not grade the card')
      expect(!(await page.eval(`!!document.querySelector('.flip-card-inner.is-flipped')`)), 'the next card shows its back')
      await page.expectFocus('grading with Space')
      // Following a link gives the new page's heading the focus.
      await page.click('Grammar', 'header a')
      await waitForHeading(page, 'Grammar')
      await page.waitFor(`document.activeElement === document.querySelector('main h1')`, 'the focus on the new heading')
      // The lesson score takes the focus when the last question is gone.
      const lesson = await page.eval(`fetch('data/fr/grammar.json').then((r) => r.json()).then((topics) => topics[0].slug + '/' + topics[0].lessons[0].slug)`)
      await page.goto(`grammar/topics/${lesson}`)
      await page.waitFor(`document.body.innerText.includes('Question 1 of 8')`, 'the quick practice')
      for (let question = 0; question < 8; question++) {
        if (await page.eval(`!!document.querySelector('[data-lesson-quiz] input')`)) {
          await page.eval(`document.querySelector('[data-lesson-quiz] input').focus()`)
          await page.type('zzzz')
          await page.press('Enter')
        } else {
          await page.eval(`document.querySelector('[data-lesson-quiz] ul button').click()`)
          await sleep(120)
        }
        await page.expectFocus(`answering lesson question ${question + 1}`)
        await page.press('Enter')
      }
      expect(/You got \d of 8/.test(await page.focused()), `after the last question the focus is on ${await page.focused()}, not the score`)
    })

    await check('keyboard shortcuts turned off: number keys and Space do nothing, Enter still turns the card', async () => {
      await page.goto('settings')
      await page.eval(`document.querySelector('button[aria-label="Keyboard shortcuts"]').click()`)
      // Changes are saved just after the next frame.
      await page.waitFor(`JSON.parse(localStorage.getItem('language-trainer')).settings.keyboardShortcuts === false`, 'the switch to be saved', 2000)
      await page.goto(`study?section=general-${section}`)
      await page.click('Start flashcards')
      await page.key(' ')
      expect(!(await page.eval(`!!document.querySelector('.flip-card-inner.is-flipped')`)), 'Space turned the card')
      await page.key('Enter')
      expect(await page.eval(`!!document.querySelector('.flip-card-inner.is-flipped')`), 'Enter did not turn the card')
      await page.key('3')
      expect((await page.text()).includes('Card 1 of'), 'a number key graded the card')
      await page.goto('settings')
      await page.eval(`document.querySelector('button[aria-label="Keyboard shortcuts"]').click()`)
    })

    await check('a 320px screen: no sideways scrolling', async () => {
      await page.viewport(320, 640, true)
      for (const route of ['', `general/${section}`, 'settings', 'grammar', 'grammar/practice', 'grammar/verbs/recevoir']) {
        await page.goto(route)
        await page.waitFor(`!document.querySelector('[role=status]')`, `#/${route} to load`)
        await expectNoSideScroll(page, 320, `#/${route || 'home'}`)
      }
      await page.shot('phone-320-grammar-verb')
      await page.viewport(1280, 900)
    })

    await check('no errors in the console', async () => {
      expect(page.errors.length === 0, `\n    ${page.errors.slice(0, 8).join('\n    ')}`)
    })

    socket.close()
  } finally {
    chrome.kill()
    await sleep(300)
    rmSync(profile, { recursive: true, force: true, maxRetries: 3 })
  }
}

main()
  .then(() => {
    const failed = results.filter((result) => !result.ok).length
    console.log(`\n${results.length - failed} of ${results.length} checks passed.${SMOKE ? '' : ` Screenshots: ${SHOTS}`}`)
    process.exit(failed ? 1 : 0)
  })
  .catch((error) => {
    console.error(error)
    process.exit(1)
  })
