import { afterEach, describe, expect, it, vi } from 'vitest'
import { isConjugationId, languageOfItem } from '../languages/codes.ts'
import { DEFAULT_SETTINGS, countDueItems, createMemoryBackend, createStorage, selectDueItems, selectStats, selectTrickyItems } from '../lib/storage.ts'
import { browserSaveTiming, createStore, type SaveTiming } from './store.ts'

function makeStore(today = { value: '2025-03-10' }) {
  const backend = createMemoryBackend()
  const store = createStore(createStorage(backend, 'k'), () => today.value)
  return { store, backend, today }
}

describe('store', () => {
  it('grades an item, logs a review, notifies subscribers and saves', () => {
    const { store, backend } = makeStore()
    const listener = vi.fn()
    store.subscribe(listener)
    const result = store.gradeItem('a', 'good')
    expect(result.progress.interval).toBe(1)
    expect(listener).toHaveBeenCalledTimes(1)
    expect(store.getSnapshot().activity['2025-03-10']).toEqual({ newWords: 0, reviews: 1 })
    // A second store reading the same backend sees the saved data.
    expect(createStorage(backend, 'k').load().progress.a?.interval).toBe(1)
  })

  it('grades quiz answers: wrong is Again, right is Good, practice leaves words that are not due alone', () => {
    const { store, today } = makeStore()
    store.gradeQuizAnswer('a', true) // a new word answered right: Good
    expect(store.getSnapshot().progress.a?.interval).toBe(1)
    today.value = '2025-03-11' // due today now
    store.gradeQuizAnswer('a', true, true) // due, so practice counts
    expect(store.getSnapshot().progress.a?.interval).toBe(3)
    today.value = '2025-03-12' // not due until the 14th
    const before = store.getSnapshot()
    store.gradeQuizAnswer('a', true, true)
    expect(store.getSnapshot()).toBe(before)
    store.gradeQuizAnswer('a', false, true) // a wrong answer always counts
    expect(store.getSnapshot().progress.a?.interval).toBe(0)
  })

  it('keeps the same snapshot object when nothing changed', () => {
    const { store } = makeStore()
    store.markKnown(['k'])
    const before = store.getSnapshot()
    store.gradeItem('k', 'good') // known items ignore grades
    expect(store.getSnapshot()).toBe(before)
  })

  it('marks and unmarks known', () => {
    const { store } = makeStore()
    store.markKnown(['a', 'b'])
    expect(store.getSnapshot().progress.a?.status).toBe('known')
    store.unmarkKnown(['a'])
    expect(store.getSnapshot().progress.a).toBeUndefined()
    expect(store.getSnapshot().progress.b?.status).toBe('known')
  })

  it('records new words and updates settings with clamping', () => {
    const { store } = makeStore()
    store.recordNewWordsLearned(10)
    store.recordNewWordsLearned(0)
    expect(store.getSnapshot().activity['2025-03-10']?.newWords).toBe(10)
    store.updateSettings({ backgroundOpacity: 80, dailyNewGoal: 15 })
    expect(store.getSnapshot().settings).toMatchObject({ backgroundOpacity: 15, dailyNewGoal: 15 })
  })

  it('exports and imports, and a bad import changes nothing', () => {
    const { store } = makeStore()
    store.gradeItem('a', 'good')
    const json = store.exportProgress()
    const other = makeStore().store
    expect(other.importProgress(json)).toEqual({ ok: true, itemCount: 1 })
    expect(other.getSnapshot().progress).toEqual(store.getSnapshot().progress)
    const before = other.getSnapshot()
    const result = other.importProgress('garbage')
    expect(result.ok).toBe(false)
    expect(other.getSnapshot()).toBe(before)
  })
})

