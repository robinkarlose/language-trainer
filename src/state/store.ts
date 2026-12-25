/*
  The app's data store. It keeps one AppData object in memory, saves it after every change,
  and lets React subscribe (see hooks.ts) so every screen updates together.
  Data is never changed in place: each action builds a new AppData object, which is how
  React can tell something changed.

  Saving writes about 1 MB of JSON after a year of study, which takes a phone tens of
  milliseconds. So it happens just after the screen has updated (after the next frame), and
  changes made in the meantime are saved together. When the page is hidden or left, anything
  still waiting is saved at once, so nothing is lost.
*/
import { todayString } from '../lib/date.ts'
import type { DateString } from '../lib/date.ts'
import { gradeForQuizAnswer, gradeProgress, isDue, knownProgress, newProgress, unmarkedProgress } from '../lib/srs.ts'
import type { GradeResult } from '../lib/srs.ts'
import { createStorage, emptyAppData, exportAppData, getDefaultBackend, importAppData, sanitizeSettings } from '../lib/storage.ts'
import type { AppData, DayActivity, ProgressStorage, Settings } from '../lib/storage.ts'
import type { Grade } from '../lib/types.ts'

export type ImportResult = { ok: true; itemCount: number } | { ok: false; error: string }

export type Store = ReturnType<typeof createStore>

/** When saves happen. A parameter of createStore, so tests can run them by hand. */
export type SaveTiming = {
  /** Runs `save` a little later. */
  schedule(save: () => void): void
  /** Calls `flush` whenever the page is hidden or left. */
  onLeave(flush: () => void): void
}

/** In the browser: after the next frame, and at once when the page is hidden. Elsewhere (tests): at once. */
export const browserSaveTiming: SaveTiming = {
  schedule(save) {
    if (typeof requestAnimationFrame !== 'function') save()
    // A hidden page draws no frames: save in a moment instead.
    else if (document.visibilityState === 'hidden') setTimeout(save, 0)
    else requestAnimationFrame(() => setTimeout(save, 0))
  },
  onLeave(flush) {
    if (typeof window === 'undefined') return
    // pagehide covers closing and reloading; a phone may close a hidden tab without either.
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush()
    })
  },
}

