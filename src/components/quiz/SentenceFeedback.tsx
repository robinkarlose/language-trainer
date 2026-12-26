/*
  Feedback on a typed sentence (the exercises): the learner's sentence over the model answer,
  the words that differ marked in each (in colour and underlined, so not by colour alone), and
  the note for a determiner with the other gender, which still counts as right.
*/
import { Fragment } from 'react'
import type { DiffPart, WordDiff } from '../../lib/wordDiff.ts'
import { useLanguage } from '../../state/index.ts'
import SpeakButton from '../SpeakButton.tsx'

const MARK = {
  typed: 'rounded bg-bad/20 px-0.5 text-fg underline decoration-bad decoration-2 underline-offset-4',
  model: 'rounded bg-good/20 px-0.5 text-fg underline decoration-good decoration-2 underline-offset-4',
}

function Parts({ parts, side }: { parts: readonly DiffPart[]; side: keyof typeof MARK }) {
  return parts.map((part, index) => (
    <Fragment key={index}>
      {index > 0 && part.space}
      {part.changed ? <mark className={MARK[side]}>{part.text}</mark> : part.text}
    </Fragment>
  ))
}

/** "Yours" over "Model answer", with a speaker button for the model. */
export function WordDiffView({ diff, model }: { diff: WordDiff; model: string }) {
  const language = useLanguage()
  return (
    <dl className="mt-3 space-y-3" data-diff>
      <div>
        <dt className="text-sm text-fg-muted">Yours</dt>
        <dd lang={language.code} className="text-lg leading-relaxed text-fg">
          <Parts parts={diff.typed} side="typed" />
        </dd>
      </div>
      <div>
        <dt className="text-sm text-fg-muted">Model answer</dt>
        <dd className="flex items-start gap-2">
          <span lang={language.code} className="min-w-0 flex-1 text-lg leading-relaxed text-fg">
            <Parts parts={diff.model} side="model" />
          </span>
          <SpeakButton text={model} />
        </dd>
      </div>
    </dl>
  )
}

/** " The model answer says la table." */
export function GenderNote({ slips }: { slips: readonly string[] }) {
  const language = useLanguage()
  return (
    <span className="font-normal text-fg-muted">
      {' '}
      The model answer says{' '}
      {slips.map((slip, index) => (
        <Fragment key={index}>
          {index > 0 && (index === slips.length - 1 ? ' and ' : ', ')}
          <span lang={language.code} className="text-fg">
            {slip}
          </span>
        </Fragment>
      ))}
      .
    </span>
  )
}