/* Conjugations beside words (GRAMMAR SPEC.md 8.4 and 9.4). */
describe('store: conjugations', () => {
  const conj = (verb: string) => `fr:conj:${verb}:present`
  const verbs = ['a', 'b', 'c', 'd']

  /** 3 words and 4 conjugations, all due on the 11th. */
  function dueBoth() {
    const made = makeStore()
    for (const id of ['fr:w1', 'fr:w2', 'fr:w3']) made.store.gradeQuizAnswer(id, true)
    for (const verb of verbs) made.store.gradeConjugationAnswer(conj(verb), true)
    made.today.value = '2025-03-11'
    return made
  }

  it('tells the ids apart', () => {
    expect(isConjugationId('fr:conj:recevoir:passe-compose')).toBe(true)
    expect(isConjugationId('fr:conjuguer-v')).toBe(false)
    expect(languageOfItem('fr:conj:recevoir:passe-compose')).toBe('fr')
  })

  it('filters by kind before the cap, so conjugations never take a word’s place', () => {
    const { store, today } = dueBoth()
    store.updateSettings({ reviewCap: 3, conjugationReviewCap: 2 })
    const data = store.getSnapshot()
    expect(selectDueItems(data, today.value, { language: 'fr' })).toEqual(['fr:w1', 'fr:w2', 'fr:w3'])
    expect(selectDueItems(data, today.value, { language: 'fr', kind: 'conjugation' })).toEqual([conj('a'), conj('b')])
    expect(countDueItems(data, today.value, { language: 'fr' })).toBe(3)
    expect(countDueItems(data, today.value, { language: 'fr', kind: 'conjugation' })).toBe(4)
  })

  it('keeps tricky items and the word numbers to words', () => {
    const { store, today } = dueBoth()
    for (let day = 0; day < 2; day++) {
      today.value = day === 0 ? '2025-03-11' : '2025-03-20'
      store.gradeItem('fr:w1', 'easy')
      store.gradeItem(conj('a'), 'easy')
    }
    today.value = '2025-04-30'
    store.gradeItem('fr:w1', 'again')
    store.gradeItem(conj('a'), 'again')
    const data = store.getSnapshot()
    expect(data.progress[conj('a')]?.lapses).toBeGreaterThan(0)
    expect(selectTrickyItems(data, { limit: 1 })).toEqual(['fr:w1'])
    const stats = selectStats(data, today.value, 'fr')
    expect(stats.wordsLearned).toBe(3)
    expect(stats.mastered).toBe(0)
    // Conjugations count for today's reviews and the streak, not for new words.
    expect(stats.reviewsToday).toBe(2)
    expect(stats.streak).toBe(1)
    expect(stats.newWordsToday).toBe(0)
  })

  it('schedules a right answer on a new conjugation, and leaves a started one that is not due', () => {
    const { store } = makeStore()
    store.gradeConjugationAnswer(conj('a'), true)
    expect(store.getSnapshot().progress[conj('a')]?.interval).toBe(1)
    const before = store.getSnapshot()
    store.gradeConjugationAnswer(conj('a'), true) // due tomorrow
    expect(store.getSnapshot()).toBe(before)
  })

  it('gives older saves and backups the default conjugation cap', () => {
    const { store } = makeStore()
    const old = JSON.parse(store.exportProgress()) as { settings: Record<string, unknown> }
    delete old.settings.conjugationReviewCap
    expect(store.importProgress(JSON.stringify(old)).ok).toBe(true)
    expect(store.getSnapshot().settings.conjugationReviewCap).toBe(DEFAULT_SETTINGS.conjugationReviewCap)
    expect(DEFAULT_SETTINGS.conjugationReviewCap).toBe(15)
  })
})

