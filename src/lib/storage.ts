/*
  Saving and loading the learner's data (spec sections 2 and 7).
  Everything lives in ONE object (AppData) saved as JSON under one localStorage key.
  localStorage is hidden behind the small KeyValueBackend interface, so it can be swapped
  later (another browser store, a server...) and replaced by an in-memory backend in tests.

  Also here: the selectors that read AppData (due list, tricky items, stats, status counts)
  and export / import of the data as a JSON file.

  Every language's progress lives in the same object: item ids start with the language
  code ("fr:prendre-v"), and the selectors take a `language` to look at one language only.
*/
import { DEFAULT_LANGUAGE, isConjugationId, isGrammarItemId, isLanguageCode, languageOfItem } from '../languages/codes.ts'
import type { LanguageCode } from '../languages/codes.ts'
import { addDays, isDateString, looksLikeDateString } from './date.ts'
import type { DateString } from './date.ts'
import { isDue, newProgress } from './srs.ts'
import type { ItemProgress } from './srs.ts'
import type { ItemStatus } from './types.ts'

/* ---------- Types and defaults ---------- */

export const SCHEMA_VERSION = 1
const STORAGE_KEY = 'language-trainer'
const EXPORT_APP_ID = 'language-trainer'

/** Which side of a flashcard shows first: the word being learned, or its English meaning. */
export type FlashcardDirection = 'word-first' | 'meaning-first'

export type Settings = {
  /** The language being studied. Screens show this language's words. */
  language: LanguageCode
  audioAutoplay: boolean
  /** New words to learn per day (the daily goal). */
  dailyNewGoal: number
  /** Most words in one Daily Review. */
  reviewCap: number
  /** Most conjugations in one Daily Review, on top of the words. 0 leaves them out. */
  conjugationReviewCap: number
  /** Most lesson questions and drill sentences in one Daily Review. 0 leaves them out. */
  grammarReviewCap: number
  /** Background photo opacity in percent, 0 to 15 (above that, muted text loses its contrast). */
  backgroundOpacity: number
  backgroundsEnabled: boolean
  flashcardDirection: FlashcardDirection
  /** Single-key shortcuts: 1 to 4 in quizzes and flashcards, arrows and letters in quick sort. */
  keyboardShortcuts: boolean
}

/** The strongest background photo (percent). */
export const MAX_BACKGROUND_OPACITY = 15

export const DEFAULT_SETTINGS: Settings = {
  language: DEFAULT_LANGUAGE,
  audioAutoplay: true,
  dailyNewGoal: 10,
  reviewCap: 50,
  conjugationReviewCap: 15,
  grammarReviewCap: 10,
  backgroundOpacity: 10,
  backgroundsEnabled: true,
  flashcardDirection: 'word-first',
  keyboardShortcuts: true,
}

/** What happened on one day; used for streaks and "today" numbers. */
export type DayActivity = {
  /** New words learned that day. */
  newWords: number
  /** Gradings (flashcard grades and quiz answers) that day. */
  reviews: number
}

export type AppData = {
  version: number
  /**
   * Progress per item id (word ids now, grammar items later), for every language:
   * ids start with the language code ("fr:prendre-v"). Items never studied are absent.
   */
  progress: Record<string, ItemProgress>
  settings: Settings
  /** Activity per local date "YYYY-MM-DD". */
  activity: Record<DateString, DayActivity>
}

export function emptyAppData(): AppData {
  return { version: SCHEMA_VERSION, progress: {}, settings: { ...DEFAULT_SETTINGS }, activity: {} }
}

/* ---------- Storage backend ---------- */

/** The only three things we need from a storage. window.localStorage fits this. */
export interface KeyValueBackend {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

/** A backend that lives in memory only. Used in tests and when localStorage is unavailable. */
export function createMemoryBackend(): KeyValueBackend {
  const map = new Map<string, string>()
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  }
}

/** The browser's localStorage if it works (it can be missing or blocked), otherwise memory. */
export function getDefaultBackend(): KeyValueBackend {
  try {
    const storage = globalThis.localStorage
    const probe = '__language-trainer-probe__'
    storage.setItem(probe, '1')
    storage.removeItem(probe)
    return storage
  } catch {
    return createMemoryBackend()
  }
}

export interface ProgressStorage {
  /**
   * Never throws: unreadable saved data gives empty data, and invalid entries are left out.
   * Saved text that cannot be read at all (broken, or from a newer version of the app) is
   * first copied to `<key>:unreadable`, since the next save overwrites it. An older copy
   * there is kept.
   */
  load(): AppData
  /** Returns false if saving failed (for example the storage is full). */
  save(data: AppData): boolean
}

