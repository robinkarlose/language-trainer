import { describe, expect, it, vi } from 'vitest'
import { createMemoryBackend, createStorage } from '../lib/storage.ts'
import { createStore } from './store.ts'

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
    expect(store.getSnapshot().settings).toMatchObject({ backgroundOpacity: 30, dailyNewGoal: 15 })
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