/** Makes a store. `getToday` and `saveTiming` are parameters so tests can control the date and the saves. */
export function createStore(storage: ProgressStorage, getToday: () => DateString = todayString, saveTiming: SaveTiming = browserSaveTiming) {
  let data: AppData = storage.load()
  const listeners = new Set<() => void>()
  let unsaved = false

  /** Saves the latest data if anything changed since the last save. */
  function flush() {
    if (!unsaved) return
    unsaved = false
    storage.save(data)
  }
  saveTiming.onLeave(flush)

  function commit(next: AppData) {
    data = next
    // One save per batch of changes: a save already waiting will write this data too.
    if (!unsaved) {
      unsaved = true
      saveTiming.schedule(flush)
    }
    for (const listener of listeners) listener()
  }

  function addActivity(activity: AppData['activity'], date: DateString, change: Partial<DayActivity>) {
    const day = activity[date] ?? { newWords: 0, reviews: 0 }
    return {
      ...activity,
      [date]: { newWords: day.newWords + (change.newWords ?? 0), reviews: day.reviews + (change.reviews ?? 0) },
    }
  }

  /** Grades one item (see gradeItem below). */
  function grade(id: string, value: Grade): GradeResult {
    const today = getToday()
    const current = data.progress[id] ?? newProgress()
    const result = gradeProgress(current, value, today)
    if (result.progress === current) return result // nothing changed (known, or graded already today)
    commit({
      ...data,
      progress: { ...data.progress, [id]: result.progress },
      activity: addActivity(data.activity, today, { reviews: 1 }),
    })
    return result
  }

  /** See gradeConjugationAnswer and gradeGrammarAnswer below. */
  function gradeScheduledAnswer(id: string, correct: boolean): GradeResult {
    const current = data.progress[id] ?? newProgress()
    if (correct && current.status !== 'new' && !isDue(current, getToday())) return { progress: current, requeue: false }
    return grade(id, gradeForQuizAnswer(correct))
  }

  return {
    /** For useSyncExternalStore: the current data (same object until something changes). */
    getSnapshot: (): AppData => data,
    subscribe(listener: () => void): () => void {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    getToday,

    /** Saves at once whatever is waiting to be saved. */
    saveNow: flush,

    /**
     * Grades one item. Returns { progress, requeue }: when requeue is true (after Again)
     * the UI should show the card again later in this session. Known items are ignored.
     * Quiz answers: wrong = 'again', right = 'good' (see gradeForQuizAnswer in srs.ts).
     */
    gradeItem: grade,

    /**
     * A quiz answer updates the schedule: wrong = Again, right = Good (spec section 7).
     * In a practice quiz (a section quiz, the tricky-words drill) a right answer on a word
     * that is not due yet changes nothing: answering early should not push the word far away.
     * A wrong answer always counts.
     */
    gradeQuizAnswer(id: string, correct: boolean, practice = false): GradeResult {
      const current = data.progress[id] ?? newProgress()
      if (correct && practice && !isDue(current, getToday())) return { progress: current, requeue: false }
      return grade(id, gradeForQuizAnswer(correct))
    },

    /**
     * A conjugation answer. A new conjugation is scheduled by either answer (it is never
     * due, so the practice rule would otherwise drop a right one); a started one that is
     * not due yet is practice.
     */
    gradeConjugationAnswer: gradeScheduledAnswer,

    /** A lesson question or drill sentence: scheduled exactly like a conjugation. */
    gradeGrammarAnswer: gradeScheduledAnswer,

    /** Drops the progress of items that no longer exist (a reworded lesson question). */
    forgetItems(ids: readonly string[]) {
      const gone = ids.filter((id) => id in data.progress)
      if (gone.length === 0) return
      const progress = { ...data.progress }
      for (const id of gone) delete progress[id]
      commit({ ...data, progress })
    },

    /** "I already know these": they skip learning and are never due. */
    markKnown(ids: readonly string[]) {
      const progress = { ...data.progress }
      for (const id of ids) progress[id] = knownProgress()
      commit({ ...data, progress })
    },

    /** Undo markKnown: the items become new again. Items that are not known are left alone. */
    unmarkKnown(ids: readonly string[]) {
      const progress = { ...data.progress }
      for (const id of ids) {
        const current = progress[id]
        if (!current) continue
        const updated = unmarkedProgress(current)
        if (updated.status === 'new') delete progress[id]
        else progress[id] = updated
      }
      commit({ ...data, progress })
    },

    /** Changes some settings. Bad values are corrected (for example opacity is kept within 0 to 15). */
    updateSettings(patch: Partial<Settings>) {
      commit({ ...data, settings: sanitizeSettings({ ...data.settings, ...patch }) })
    },

    /** Adds to today's "new words learned" count (call when a round of new words is finished). */
    recordNewWordsLearned(count: number) {
      if (!Number.isInteger(count) || count <= 0) return
      commit({ ...data, activity: addActivity(data.activity, getToday(), { newWords: count }) })
    },

    /** All progress, settings and activity as JSON text, for the backup file. */
    exportProgress(): string {
      return exportAppData(data)
    },

    /** Replaces everything with the contents of a backup file. A bad file changes nothing. */
    importProgress(json: string): ImportResult {
      const result = importAppData(json)
      if (!result.ok) return result
      commit(result.data)
      return { ok: true, itemCount: Object.keys(result.data.progress).length }
    },

    /** Deletes everything (used by a "reset" button, if any). */
    resetAll() {
      commit(emptyAppData())
    },
  }
}

/** The one store the app uses. */
export const store: Store = createStore(createStorage(getDefaultBackend()))

/* Actions bound to the app's store, so screens can simply import and call them. */
export const gradeItem = store.gradeItem
export const gradeQuizAnswer = store.gradeQuizAnswer
export const gradeConjugationAnswer = store.gradeConjugationAnswer
export const gradeGrammarAnswer = store.gradeGrammarAnswer
export const forgetItems = store.forgetItems
export const markKnown = store.markKnown
export const unmarkKnown = store.unmarkKnown
export const updateSettings = store.updateSettings
export const recordNewWordsLearned = store.recordNewWordsLearned
export const exportProgress = store.exportProgress
export const importProgress = store.importProgress
export const resetAll = store.resetAll