/** Where a copy of unreadable saved data goes (see ProgressStorage.load). */
export const unreadableKey = (key: string) => `${key}:unreadable`

export function createStorage(backend: KeyValueBackend, key: string = STORAGE_KEY): ProgressStorage {
  /** Keeps the first copy of saved text that could not be read. */
  function keepCopy(text: string) {
    try {
      if (backend.getItem(unreadableKey(key)) === null) backend.setItem(unreadableKey(key), text)
    } catch {
      // The storage is full or blocked: nothing more can be done.
    }
  }

  return {
    load() {
      try {
        const text = backend.getItem(key)
        if (text === null) return emptyAppData()
        // One damaged entry must not cost the rest: the next save would overwrite it all.
        // The app wrote this itself, so its dates get the quick check (see looksLikeDateString).
        const result = parseAppData(text, { repair: true, quickDates: true })
        if (result.ok) return result.data
        keepCopy(text)
        return emptyAppData()
      } catch {
        return emptyAppData()
      }
    },
    save(data) {
      try {
        backend.setItem(key, JSON.stringify(data))
        return true
      } catch {
        return false
      }
    },
  }
}

/* ---------- Validation (used for loading and importing) ---------- */

const STATUSES: readonly ItemStatus[] = ['new', 'learning', 'review', 'mastered', 'known']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0
}

/** Returns a problem description, or null if the value is a valid ItemProgress. */
function describeProgressProblem(value: unknown, isDate: (value: unknown) => boolean): string | null {
  if (!isRecord(value)) return 'is not an object'
  if (!STATUSES.includes(value.status as ItemStatus)) return 'has an unknown status'
  if (typeof value.ease !== 'number' || !Number.isFinite(value.ease) || value.ease < 1 || value.ease > 10) {
    return 'has an invalid ease'
  }
  if (!isCount(value.interval) || value.interval > 100000) return 'has an invalid interval'
  if (value.due !== null && !isDate(value.due)) return 'has an invalid due date'
  if (!isCount(value.lapses)) return 'has an invalid lapses count'
  if (!isCount(value.reps)) return 'has an invalid reps count'
  if (value.lastReviewed !== null && !isDate(value.lastReviewed)) return 'has an invalid last-reviewed date'
  return null
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}

/** Builds valid Settings from anything: unknown or bad fields fall back to the defaults. */
export function sanitizeSettings(value: unknown): Settings {
  const input = isRecord(value) ? value : {}
  const d = DEFAULT_SETTINGS
  return {
    language: isLanguageCode(input.language) ? input.language : d.language,
    audioAutoplay: typeof input.audioAutoplay === 'boolean' ? input.audioAutoplay : d.audioAutoplay,
    dailyNewGoal: clampInt(input.dailyNewGoal, 0, 200, d.dailyNewGoal),
    reviewCap: clampInt(input.reviewCap, 1, 500, d.reviewCap),
    conjugationReviewCap: clampInt(input.conjugationReviewCap, 0, 500, d.conjugationReviewCap),
    grammarReviewCap: clampInt(input.grammarReviewCap, 0, 500, d.grammarReviewCap),
    backgroundOpacity: clampInt(input.backgroundOpacity, 0, MAX_BACKGROUND_OPACITY, d.backgroundOpacity),
    backgroundsEnabled:
      typeof input.backgroundsEnabled === 'boolean' ? input.backgroundsEnabled : d.backgroundsEnabled,
    flashcardDirection:
      input.flashcardDirection === 'word-first' || input.flashcardDirection === 'meaning-first'
        ? input.flashcardDirection
        : d.flashcardDirection,
    keyboardShortcuts: typeof input.keyboardShortcuts === 'boolean' ? input.keyboardShortcuts : d.keyboardShortcuts,
  }
}

export type ParseResult = { ok: true; data: AppData } | { ok: false; error: string }

/**
 * Parses and validates JSON text (a saved copy or an exported file). Never throws.
 * With `repair`, invalid progress and activity entries are left out instead of failing.
 * With `quickDates`, dates get the quick check (looksLikeDateString) instead of the calendar one.
 */
