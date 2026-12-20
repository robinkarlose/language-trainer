import PageHeader from '../components/PageHeader.tsx'
import { surface } from '../components/ui.ts'
import { LANGUAGES } from '../languages/index.ts'
import { useBackgroundPhotos } from '../lib/backgrounds.ts'

const linkClass = 'text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent'
const headingClass = 'text-sm font-semibold tracking-widest text-fg-muted uppercase'

export default function CreditsPage() {
  const photos = useBackgroundPhotos()
  return (
    <>
      <PageHeader title="Credits" back={{ to: '/', label: 'Home' }} />

      <div className="space-y-10">
        {Object.values(LANGUAGES).map((language) => (
          <section key={language.code} aria-labelledby={`data-heading-${language.code}`}>
            <h2 id={`data-heading-${language.code}`} className={headingClass}>
              {language.name} word data
            </h2>
            <ul className="mt-3 space-y-3">
              {language.sources.map((source) => (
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
        ))}

        <section aria-labelledby="other-heading">
          <h2 id="other-heading" className={headingClass}>
            Audio and photos
          </h2>
          <div className="mt-3 space-y-2 text-fg-muted">
            <p>Pronunciation uses your browser’s built-in voices (the Web Speech API).</p>
            <p>
              The background photos come from Wikimedia Commons, under the licenses below. They were cropped and
              resized for this app; the cropped versions keep the same licenses.
            </p>
          </div>
          {photos.length > 0 && (
            <ul className="mt-4 space-y-2">
              {photos.map((photo) => (
                <li key={photo.file} className={`${surface} px-4 py-3 text-sm`}>
                  <a href={photo.sourceUrl} target="_blank" rel="noreferrer" className={linkClass}>
                    {photo.title}
                  </a>
                  <span className="text-fg-muted">
                    {' '}
                    by {photo.author},{' '}
                    {photo.licenseUrl ? (
                      <a href={photo.licenseUrl} target="_blank" rel="noreferrer" className={linkClass}>
                        {photo.license}
                      </a>
                    ) : (
                      photo.license
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  )
}
