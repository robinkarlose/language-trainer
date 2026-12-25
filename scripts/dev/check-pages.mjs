/*
  Drives the running app in headless Chrome through the DevTools protocol (no extra packages):
  every screen must render without console errors, and a study round must work end to end
  (study list -> flashcards -> quiz -> results), plus quick sort, "I already know these", the
  "Learnt / Not known" toggle, a review and the settings page, a conjugation practice quiz, a
  "tense in context" session, lesson questions coming back in the review, *italic* marks in
  grammar text, review caps of 0, double clicks that must not delete, answer or grade, and the
  keyboard: the focus never falls to the page after an answer, a grade or a new page, the hidden
  side of a flashcard has no Tab stops, Space on a focused grade button grades, the shortcuts can
  be turned off, and nothing scrolls sideways on a 320px screen.

    npm run dev                      (in another terminal)
    npm run check:pages              [base URL, default http://localhost:5173/]
    npm run check:pages -- http://localhost:4173/ --smoke
                                     routes and console only, e.g. for the built site (npm run preview)
    npm run check:pages -- --all     also follows every link in the app from Home (all tenses, verbs,
                                     topics, lessons and drills), on a phone and a desktop: each page
                                     needs a heading and no stray * mark, and must not scroll sideways
                                     (several minutes; combines with --smoke)

  Screenshots go to CHECK_SHOTS (default: <temp>/language-trainer-shots). A throwaway Chrome
  profile is used, so your own browser and progress are never touched.
  The quiz exposes the current answer as window.__quizAnswer in development builds only,
  so this script can answer correctly.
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
    throw new Error(`timed out waiting for ${what}`)
  }
  async goto(path) {
    await this.send('Page.navigate', { url: `${BASE}#/${path}` })
    await this.waitFor(`document.readyState === 'complete' && !!document.querySelector('h1')`, `a heading on #/${path}`)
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
      hasInput: !!document.querySelector('form input:not([readonly])'),
      canContinue: [...document.querySelectorAll('button')].some((b) => b.innerText.trim() === 'Continue'),
      almost: document.body.innerText.includes('Was it just a typo?'),
    })`)
    if (state.answer === undefined && !state.almost && !state.canContinue) {
      throw new Error('no quiz answer to read: window.__quizAnswer is set only by the dev server, so quiz checks cannot run against a built site')
    }
    if (state.almost) await page.click('Count it wrong')
    else if (state.canContinue) {
      await page.eval(`[...document.querySelectorAll('button')].find((b) => b.innerText.trim() === 'Continue').click()`)
      await sleep(120)
    }
    else if (state.hasInput) {
      const wrong = wrongFirst && answered === 0
      await page.type(wrong ? 'zzzz' : String(state.answer).replace(/\s*\([^)]*\)\s*$/, ''))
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
      'grammar/drills', 'grammar/drills/passe-compose-imparfait', 'grammar/drills/mixed-c1']
    await check('every route renders a heading', async () => {
      for (const route of routes) {
        await page.goto(route)
        const heading = await page.eval(`document.querySelector('h1')?.innerText`)
        expect(heading, `no heading on #/${route}`)
      }
      await page.goto('')
      await page.shot('home-desktop')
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
      await page.send('Page.reload')
      await sleep(500)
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
      await page.send('Page.reload')
      await sleep(500)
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
        await page.send('Page.reload')
        await sleep(500)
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
      await page.send('Page.reload')
      await sleep(500)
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