export function parseAppData(text: string, { repair = false, quickDates = false } = {}): ParseResult {
  const isDate = quickDates ? looksLikeDateString : isDateString
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, error: 'This is not a valid JSON file.' }
  }
  if (!isRecord(raw)) return { ok: false, error: 'The file does not contain progress data.' }
  if (typeof raw.version !== 'number' || !Number.isInteger(raw.version)) {
    return { ok: false, error: 'The file has no version number, so it does not look like a progress export.' }
  }
  if (raw.version > SCHEMA_VERSION) {
    return { ok: false, error: `The file is from a newer version of the app (version ${raw.version}).` }
  }
  if (!isRecord(raw.progress)) return { ok: false, error: 'The file has no progress section.' }

  const progress: Record<string, ItemProgress> = {}
  for (const [id, entry] of Object.entries(raw.progress)) {
    const problem = describeProgressProblem(entry, isDate)
    if (problem && repair) continue
    if (problem) return { ok: false, error: `The progress entry for "${id}" ${problem}.` }
    progress[id] = entry as ItemProgress
  }

  const activity: Record<DateString, DayActivity> = {}
  if (raw.activity !== undefined && !isRecord(raw.activity) && !repair) {
    return { ok: false, error: 'The activity log is not valid.' }
  }
  for (const [date, day] of Object.entries(isRecord(raw.activity) ? raw.activity : {})) {
    if (!isDate(date) || !isRecord(day) || !isCount(day.newWords) || !isCount(day.reviews)) {
      if (repair) continue
      return { ok: false, error: `The activity entry for "${date}" is not valid.` }
    }
    activity[date] = { newWords: day.newWords, reviews: day.reviews }
  }

  return { ok: true, data: { version: SCHEMA_VERSION, progress, settings: sanitizeSettings(raw.settings), activity } }
}

/* ---------- Export and import ---------- */

/** The JSON text for the backup file. */
export function exportAppData(data: AppData): string {
  return JSON.stringify({ app: EXPORT_APP_ID, ...data }, null, 2)
}

/** Reads a backup file's text. Same as parseAppData, and an `app` field, if present, must match. */
export function importAppData(text: string): ParseResult {
  const result = parseAppData(text)
  if (!result.ok) return result
  try {
    const raw: unknown = JSON.parse(text)
    if (isRecord(raw) && raw.app !== undefined && raw.app !== EXPORT_APP_ID) {
      return { ok: false, error: 'This file was not exported by this app.' }
    }
  } catch {
    // parseAppData already parsed it, so this cannot happen.
  }
  return result
}

/* ---------- Selectors (pure: pass the data and "today") ---------- */

/** Progress for one item; items never studied count as new. */
export function getProgress(data: AppData, id: string): ItemProgress {
  return data.progress[id] ?? newProgress()
}

/** All saved progress entries, or only one language's when `language` is given. */
function savedEntries(data: AppData, language?: LanguageCode): [string, ItemProgress][] {
  const entries = Object.entries(data.progress)
  return language === undefined ? entries : entries.filter(([id]) => languageOfItem(id) === language)
}

/** Words, conjugations and grammar items are reviewed, capped and counted apart. */
export type ItemKind = 'word' | 'conjugation' | 'grammar'

export function kindOfItem(id: string): ItemKind {
  if (isConjugationId(id)) return 'conjugation'
  return isGrammarItemId(id) ? 'grammar' : 'word'
}

const CAP_SETTING = { word: 'reviewCap', conjugation: 'conjugationReviewCap', grammar: 'grammarReviewCap' } as const

export type DueOptions = {
  /** Which kind of item (default words). */
  kind?: ItemKind
  /** Look only at these items (one section, say). Takes precedence over `language`. */
  ids?: readonly string[]
  /** Look only at this language's items. */
  language?: LanguageCode
}

/**
 * Items of one kind due on `today`, oldest due date first (ties by id). Capped at `cap`
 * (default: that kind's review cap), after the other kinds are left out.
 */
export function selectDueItems(data: AppData, today: DateString, options: DueOptions & { cap?: number } = {}): string[] {
  const kind = options.kind ?? 'word'
  const cap = options.cap ?? data.settings[CAP_SETTING[kind]]
  const candidates = options.ids ?? savedEntries(data, options.language).map(([id]) => id)
  const due: { id: string; due: DateString }[] = []
  for (const id of candidates) {
    if (kindOfItem(id) !== kind) continue
    const progress = data.progress[id]
    if (progress && progress.due !== null && isDue(progress, today)) due.push({ id, due: progress.due })
  }
  due.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return due.slice(0, cap).map((entry) => entry.id)
}

