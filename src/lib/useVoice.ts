/*
  The voice the browser will speak a language with. Voices load in the background in some
  browsers, so the answer can change from none to a voice a moment after the page opens; a
  browser with no voice for the language (or no speech at all) keeps answering undefined.
*/
import { useEffect, useState } from 'react'
import { bestVoice, speechSupported } from './speech.ts'

/** The best voice's name for a language code such as "fr-FR", or undefined while there is none. */
export function useVoiceName(lang: string): string | undefined {
  const [name, setName] = useState(() => bestVoice(lang)?.name)
  useEffect(() => {
    if (!speechSupported()) return
    const update = () => setName(bestVoice(lang)?.name)
    update()
    window.speechSynthesis.addEventListener('voiceschanged', update)
    // Some browsers fill the list without the event.
    const timers = [500, 2000].map((delay) => setTimeout(update, delay))
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', update)
      for (const timer of timers) clearTimeout(timer)
    }
  }, [lang])
  return name
}
