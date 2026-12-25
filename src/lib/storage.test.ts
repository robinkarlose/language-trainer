import { describe, expect, it } from 'vitest'
import {
  DEFAULT_SETTINGS,
  countDueItems,
  countStatuses,
  createMemoryBackend,
  createStorage,
  currentStreak,
  emptyAppData,
  exportAppData,
  importAppData,
  sanitizeSettings,
  parseAppData,
  selectDueItems,
  selectStats,
  selectSummary,
  selectTrickyItems,
  unreadableKey,
} from './storage.ts'
import type { AppData } from './storage.ts'
import { gradeProgress, knownProgress, newProgress } from './srs.ts'
import type { ItemProgress } from './srs.ts'

const TODAY = '2025-03-10'

function item(partial: Partial<ItemProgress>): ItemProgress {
  return { ...newProgress(), status: 'review', interval: 7, ...partial }
}

function dataWith(progress: Record<string, ItemProgress>): AppData {
  return { ...emptyAppData(), progress }
}

describe('storage backend', () => {
  it('saves and loads data', () => {
    const storage = createStorage(createMemoryBackend())
    const data = dataWith({ a: item({ due: TODAY }) })
    expect(storage.save(data)).toBe(true)
    expect(storage.load()).toEqual(data)
  })

  it('gives empty data when nothing is saved or the saved text is broken', () => {
    const backend = createMemoryBackend()
    const storage = createStorage(backend, 'k')
    expect(storage.load()).toEqual(emptyAppData())
    backend.setItem('k', '{not json')
    expect(storage.load()).toEqual(emptyAppData())
  })

  it('keeps the valid entries when a saved entry is damaged (the next save would lose them all)', () => {
    const backend = createMemoryBackend()
    const storage = createStorage(backend, 'k')
    const good = item({ due: TODAY })
    backend.setItem('k', JSON.stringify({
      version: 1,
      progress: { a: good, b: { status: 'review' }, c: 5 },
      settings: { reviewCap: 20 },
      activity: { '2025-03-01': { newWords: 2, reviews: 3 }, 'not-a-date': { newWords: 1, reviews: 1 } },
    }))
    expect(storage.load()).toEqual({
      ...dataWith({ a: good }),
      settings: { ...DEFAULT_SETTINGS, reviewCap: 20 },
      activity: { '2025-03-01': { newWords: 2, reviews: 3 } },
    })
    backend.setItem('k', JSON.stringify({ version: 1, progress: { a: good }, activity: 'broken' }))
    expect(storage.load()).toEqual(dataWith({ a: good }))
    // An import stays strict: a bad file changes nothing.
    expect(importAppData(backend.getItem('k')!).ok).toBe(false)
  })

  it('keeps a copy of saved data it cannot read, since the next save overwrites it', () => {
    const backend = createMemoryBackend()
    const storage = createStorage(backend, 'k')
    backend.setItem('k', '{not json')
    expect(storage.load()).toEqual(emptyAppData())
    expect(backend.getItem(unreadableKey('k'))).toBe('{not json')
    // The first copy is kept: a later unreadable save does not replace it.
    const newer = JSON.stringify({ version: 99, progress: { a: item({}) } })
    backend.setItem('k', newer)
    expect(storage.load()).toEqual(emptyAppData())
    expect(backend.getItem(unreadableKey('k'))).toBe('{not json')
    // Data from a newer version of the app is copied too.
    const fresh = createMemoryBackend()
    fresh.setItem('k', newer)
    expect(createStorage(fresh, 'k').load()).toEqual(emptyAppData())
    expect(fresh.getItem(unreadableKey('k'))).toBe(newer)
  })

  it('makes no copy of data it can read, even with a damaged entry left out', () => {
    const backend = createMemoryBackend()
    const storage = createStorage(backend, 'k')
    storage.load()
    backend.setItem('k', JSON.stringify({ version: 1, progress: { a: item({}), b: 5 } }))
    expect(Object.keys(storage.load().progress)).toEqual(['a'])
    expect(backend.getItem(unreadableKey('k'))).toBeNull()
  })

  it('still loads when the copy cannot be saved', () => {
    const backend = { ...createMemoryBackend(), setItem: () => { throw new Error('quota') } }
    const storage = createStorage({ ...backend, getItem: (key) => (key === 'k' ? '{not json' : null) }, 'k')
    expect(storage.load()).toEqual(emptyAppData())
  })

  it('reports a failed save instead of throwing', () => {
    const full = { ...createMemoryBackend(), setItem: () => { throw new Error('quota') } }
    expect(createStorage(full).save(emptyAppData())).toBe(false)
  })
})