/** How many items are due (not capped). Use for badges. Counts without sorting. */
export function countDueItems(data: AppData, today: DateString, options: DueOptions = {}): number {
  const kind = options.kind ?? 'word'
  const candidates = options.ids ?? savedEntries(data, options.language).map(([id]) => id)
  let count = 0
  for (const id of candidates) {
    const progress = data.progress[id]
    if (progress && isDue(progress, today) && kindOfItem(id) === kind) count++
  }
  return count
}

/** How many tricky words are listed at most (the home page shows that many at most too). */
export const TRICKY_LIMIT = 20

/** Words the learner forgot most often (lapses of 1 or more), most lapses first. */
export function selectTrickyItems(data: AppData, options: { limit?: number; language?: LanguageCode } = {}): string[] {
  const { limit = TRICKY_LIMIT, language } = options
  return savedEntries(data, language)
    .filter(([id, p]) => kindOfItem(id) === 'word' && p.lapses > 0 && p.status !== 'known')
    .sort(([idA, a], [idB, b]) => b.lapses - a.lapses || (idA < idB ? -1 : idA > idB ? 1 : 0))
    .slice(0, limit)
    .map(([id]) => id)
}

/**
 * Counts for a progress bar. "review" is folded into "learning": both mean
 * "started but not mastered yet". Items with no saved progress count as new.
 */
export type StatusCounts = { new: number; learning: number; mastered: number; known: number }

export function countStatuses(data: AppData, ids: readonly string[]): StatusCounts {
  const counts: StatusCounts = { new: 0, learning: 0, mastered: 0, known: 0 }
  for (const id of ids) {
    const status = data.progress[id]?.status ?? 'new'
    if (status === 'review' || status === 'learning') counts.learning++
    else counts[status]++
  }
  return counts
}

/**
 * Current streak in days: consecutive days with any activity, counted back from today.
 * If there is nothing yet today the streak is still alive (counted back from yesterday);
 * a missed whole day resets it to 0.
 */
export function currentStreak(activity: Record<DateString, DayActivity>, today: DateString): number {
  const active = (date: DateString) => {
    const day = activity[date]
    return day !== undefined && (day.newWords > 0 || day.reviews > 0)
  }
  let day = active(today) ? today : addDays(today, -1)
  let streak = 0
  while (active(day)) {
    streak++
    day = addDays(day, -1)
  }
  return streak
}

export type Stats = {
  /** Words learned: started in study (learning, review, mastered) or marked as known. Not "new". */
  wordsLearned: number
  mastered: number
  /** Of the words learned, those marked as known. */
  known: number
  streak: number
  reviewsToday: number
  newWordsToday: number
  dailyNewGoal: number
}

/**
 * Numbers for the home page. Word counts cover one language when `language` is given;
 * the streak and today's numbers count study in any language.
 */
export function selectStats(data: AppData, today: DateString, language?: LanguageCode): Stats {
  return selectSummary(data, today, language).stats
}

/** Everything the home page counts: the stats, what is due of each kind, and the tricky words. */
export type ProgressSummary = {
  stats: Stats
  /** Due today, not capped (as countDueItems) */
  due: Record<ItemKind, number>
  /** Tricky words (as selectTrickyItems, not limited) */
  tricky: number
}

/**
 * The home page's numbers in one pass over the progress, which holds thousands of items after
 * a year of study: the same numbers as selectStats, countDueItems for each kind and selectTrickyItems.
 */
export function selectSummary(data: AppData, today: DateString, language?: LanguageCode): ProgressSummary {
  let wordsLearned = 0
  let mastered = 0
  let known = 0
  let tricky = 0
  const due: Record<ItemKind, number> = { word: 0, conjugation: 0, grammar: 0 }
  for (const [id, progress] of savedEntries(data, language)) {
    const kind = kindOfItem(id)
    if (isDue(progress, today)) due[kind]++
    if (kind !== 'word') continue
    if (progress.lapses > 0 && progress.status !== 'known') tricky++
    if (progress.status === 'new') continue
    wordsLearned++
    if (progress.status === 'known') known++
    if (progress.status === 'mastered') mastered++
  }
  const todayActivity = data.activity[today]
  const stats = {
    wordsLearned,
    mastered,
    known,
    streak: currentStreak(data.activity, today),
    reviewsToday: todayActivity?.reviews ?? 0,
    newWordsToday: todayActivity?.newWords ?? 0,
    dailyNewGoal: data.settings.dailyNewGoal,
  }
  return { stats, due, tricky }
}
