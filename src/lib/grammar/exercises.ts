/*
  A lesson's exercises (translate, fix the mistake, rewrite) as rounds and review questions.
  Language-neutral: the language's GrammarPack gives the content and its sentence rules.

  Rounds work like the "tense in context" drills (drills.ts): 10 items, the due ones first, then
  new ones, then started ones as practice. A new translate item is built from word tiles; once
  started it is typed (always typed in the Daily Review). Fix items are typed into a box that
  starts with the wrong sentence. "Listen and write" says translate sentences aloud for the
  learner to write down; it is practice only and never scheduled.
*/
import { exerciseItemId, type LanguageCode } from '../../languages/codes.ts'
import type { DateString } from '../date.ts'
import { shuffle, type Rng } from '../quiz/random.ts'
import type { Question } from '../quiz/types.ts'
import type { ItemProgress } from '../srs.ts'
import { DRILL_SIZE, drillCounts, drillSession } from './drills.ts'
import { checkSentence } from './sentenceCheck.ts'
import { checkTiles, sentenceTiles, shuffleTiles } from './tiles.ts'
import type {
  DrillQuestion,
  ExerciseKind,
  ExerciseRoundKind,
  FixItem,
  GrammarTopic,
  MissedGrammar,
  RewriteItem,
  SentenceRules,
  TopicExercises,
  TranslateItem,
} from './types.ts'

export const EXERCISE_KINDS: readonly ExerciseKind[] = ['translate', 'fix', 'rewrite']
export const ROUND_KINDS: readonly ExerciseRoundKind[] = [...EXERCISE_KINDS, 'listen']

/** As the buttons and instructions say them. */
export const KIND_LABELS: Record<ExerciseRoundKind, string> = {
  translate: 'Translate',
  fix: 'Fix the mistake',
  rewrite: 'Rewrite',
  listen: 'Listen and write',
}

export const isRoundKind = (value: string | undefined): value is ExerciseRoundKind => ROUND_KINDS.includes(value as ExerciseRoundKind)

/** One exercise item, with where it comes from. */
export type ExerciseEntry = {
  topic: string
  lesson: string
  /** From the topics; the slug when the topic or lesson is missing there */
  topicTitle: string
  lessonTitle: string
} & ({ kind: 'translate'; item: TranslateItem } | { kind: 'fix'; item: FixItem } | { kind: 'rewrite'; item: RewriteItem })

/** Every exercise item by id, in the file's order: topics, their lessons, then translate, fix, rewrite. */
export function indexExercises(
  language: LanguageCode,
  topics: readonly GrammarTopic[],
  exercises: readonly TopicExercises[],
): Map<string, ExerciseEntry> {
  const index = new Map<string, ExerciseEntry>()
  for (const { topic, lessons } of exercises) {
    const written = topics.find((entry) => entry.slug === topic)
    for (const { lesson, translate, fix, rewrite } of lessons) {
      // Indexed even when the lesson is missing from the topics, so its progress is never dropped as gone.
      const where = {
        topic,
        lesson,
        topicTitle: written?.title ?? topic,
        lessonTitle: written?.lessons.find((entry) => entry.slug === lesson)?.title ?? lesson,
      }
      const add = (entry: ExerciseEntry) => index.set(exerciseItemId(language, topic, lesson, entry.item.id), entry)
      for (const item of translate) add({ ...where, kind: 'translate', item })
      for (const item of fix) add({ ...where, kind: 'fix', item })
      for (const item of rewrite) add({ ...where, kind: 'rewrite', item })
    }
  }
  return index
}

/** Which items: one lesson, one topic, or everything. */
export type ExerciseScope = { topic?: string; lesson?: string }

/**
 * The ids of one kind ("listen" uses the translate items) in a scope. A topic's lessons take
 * turns (the first item of each lesson, then the second...), so its new items mix the lessons.
 */