describe('settings', () => {
  it('has the documented defaults', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      language: 'fr',
      audioAutoplay: true,
      dailyNewGoal: 10,
      reviewCap: 50,
      conjugationReviewCap: 15,
      grammarReviewCap: 10,
      backgroundOpacity: 10,
      backgroundsEnabled: true,
      flashcardDirection: 'word-first',
      keyboardShortcuts: true,
    })
  })

  it('clamps and repairs bad values', () => {
    const s = sanitizeSettings({ language: 'xx', backgroundOpacity: 99, reviewCap: -4, flashcardDirection: 'x', audioAutoplay: 'yes', keyboardShortcuts: 0 })
    expect(s.language).toBe('fr')
    expect(s.backgroundOpacity).toBe(15)
    expect(s.keyboardShortcuts).toBe(true)
    expect(s.reviewCap).toBe(1)
    expect(s.flashcardDirection).toBe('word-first')
    expect(s.audioAutoplay).toBe(true)
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS)
  })

  it('caps the photo at 15% (a stronger photo saved before stays readable) and keeps shortcuts off when turned off', () => {
    expect(sanitizeSettings({ backgroundOpacity: 20 }).backgroundOpacity).toBe(15)
    expect(sanitizeSettings({ backgroundOpacity: 15 }).backgroundOpacity).toBe(15)
    expect(sanitizeSettings({ backgroundOpacity: 12 }).backgroundOpacity).toBe(12)
    expect(sanitizeSettings({ keyboardShortcuts: false }).keyboardShortcuts).toBe(false)
  })
})

describe('due items', () => {
  const data = dataWith({
    newer: item({ due: '2025-03-09' }),
    oldest: item({ due: '2025-03-01' }),
    today: item({ due: TODAY }),
    future: item({ due: '2025-03-11' }),
    fresh: newProgress(),
    known: knownProgress(),
    tieB: item({ due: '2025-03-05' }),
    tieA: item({ due: '2025-03-05' }),
  })

  it('lists due items oldest first, ties by id, skipping future/new/known', () => {
    expect(selectDueItems(data, TODAY)).toEqual(['oldest', 'tieA', 'tieB', 'newer', 'today'])
  })

  it('respects the cap (explicit or the reviewCap setting)', () => {
    expect(selectDueItems(data, TODAY, { cap: 2 })).toEqual(['oldest', 'tieA'])
    const small = { ...data, settings: { ...data.settings, reviewCap: 3 } }
    expect(selectDueItems(small, TODAY)).toHaveLength(3)
  })

  it('can be limited to a list of ids and counts without the cap', () => {
    expect(selectDueItems(data, TODAY, { ids: ['today', 'future', 'oldest', 'missing'] })).toEqual(['oldest', 'today'])
    const capped = { ...data, settings: { ...data.settings, reviewCap: 1 } }
    expect(countDueItems(capped, TODAY)).toBe(5)
    expect(countDueItems(capped, TODAY, { ids: ['today', 'newer'] })).toBe(2)
  })
})

describe('tricky items', () => {
  it('lists most lapses first, ignoring items with none', () => {
    const data = dataWith({ a: item({ lapses: 1 }), b: item({ lapses: 4 }), c: item({ lapses: 0 }), d: item({ lapses: 2 }) })
    expect(selectTrickyItems(data)).toEqual(['b', 'd', 'a'])
    expect(selectTrickyItems(data, { limit: 2 })).toEqual(['b', 'd'])
  })
})