/* Saves wait for the next frame and are batched; leaving the page saves at once. */
describe('store: saving', () => {
  /** A store whose saves run only when the test says so, counting the writes. */
  function makeTimedStore() {
    const backend = createMemoryBackend()
    const writes = vi.spyOn(backend, 'setItem')
    const waiting: (() => void)[] = []
    const leaving: (() => void)[] = []
    const timing: SaveTiming = { schedule: (save) => void waiting.push(save), onLeave: (flush) => void leaving.push(flush) }
    const store = createStore(createStorage(backend, 'k'), () => '2025-03-10', timing)
    const saved = () => createStorage(backend, 'k').load()
    const runWaiting = () => waiting.splice(0).forEach((save) => save())
    const leave = () => leaving.forEach((flush) => flush())
    return { store, writes, waiting, saved, runWaiting, leave }
  }

  it('updates the screen at once but saves after, once for several changes, with the latest data', () => {
    const { store, writes, waiting, saved, runWaiting } = makeTimedStore()
    const listener = vi.fn()
    store.subscribe(listener)
    store.gradeItem('a', 'good')
    store.markKnown(['b'])
    store.updateSettings({ dailyNewGoal: 20 })
    expect(listener).toHaveBeenCalledTimes(3)
    expect(store.getSnapshot().progress.b?.status).toBe('known')
    expect(writes).not.toHaveBeenCalled()
    expect(waiting).toHaveLength(1) // one save for the three changes
    runWaiting()
    expect(writes).toHaveBeenCalledTimes(1)
    expect(saved().progress.a?.interval).toBe(1)
    expect(saved().progress.b?.status).toBe('known')
    expect(saved().settings.dailyNewGoal).toBe(20)
  })

  it('schedules a new save for changes after a save', () => {
    const { store, writes, waiting, saved, runWaiting } = makeTimedStore()
    store.gradeItem('a', 'good')
    runWaiting()
    store.markKnown(['b'])
    expect(waiting).toHaveLength(1)
    runWaiting()
    expect(writes).toHaveBeenCalledTimes(2)
    expect(saved().progress.b?.status).toBe('known')
  })

  it('saves at once when the page is hidden or left, and only what is waiting', () => {
    const { store, writes, saved, runWaiting, leave } = makeTimedStore()
    leave() // nothing waiting: nothing written
    expect(writes).not.toHaveBeenCalled()
    store.gradeItem('a', 'good')
    leave()
    expect(writes).toHaveBeenCalledTimes(1)
    expect(saved().progress.a?.interval).toBe(1)
    runWaiting() // the save that was scheduled finds nothing left to do
    leave()
    expect(writes).toHaveBeenCalledTimes(1)
  })

  it('saveNow writes what is waiting', () => {
    const { store, writes, saved } = makeTimedStore()
    store.markKnown(['a'])
    store.saveNow()
    expect(writes).toHaveBeenCalledTimes(1)
    expect(saved().progress.a?.status).toBe('known')
  })
})

/* The browser timing, with stand-ins for the browser's frame, timer and page events. */
describe('store: browser save timing', () => {
  function fakeBrowser(visibilityState: 'visible' | 'hidden') {
    const handlers = new Map<string, () => void>()
    const frames: (() => void)[] = []
    const fakeDocument = { visibilityState, addEventListener: (type: string, handler: () => void) => handlers.set(type, handler) }
    vi.stubGlobal('document', fakeDocument)
    vi.stubGlobal('window', { addEventListener: (type: string, handler: () => void) => handlers.set(type, handler) })
    vi.stubGlobal('requestAnimationFrame', (callback: () => void) => frames.push(callback))
    return { handlers, frames, fakeDocument }
  }
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('saves after the next frame, or in a moment when the page is hidden', () => {
    vi.useFakeTimers()
    const { frames } = fakeBrowser('visible')
    const save = vi.fn()
    browserSaveTiming.schedule(save)
    vi.runAllTimers()
    expect(save).not.toHaveBeenCalled() // waits for the frame
    frames.splice(0).forEach((frame) => frame())
    vi.runAllTimers()
    expect(save).toHaveBeenCalledTimes(1)

    fakeBrowser('hidden')
    browserSaveTiming.schedule(save)
    vi.runAllTimers()
    expect(save).toHaveBeenCalledTimes(2)
  })

  it('flushes on pagehide, and when the page becomes hidden', () => {
    const { handlers, fakeDocument } = fakeBrowser('visible')
    const flush = vi.fn()
    browserSaveTiming.onLeave(flush)
    handlers.get('visibilitychange')?.() // still visible: nothing
    expect(flush).not.toHaveBeenCalled()
    fakeDocument.visibilityState = 'hidden'
    handlers.get('visibilitychange')?.()
    handlers.get('pagehide')?.()
    expect(flush).toHaveBeenCalledTimes(2)
  })
})
