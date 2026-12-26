import { Link } from 'react-router'
import Section from '../../components/grammar/Section.tsx'
import TagPill from '../../components/grammar/TagPill.tsx'
import PageHeader from '../../components/PageHeader.tsx'
import { buttonPrimary, buttonSecondary, interactiveSurface } from '../../components/ui.ts'
import type { Recipe, TenseInfo } from '../../lib/grammar/types.ts'
import { useGrammar } from '../../lib/grammar/useGrammar.ts'
import { useDueCount, useLanguage, useSettings } from '../../state/index.ts'

const recipeLine = (recipe: Recipe) => `${recipe.parts.join(' + ')} ${recipe.sign ?? '='} ${recipe.result}`

export default function GrammarHomePage() {
  const pack = useGrammar()
  const language = useLanguage()
  const due = useDueCount(undefined, 'conjugation')
  const grammarDue = useDueCount(undefined, 'grammar')
  // A grammar cap of 0 leaves grammar questions out of the Daily Review.
  const reviewsGrammar = useSettings().grammarReviewCap > 0
  const others = pack.moods
    .map((mood) => ({ mood, tenses: pack.tenses.filter((tense) => tense.mood === mood.id && !tense.top4) }))
    .filter((entry) => entry.tenses.length > 0)

  const tenseLink = (tense: TenseInfo) => (
    <li key={tense.slug}>
      <Link to={`/grammar/tenses/${tense.slug}`} className={`${interactiveSurface} flex min-h-11 items-center justify-between gap-2 px-4 py-2`}>
        <span lang={language.code} className="min-w-0 text-fg">
          {tense.name}
        </span>
        <TagPill tag={tense.tag} />
      </Link>
    </li>
  )
  const card = (to: string, title: string, text?: string) => (
    <li key={to}>
      <Link to={to} className={`${interactiveSurface} h-full p-4`}>
        <p className="font-display text-xl text-fg">{title}</p>
        {text && <p className="mt-1 text-sm text-fg-muted">{text}</p>}
      </Link>
    </li>
  )

  return (
    <div className="space-y-10">
      <div>
        <PageHeader title="Grammar" subtitle={`The ${language.name} tenses, verbs and the rest of the grammar, starting with the four you need most.`} />
        <ul className="grid gap-4 sm:grid-cols-2">
          {pack.tenses
            .filter((tense) => tense.top4)
            .map((tense) => (
              <li key={tense.slug}>
                <Link to={`/grammar/tenses/${tense.slug}`} className={`${interactiveSurface} h-full p-6`}>
                  <p className="text-xs font-semibold tracking-widest text-accent uppercase">{tense.english}</p>
                  <h2 lang={language.code} className="mt-2 font-display text-2xl text-fg">
                    {tense.name}
                  </h2>
                  <p lang={language.code} className="mt-2 text-fg-muted">
                    {recipeLine(tense.recipe)}
                  </p>
                </Link>
              </li>
            ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Link to="/grammar/practice" className={buttonPrimary}>
            Practise
            {due > 0 && <span className="rounded-full bg-accent-fg/15 px-2 py-0.5 text-xs font-semibold tabular-nums">{due} due</span>}
          </Link>
          {reviewsGrammar && grammarDue > 0 && (
            <Link to="/review" className={buttonSecondary}>
              Review grammar
              <span className="text-sm text-fg-muted tabular-nums">{grammarDue} due</span>
            </Link>
          )}
        </div>
      </div>

      {others.map(({ mood, tenses }) => (
        <Section key={mood.id} title={mood.name}>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{tenses.map(tenseLink)}</ul>
        </Section>
      ))}

      <Section title="Verbs">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {pack.groups.map((group) => card(`/grammar/groups/${group.number}`, `Group ${group.number}`, group.title.replace(/^Group \d:\s*/, '')))}
          {card('/grammar/verbs', 'Top 50 irregular verbs', 'Most common first')}
        </ul>
      </Section>

      <Section title="When to use what">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pack.guides.map((guide) => card(`/grammar/guides/${guide.slug}`, guide.title))}
        </ul>
      </Section>

      <Section title="Tense in context">
        <ul className="grid gap-3">
          {card('/grammar/drills', 'Choose the tense', 'Whole sentences: decide which tense fits, then give the form.')}
        </ul>
      </Section>

      <Section title="Exercises">
        <ul className="grid gap-3">
          {card('/grammar/exercises', 'Translate, fix and rewrite', 'Whole sentences for every lesson: from English, with one mistake to correct, or to rewrite as asked.')}
        </ul>
      </Section>

      <Section title="Grammar topics">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pack.topicOutline.filter((topic) => !topic.level).map((topic) => card(`/grammar/topics/${topic.slug}`, topic.title))}
        </ul>
      </Section>

      <Section title="Toward C1">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {pack.topicOutline.filter((topic) => topic.level === 'c1').map((topic) => card(`/grammar/topics/${topic.slug}`, topic.title))}
        </ul>
      </Section>

      <p className="text-sm text-fg-muted">{pack.countNote}</p>
    </div>
  )
}
