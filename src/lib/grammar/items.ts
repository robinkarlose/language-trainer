/*
  The grammar items of the Daily Review: a lesson's questions and the "tense in context"
  sentences. Their progress is saved by id, so this finds each id's content again.
*/
import { drillItemId, lessonItemId, type LanguageCode } from '../../languages/codes.ts'
import type { AnswerResult } from '../answers.ts'
import { BLANK } from '../quiz/blank.ts'
import { shuffle, type Rng } from '../quiz/random.ts'
import type { Question } from '../quiz/types.ts'
import type { ItemProgress } from '../srs.ts'
import { plainText, sameAnswer } from './text.ts'
import type {
  DrillItem,
  DrillQuestion,
  DrillSet,
  GrammarLesson,
  GrammarPack,
  GrammarTopic,
  LessonQuestion,
  MissedGrammar,
} from './types.ts'

export type GrammarItem =
  | { kind: 'lesson'; topic: GrammarTopic; lesson: GrammarLesson; question: LessonQuestion }
  | { kind: 'drill'; set: DrillSet; item: DrillItem }

/** Every grammar item there is, by id. */
export function indexGrammarItems(
  language: LanguageCode,
  topics: readonly GrammarTopic[],
  sets: readonly DrillSet[],
): Map<string, GrammarItem> {
  const index = new Map<string, GrammarItem>()
  for (const topic of topics) {
    for (const lesson of topic.lessons) {
      for (const question of lesson.questions) {
        index.set(lessonItemId(language, topic.slug, lesson.slug, question.prompt), { kind: 'lesson', topic, lesson, question })
      }
    }
  }
  for (const set of sets) {
    for (const item of set.items) index.set(drillItemId(language, set.slug, item.id), { kind: 'drill', set, item })
  }
  return index
}

/**
 * Saved ids whose question is gone (reworded or removed). Only ids of a topic or set that did
 * load: a file that is missing must not lose any progress.
 */
export function orphanedIds(
  ids: readonly string[],
  index: ReadonlyMap<string, GrammarItem>,
  topics: readonly GrammarTopic[],
  sets: readonly DrillSet[],
): string[] {
  const loaded = new Set([...topics.map((topic) => `lesson:${topic.slug}`), ...sets.map((set) => `drill:${set.slug}`)])
  return ids.filter((id) => {
    const [, kind, container] = id.split(':')
    return !index.has(id) && loaded.has(`${kind}:${container}`)
  })
}

/** A lesson's question as a review question, with its explanation after the answer. */
export function lessonReviewQuestion(
  id: string,
  { topic, lesson, question }: Extract<GrammarItem, { kind: 'lesson' }>,
  rng: Rng,
): DrillQuestion {
  const prompt = plainText(question.prompt)
  const answer = plainText(question.answer)
  const accepted = question.type === 'blank' ? [question.answer, ...(question.accept ?? [])] : [question.answer]
  const check = (response: string): AnswerResult => ({
    kind: sameAnswer(response, accepted.map(plainText)) ? 'correct' : 'wrong',
    expected: answer,
  })
  // An elided answer joins the next word: "parce qu'elle", not "parce qu' elle".
  const gap = /['’]$/.test(answer) ? new RegExp(`${BLANK} ?`) : BLANK
  const filled = prompt.replace(gap, () => `**${answer}**`)
  const asked: Question = {
    id,
    type: question.type === 'choice' ? 'lesson-choice' : 'lesson-type',
    wordId: id,
    prompt: { instruction: `${topic.title} · ${lesson.title}`, text: prompt, translation: question.en, sentence: true },
    input: question.type === 'choice' ? 'choice' : 'text',
    options: question.type === 'choice' ? shuffle(question.options.map(plainText), rng) : [],
    answer,
    feedback: { sentence: prompt.includes(BLANK) ? filled : undefined, note: question.explanation },
    check,
  }
  return {
    question: asked,
    missed: {
      text: filled.replaceAll('**', ''),
      detail: `${topic.title} · ${lesson.title}`,
      to: `/grammar/topics/${topic.slug}/${lesson.slug}`,
    },
  }
}

/** The Daily Review's grammar questions: one per due item, shuffled. */
export function grammarReview(
  pack: Pick<GrammarPack, 'drillQuestion'>,
  index: ReadonlyMap<string, GrammarItem>,
  ids: readonly string[],
  progress: Record<string, ItemProgress>,
  rng: Rng,
): { questions: Question[]; missed: Map<string, MissedGrammar> } {
  const built = ids.flatMap((id) => {
    const entry = index.get(id)
    if (!entry) return []
    if (entry.kind === 'lesson') return [lessonReviewQuestion(id, entry, rng)]
    const kind = (progress[id]?.status ?? 'new') === 'new' ? 'choice' : 'type'
    return pack.drillQuestion(entry.set, entry.item, kind, rng) ?? []
  })
  return {
    questions: shuffle(
      built.map((entry) => entry.question),
      rng,
    ),
    missed: new Map(built.map((entry) => [entry.question.wordId, entry.missed])),
  }
}