export function exerciseIds(index: ReadonlyMap<string, ExerciseEntry>, scope: ExerciseScope, kind: ExerciseRoundKind): string[] {
  const wanted = kind === 'listen' ? 'translate' : kind
  const ids = [...index].filter(
    ([, entry]) =>
      entry.kind === wanted && (!scope.topic || entry.topic === scope.topic) && (!scope.lesson || entry.lesson === scope.lesson),
  )
  if (!scope.topic || scope.lesson) return ids.map(([id]) => id)
  const byLesson = new Map<string, string[]>()
  for (const [id, entry] of ids) byLesson.set(entry.lesson, [...(byLesson.get(entry.lesson) ?? []), id])
  const lists = [...byLesson.values()]
  const turns: string[] = []
  for (let turn = 0; lists.some((list) => turn < list.length); turn++) {
    for (const list of lists) if (turn < list.length) turns.push(list[turn])
  }
  return turns
}

type Progress = Record<string, ItemProgress>
const isNew = (progress: Progress, id: string) => (progress[id]?.status ?? 'new') === 'new'

export type ExerciseCount = { total: number; due: number; fresh: number }

/** How many items of each kind a scope has, and how many are due and new ("listen": the translate items). */
export function exerciseCounts(
  index: ReadonlyMap<string, ExerciseEntry>,
  scope: ExerciseScope,
  progress: Progress,
  today: DateString,
): Record<ExerciseRoundKind, ExerciseCount> {
  const count = (kind: ExerciseRoundKind) => {
    const ids = exerciseIds(index, scope, kind)
    return { total: ids.length, ...drillCounts(ids, progress, today) }
  }
  const translate = count('translate')
  return { translate, fix: count('fix'), rewrite: count('rewrite'), listen: translate }
}

/**
 * Every scheduled item for the "Mixed" round, the new ones in a random order that starts with
 * the lessons the learner has studied (answered a quick-practice question or an exercise of).
 */
export function mixedIds(language: LanguageCode, index: ReadonlyMap<string, ExerciseEntry>, progress: Progress, rng: Rng): string[] {
  const studied = new Set<string>()
  for (const id of Object.keys(progress)) {
    const [code, kind, topic, lesson] = id.split(':')
    if (code === language && (kind === 'lesson' || kind === 'ex') && !isNew(progress, id)) studied.add(`${topic}:${lesson}`)
  }
  const ids = [...index.keys()]
  const fresh = shuffle(
    ids.filter((id) => isNew(progress, id)),
    rng,
  )
  const inStudied = (id: string) => {
    const entry = index.get(id)
    return entry !== undefined && studied.has(`${entry.topic}:${entry.lesson}`)
  }
  return [...fresh.filter(inStudied), ...fresh.filter((id) => !inStudied(id)), ...ids.filter((id) => !isNew(progress, id))]
}

/** How a translate item is asked: built from tiles, typed, or heard and written down. Fix and rewrite items are always typed. */
export type ExerciseMode = 'tiles' | 'type' | 'listen'

/** One or two tiles are no puzzle ("Servez-vous !"): such a short sentence is typed from the start. */
const MIN_TILES = 3

