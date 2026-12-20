import PageHeader from '../components/PageHeader.tsx'
import { surface } from '../components/ui.ts'

const DATA_SOURCES = [
  {
    name: 'Lexique 3.83',
    by: 'Boris New and Christophe Pallier',
    use: 'Word frequencies from French film subtitles and books, plus lemmas, parts of speech and gender.',
    url: 'https://lexique.org',
    license: 'CC BY-SA 4.0',
    licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
  },
  {
    name: 'FLELex',
    by: 'Thomas François, Núria Gala, Patrick Watrin and Cédrick Fairon (CENTAL, UCLouvain)',
    use: 'CEFR levels (A1 to C2) for French words.',
    url: 'https://cental.uclouvain.be/cefrlex/flelex/',
    license: 'CC BY-NC-SA 4.0 (non-commercial use only)',
    licenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  },
]

const linkClass = 'text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent'

export default function CreditsPage() {
  return (
    <>
      <PageHeader title="Credits" back={{ to: '/', label: 'Home' }} />

      <section aria-labelledby="data-heading">
        <h2 id="data-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
          Word data
        </h2>
        <ul className="mt-3 space-y-3">
          {DATA_SOURCES.map((source) => (
            <li key={source.name} className={`${surface} p-5`}>
              <h3 className="font-display text-xl text-fg">
                <a href={source.url} target="_blank" rel="noreferrer" className={linkClass}>
                  {source.name}
                </a>
              </h3>
              <p className="mt-1 text-sm text-fg-muted">{source.by}</p>
              <p className="mt-3 text-fg">{source.use}</p>
              <p className="mt-2 text-sm text-fg-muted">
                License:{' '}
                <a href={source.licenseUrl} target="_blank" rel="noreferrer" className={linkClass}>
                  {source.license}
                </a>
              </p>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="other-heading" className="mt-10">
        <h2 id="other-heading" className="text-sm font-semibold tracking-widest text-fg-muted uppercase">
          Audio and photos
        </h2>
        <div className="mt-3 space-y-2 text-fg-muted">
          <p>Pronunciation uses your browser’s built-in French voice (the Web Speech API).</p>
          <p>The background photos and their authors will be listed here once they are added.</p>
        </div>
      </section>
    </>
  )
}
