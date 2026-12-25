/*
  Settings (spec section 10): audio, study numbers, flashcard direction, keyboard shortcuts,
  background photos, and backup: export and import of all progress as a JSON file, plus a reset.
*/
import { useEffect, useRef, useState, type ReactNode } from 'react'
import PageHeader from '../components/PageHeader.tsx'
import { buttonPrimary, buttonSecondary, surface } from '../components/ui.ts'
import { todayString } from '../lib/date.ts'
import { bestVoice, speak, speechSupported } from '../lib/speech.ts'
import { MAX_BACKGROUND_OPACITY, type Settings } from '../lib/storage.ts'
import { exportProgress, importProgress, resetAll, updateSettings, useLanguage, useSettings, useStats } from '../state/index.ts'

const headingClass = 'text-sm font-semibold tracking-widest text-fg-muted uppercase'
const inputClass = 'min-h-11 w-28 rounded-xl border border-line-strong bg-panel px-3 text-fg focus:border-accent focus:outline-none'

export default function SettingsPage() {
  const settings = useSettings()
  const language = useLanguage()

  return (
    <>
      <PageHeader title="Settings" back={{ to: '/', label: 'Home' }} />
      <div className="max-w-2xl space-y-10">
        <Section title="Audio">
          <Toggle
            label="Play words aloud"
            description="Say each word when a flashcard or question shows it."
            checked={settings.audioAutoplay}
            onChange={(audioAutoplay) => updateSettings({ audioAutoplay })}
          />
          <VoiceInfo speechLang={language.speechLang} sample={language.greeting} languageName={language.name} />
        </Section>

        <Section title="Study">
          <NumberSetting
            label="New words per day"
            description="Your daily goal, shown on the home page."
            value={settings.dailyNewGoal}
            min={0}
            max={200}
            onChange={(dailyNewGoal) => updateSettings({ dailyNewGoal })}
          />
          <NumberSetting
            label="Most words in a daily review"
            description="Any more wait until the next day, oldest first."
            value={settings.reviewCap}
            min={1}
            max={500}
            onChange={(reviewCap) => updateSettings({ reviewCap })}
          />
          {language.loadGrammar && (
            <NumberSetting
              label="Most conjugations in a daily review"
              description="Asked after the words. 0 leaves them out."
              value={settings.conjugationReviewCap}
              min={0}
              max={500}
              onChange={(conjugationReviewCap) => updateSettings({ conjugationReviewCap })}
            />
          )}
          {language.loadGrammar && (
            <NumberSetting
              label="Most grammar questions in a daily review"
              description="Lesson questions and tense-in-context sentences, asked last. 0 leaves them out."
              value={settings.grammarReviewCap}
              min={0}
              max={500}
              onChange={(grammarReviewCap) => updateSettings({ grammarReviewCap })}
            />
          )}
          <fieldset>
            <legend className="text-fg">Flashcards show first</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {(
                [
                  ['word-first', `The ${language.name} word`],
                  ['meaning-first', 'The English meaning'],
                ] as [Settings['flashcardDirection'], string][]
              ).map(([value, label]) => (
                <label
                  key={value}
                  className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border px-4 ${
                    settings.flashcardDirection === value ? 'border-accent/70 bg-accent/10 text-fg' : 'border-line text-fg-muted hover:text-fg'
                  }`}
                >
                  <input
                    type="radio"
                    name="flashcard-direction"
                    value={value}
                    checked={settings.flashcardDirection === value}
                    onChange={() => updateSettings({ flashcardDirection: value })}
                    className="accent-accent"
                  />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
          <Toggle
            label="Keyboard shortcuts"
            description="Keys 1 to 4 answer quiz questions and grade flashcards, Space turns a card over, and arrows and letters sort words in quick sort. Enter, Escape and Tab always work."
            checked={settings.keyboardShortcuts}
            onChange={(keyboardShortcuts) => updateSettings({ keyboardShortcuts })}
          />
        </Section>

        <Section title="Background photos">
          <Toggle
            label="Show background photos"
            description="A faint photo of Paris, Versailles or France behind every screen."
            checked={settings.backgroundsEnabled}
            onChange={(backgroundsEnabled) => updateSettings({ backgroundsEnabled })}
          />
          <label className={`block ${settings.backgroundsEnabled ? '' : 'opacity-50'}`}>
            <span className="flex items-baseline justify-between gap-3">
              <span className="text-fg">Photo strength</span>
              <span className="text-sm text-fg-muted tabular-nums">{settings.backgroundOpacity}%</span>
            </span>
            {/* At most 15%: a stronger photo makes the muted text hard to read. h-11: an easy target on a phone. */}
            <input
              type="range"
              min={0}
              max={MAX_BACKGROUND_OPACITY}
              step={1}
              value={settings.backgroundOpacity}
              disabled={!settings.backgroundsEnabled}
              onChange={(event) => updateSettings({ backgroundOpacity: Number(event.target.value) })}
              className="mt-1 h-11 w-full cursor-pointer accent-accent disabled:cursor-default"
            />
          </label>
        </Section>

        <Section title="Backup">
          <Backup />
        </Section>
      </div>
    </>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className={headingClass}>{title}</h2>
      <div className={`${surface} mt-3 space-y-6 p-5 sm:p-6`}>{children}</div>
    </section>
  )
}

type ToggleProps = { label: string; description?: string; checked: boolean; onChange: (checked: boolean) => void }

function Toggle({ label, description, checked, onChange }: ToggleProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="text-fg">{label}</p>
        {description && <p className="mt-0.5 text-sm text-fg-muted">{description}</p>}
      </div>
      {/* A 44px tall target around the 28px track; the focus ring goes round the track. */}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="group -my-2 inline-flex h-11 w-12 shrink-0 cursor-pointer items-center focus-visible:outline-none"
      >
        <span
          className={`inline-flex h-7 w-12 items-center rounded-full border transition-colors group-focus-visible:outline-2 group-focus-visible:outline-offset-2 group-focus-visible:outline-accent ${
            checked ? 'border-accent bg-accent' : 'border-line-strong bg-panel-raised'
          }`}
        >
          <span className={`inline-block h-5 w-5 rounded-full transition-transform ${checked ? 'translate-x-6 bg-accent-fg' : 'translate-x-1 bg-fg-muted'}`} />
        </span>
      </button>
    </div>
  )
}

type NumberSettingProps = {
  label: string
  description: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
}

function NumberSetting({ label, description, value, min, max, onChange }: NumberSettingProps) {
  // Typing is free; the value is saved (and kept within min and max) when it is a whole number.
  const [text, setText] = useState(String(value))
  // When the saved value changes (an import, say), show it.
  const [shownValue, setShownValue] = useState(value)
  if (shownValue !== value) {
    setShownValue(value)
    setText(String(value))
  }
  return (
    <label className="flex items-start justify-between gap-4">
      <span>
        <span className="block text-fg">{label}</span>
        <span className="mt-0.5 block text-sm text-fg-muted">{description}</span>
      </span>
      <input
        type="number"
        inputMode="numeric"
        min={min}
        max={max}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          const number = Number(event.target.value)
          if (event.target.value !== '' && Number.isInteger(number)) onChange(Math.min(max, Math.max(min, number)))
        }}
        onBlur={() => setText(String(value))}
        className={inputClass}
      />
    </label>
  )
}

function VoiceInfo({ speechLang, sample, languageName }: { speechLang: string; sample: string; languageName: string }) {
  const [voiceName, setVoiceName] = useState(() => bestVoice(speechLang)?.name)
  useEffect(() => {
    if (!speechSupported()) return
    const update = () => setVoiceName(bestVoice(speechLang)?.name)
    window.speechSynthesis.addEventListener('voiceschanged', update)
    return () => window.speechSynthesis.removeEventListener('voiceschanged', update)
  }, [speechLang])

  if (!speechSupported()) {
    return <p className="text-sm text-fg-muted">This browser cannot speak, so words have no audio here.</p>
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="text-sm text-fg-muted">
        Voice: <span className="text-fg">{voiceName ?? `your browser’s ${languageName} voice`}</span>
        <br />
        Pronunciation uses the voices built into your browser and device. Edge and Chrome have the most natural ones.
      </p>
      <button type="button" onClick={() => speak(sample, speechLang)} className={buttonSecondary}>
        Test the voice
      </button>
    </div>
  )
}

function Backup() {
  const stats = useStats()
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)

  useEffect(() => {
    if (!confirmingReset) return
    const timer = setTimeout(() => setConfirmingReset(false), 6000)
    return () => clearTimeout(timer)
  }, [confirmingReset])

  function download() {
    const blob = new Blob([exportProgress()], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `language-trainer-progress-${todayString()}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    setMessage({ ok: true, text: 'Progress saved to your downloads.' })
  }

  async function restore(file: File | undefined) {
    if (!file) return
    const result = importProgress(await file.text())
    setMessage(
      result.ok
        ? { ok: true, text: `Progress restored: ${result.itemCount} items.` }
        : { ok: false, text: result.error },
    )
    if (fileInput.current) fileInput.current.value = ''
  }

  return (
    <>
      <p className="text-sm text-fg-muted">
        Your progress lives in this browser only ({stats.wordsLearned} words learned, {stats.known} of them marked as known). Save a
        copy now and then, so clearing the browser never loses it, or to move it to another device.
      </p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={download} className={buttonPrimary}>
          Export progress
        </button>
        <button type="button" onClick={() => fileInput.current?.click()} className={buttonSecondary}>
          Import progress
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(event) => void restore(event.target.files?.[0])}
        />
      </div>
      <p className="text-xs text-fg-muted">Importing replaces the progress in this browser with the file’s.</p>
      {message && (
        <p role="status" className={message.ok ? 'text-good' : 'text-bad'}>
          {message.text}
        </p>
      )}
      <div className="border-t border-line pt-5">
        <button
          type="button"
          onClick={(event) => {
            // The second click of a double click is not a confirmation.
            if (confirmingReset && event.detail <= 1) {
              resetAll()
              setConfirmingReset(false)
              setMessage({ ok: true, text: 'All progress deleted.' })
            } else setConfirmingReset(true)
          }}
          className={`inline-flex min-h-11 cursor-pointer items-center rounded-xl border px-4 text-sm font-medium transition-colors ${
            confirmingReset ? 'border-bad bg-bad/15 text-bad' : 'border-line text-fg-muted hover:border-bad/60 hover:text-bad'
          }`}
        >
          {confirmingReset ? 'Click again to delete everything' : 'Delete all progress'}
        </button>
      </div>
    </>
  )
}