/** The question for one item, with what the results screen lists when it is missed. */
export function exerciseQuestion(id: string, entry: ExerciseEntry, mode: ExerciseMode, rules: SentenceRules, rng: Rng): DrillQuestion {
  const where = entry.lessonTitle
  const missed = (text: string, kind: ExerciseRoundKind): MissedGrammar => ({
    text,
    detail: `${KIND_LABELS[kind]} · ${where}`,
    to: `/grammar/topics/${entry.topic}/${entry.lesson}`,
  })
  const base = { wordId: id, options: [] as string[] }

  if (entry.kind === 'fix') {
    const { item } = entry
    const question: Question = {
      ...base,
      id: `fix:${id}`,
      type: 'ex-fix',
      prompt: { instruction: `${KIND_LABELS.fix} · ${where}`, text: item.wrong, sentence: true },
      input: 'sentence',
      initial: item.wrong,
      answer: item.right,
      feedback: { sentence: item.right, note: item.why },
      check: (typed) => checkSentence(typed, [item.right, ...(item.also ?? [])], { rules, given: item.wrong }),
    }
    return { question, missed: missed(item.right, 'fix') }
  }

  if (entry.kind === 'rewrite') {
    const { item } = entry
    const question: Question = {
      ...base,
      id: `rewrite:${id}`,
      type: 'ex-rewrite',
      prompt: { instruction: `${KIND_LABELS.rewrite} · ${where}`, task: item.task, text: item.from, sentence: true },
      input: 'sentence',
      answer: item.fr,
      feedback: { sentence: item.fr, note: item.note },
      check: (typed) => checkSentence(typed, [item.fr, ...(item.also ?? [])], { rules, given: item.from }),
    }
    return { question, missed: missed(item.fr, 'rewrite') }
  }

  const { item } = entry
  const accepted = [item.fr, ...(item.also ?? [])]
  const hint = item.hint && `(${item.hint})`
  if (mode === 'listen') {
    const question: Question = {
      ...base,
      id: `listen:${id}`,
      type: 'ex-listen',
      prompt: { instruction: `${KIND_LABELS.listen} · ${where}`, speak: item.fr, audioOnly: true },
      input: 'sentence',
      answer: item.fr,
      // The English was not shown: it comes with the answer.
      feedback: { sentence: item.fr, translation: item.en, note: item.note },
      // What was said, not another way of saying it.
      check: (typed) => checkSentence(typed, [item.fr], { rules }),
    }
    return { question, missed: missed(item.fr, 'listen') }
  }
  // The English stays on screen above the answer, so the feedback does not repeat it.
  const feedback = { sentence: item.fr, note: item.note }
  const tiles = mode === 'tiles' ? sentenceTiles(item.fr) : []
  const question: Question =
    tiles.length >= MIN_TILES
      ? {
          ...base,
          id: `tiles:${id}`,
          type: 'ex-tiles',
          prompt: { instruction: `Build the sentence · ${where}`, text: item.en, hint, sentence: true },
          input: 'tiles',
          options: shuffleTiles(tiles, rng),
          answer: item.fr,
          feedback,
          check: (response) => checkTiles(response, accepted),
        }
      : {
          ...base,
          id: `translate:${id}`,
          type: 'ex-translate',
          prompt: { instruction: `${KIND_LABELS.translate} · ${where}`, text: item.en, hint, sentence: true },
          input: 'sentence',
          answer: item.fr,
          feedback,
          check: (typed) => checkSentence(typed, accepted, { rules }),
        }
  return { question, missed: missed(item.fr, 'translate') }
}

export type ExerciseRound = {
  questions: Question[]
  missed: Map<string, MissedGrammar>
  /** False for "listen": the answers never move the schedule */
  graded: boolean
}

/**
 * A round of `ids` (exerciseIds or mixedIds): due first, then new, then practice, as drillSession
 * picks them. A new translate item is built from tiles; started ones are typed. "listen" asks
 * 10 translate sentences at random.
 */
export function exerciseRound(
  index: ReadonlyMap<string, ExerciseEntry>,
  ids: readonly string[],
  kind: ExerciseRoundKind | 'mixed',
  progress: Progress,
  today: DateString,
  rules: SentenceRules,
  rng: Rng,
): ExerciseRound {
  const picks =
    kind === 'listen'
      ? shuffle(ids, rng)
          .slice(0, DRILL_SIZE)
          .map((id) => ({ id, mode: 'listen' as const }))
      : drillSession(ids, progress, today, rng).map((pick) => ({ id: pick.id, mode: pick.kind === 'choice' ? ('tiles' as const) : ('type' as const) }))
  const built = picks.flatMap(({ id, mode }) => {
    const entry = index.get(id)
    return entry ? [exerciseQuestion(id, entry, mode, rules, rng)] : []
  })
  return {
    questions: built.map((entry) => entry.question),
    missed: new Map(built.map((entry) => [entry.question.wordId, entry.missed])),
    graded: kind !== 'listen',
  }
}