describe('one language at a time', () => {
  const data = dataWith({
    'fr:a': item({ due: '2025-03-01', lapses: 2 }),
    'fr:b': item({ status: 'mastered', interval: 30, due: '2025-04-01' }),
    // German, which the app does not teach yet: its progress must never show up as French.
    'de:c': item({ due: '2025-03-02', lapses: 5 }),
  })

  it('limits due items, tricky items and word stats to one language', () => {
    expect(selectDueItems(data, TODAY)).toEqual(['fr:a', 'de:c'])
    expect(selectDueItems(data, TODAY, { language: 'fr' })).toEqual(['fr:a'])
    expect(countDueItems(data, TODAY, { language: 'fr' })).toBe(1)
    expect(selectTrickyItems(data, { language: 'fr' })).toEqual(['fr:a'])
    expect(selectStats(data, TODAY, 'fr')).toMatchObject({ wordsLearned: 2, mastered: 1 })
    expect(selectStats(data, TODAY)).toMatchObject({ wordsLearned: 3, mastered: 1 })
  })

  it('lets a list of ids win over the language', () => {
    expect(selectDueItems(data, TODAY, { ids: ['de:c'], language: 'fr' })).toEqual(['de:c'])
  })
})

describe('status counts', () => {
  it('folds review into learning and counts unseen ids as new', () => {
    const data = dataWith({
      a: item({ status: 'learning' }),
      b: item({ status: 'review' }),
      c: item({ status: 'mastered' }),
      d: knownProgress(),
    })
    expect(countStatuses(data, ['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({ new: 2, learning: 2, mastered: 1, known: 1 })
  })
})

describe('streak', () => {
  const day = (reviews: number, newWords = 0) => ({ reviews, newWords })

  it('counts consecutive active days ending today', () => {
    const activity = { '2025-03-08': day(3), '2025-03-09': day(0, 5), '2025-03-10': day(1) }
    expect(currentStreak(activity, TODAY)).toBe(3)
  })

  it('stays alive when today has no activity yet', () => {
    expect(currentStreak({ '2025-03-08': day(3), '2025-03-09': day(1) }, TODAY)).toBe(2)
  })

  it('resets after a missed day', () => {
    expect(currentStreak({ '2025-03-07': day(3), '2025-03-08': day(1) }, TODAY)).toBe(0)
    expect(currentStreak({ '2025-03-07': day(3), '2025-03-09': day(1), '2025-03-10': day(1) }, TODAY)).toBe(2)
  })

  it('ignores days with zero activity and works across month ends', () => {
    expect(currentStreak({ '2025-03-09': day(0, 0), '2025-03-10': day(1) }, TODAY)).toBe(1)
    expect(currentStreak({ '2025-02-28': day(1), '2025-03-01': day(1) }, '2025-03-01')).toBe(2)
  })
})

describe('stats', () => {
  it('summarises learned (known words included), mastered, known and today numbers', () => {
    const data: AppData = {
      ...dataWith({
        a: item({ status: 'learning' }),
        b: item({ status: 'mastered' }),
        c: knownProgress(),
        d: newProgress(),
      }),
      activity: { [TODAY]: { newWords: 4, reviews: 12 } },
    }
    expect(selectStats(data, TODAY)).toEqual({
      wordsLearned: 3,
      mastered: 1,
      known: 1,
      streak: 1,
      reviewsToday: 12,
      newWordsToday: 4,
      dailyNewGoal: 10,
    })
  })
})

describe('export and import', () => {
  it('round-trips everything', () => {
    const data: AppData = {
      ...dataWith({
        a: gradeProgress(newProgress(), 'good', '2025-03-01').progress,
        b: knownProgress(),
      }),
      settings: { ...DEFAULT_SETTINGS, reviewCap: 20, backgroundOpacity: 5 },
      activity: { '2025-03-01': { newWords: 2, reviews: 3 } },
    }
    const result = importAppData(exportAppData(data))
    expect(result).toEqual({ ok: true, data })
  })

  it('rejects bad input with a clear message and never throws', () => {
    const bad = (text: string) => {
      const result = importAppData(text)
      expect(result.ok).toBe(false)
      return result.ok ? '' : result.error
    }
    expect(bad('')).toMatch(/JSON/)
    expect(bad('not json at all')).toMatch(/JSON/)
    expect(bad('[]')).toMatch(/progress data/)
    expect(bad('null')).toMatch(/progress data/)
    expect(bad('{"progress":{}}')).toMatch(/version/)
    expect(bad('{"version":99,"progress":{}}')).toMatch(/newer/)
    expect(bad('{"version":1}')).toMatch(/progress section/)
    expect(bad('{"version":1,"progress":{"x":{"status":"weird"}}}')).toMatch(/"x".*status/)
    expect(bad('{"version":1,"progress":{"x":5}}')).toMatch(/"x"/)
    const goodItem = { ...newProgress() }
    expect(bad(JSON.stringify({ version: 1, progress: { x: { ...goodItem, due: '2025-13-40' } } }))).toMatch(/due date/)
    expect(bad(JSON.stringify({ version: 1, progress: { x: { ...goodItem, ease: 'big' } } }))).toMatch(/ease/)
    expect(bad(JSON.stringify({ version: 1, progress: {}, activity: { 'not-a-date': { newWords: 1, reviews: 1 } } }))).toMatch(/activity/)
    expect(bad(JSON.stringify({ app: 'other-app', version: 1, progress: {} }))).toMatch(/not exported by this app/)
  })

  it('accepts a file without activity or settings', () => {
    const result = importAppData('{"version":1,"progress":{}}')
    expect(result).toEqual({ ok: true, data: emptyAppData() })
  })
})

describe('summary', () => {
  it('gives in one pass the same numbers as the separate selectors', () => {
    const data: AppData = {
      ...dataWith({
        'fr:a': item({ due: '2025-03-01', lapses: 2 }),
        'fr:b': item({ status: 'mastered', interval: 30, due: '2025-04-01', lapses: 1 }),
        'fr:c': knownProgress(),
        'fr:d': item({ due: TODAY }),
        'fr:conj:aller:present': item({ due: '2025-03-02', lapses: 3 }),
        'fr:lesson:t:l:k': item({ due: '2025-03-09' }),
        'fr:drill:s:1': item({ due: '2025-03-11' }),
        'de:e': item({ due: '2025-03-02', lapses: 5 }),
      }),
      activity: { [TODAY]: { newWords: 3, reviews: 7 }, '2025-03-09': { newWords: 0, reviews: 2 } },
    }
    for (const language of ['fr', undefined] as const) {
      const summary = selectSummary(data, TODAY, language)
      expect(summary.stats).toEqual(selectStats(data, TODAY, language))
      for (const kind of ['word', 'conjugation', 'grammar'] as const) {
        expect(summary.due[kind]).toBe(countDueItems(data, TODAY, { kind, language }))
      }
      expect(summary.tricky).toBe(selectTrickyItems(data, { language, limit: Infinity }).length)
    }
    expect(selectSummary(data, TODAY, 'fr')).toMatchObject({ due: { word: 2, conjugation: 1, grammar: 1 }, tricky: 2 })
  })
})

describe('dates in saved data', () => {
  const saved = (due: string) => JSON.stringify({ version: 1, progress: { a: item({ due }) } })

  it('checks saved dates quickly: the shape only, which the app’s own dates always have', () => {
    expect(parseAppData(saved('2025-03-10'), { repair: true, quickDates: true }).ok && 'kept').toBe('kept')
    for (const bad of ['tomorrow', '2025-3-10', '2025-13-01', '2025-03-32']) {
      const result = parseAppData(saved(bad), { repair: true, quickDates: true })
      expect(result.ok && Object.keys(result.data.progress)).toEqual([])
    }
  })

  it('checks the calendar on import: an impossible date is refused', () => {
    expect(importAppData(saved('2025-02-30')).ok).toBe(false)
    expect(importAppData(saved('2024-02-29')).ok).toBe(true)
  })
})
