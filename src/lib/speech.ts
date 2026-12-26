/*
  Pronunciation with the browser's built-in voices (Web Speech API, spec section 7).
  speak() picks the best voice it can find for the language: a voice for the exact
  language code (fr-FR) before other variants (fr-CA), and natural-sounding voices
  (Edge's "Natural" and Google's online voices) before robotic ones.
*/

/** Words in voice names that usually mean a natural-sounding voice. */
const GOOD_VOICE_HINTS = [/natural/i, /neural/i, /premium/i, /enhanced/i, /google/i, /online/i]

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window
}

/** Voices load in the background in some browsers; ask early so they are ready on the first click. */
if (speechSupported()) {
  window.speechSynthesis.getVoices()
  window.speechSynthesis.addEventListener?.('voiceschanged', () => window.speechSynthesis.getVoices())
}

function voiceScore(voice: SpeechSynthesisVoice, lang: string): number {
  const voiceLang = voice.lang.replace('_', '-').toLowerCase()
  let score = voiceLang === lang.toLowerCase() ? 10 : 0
  for (const hint of GOOD_VOICE_HINTS) if (hint.test(voice.name)) score += 3
  if (voice.default) score += 1
  return score
}

/** The best installed voice for a language code such as "fr-FR", or undefined if there is none. */
export function bestVoice(lang: string): SpeechSynthesisVoice | undefined {
  if (!speechSupported()) return undefined
  const base = lang.split('-')[0].toLowerCase()
  const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(base))
  return voices.sort((a, b) => voiceScore(b, lang) - voiceScore(a, lang))[0]
}

/** The rate for a slower repeat (listen and write). */
export const SLOW_RATE = 0.7

/** Says `text` in the language `lang` (e.g. "fr-FR"), stopping anything still being said. */
export function speak(text: string, lang: string, rate = 0.95): void {
  if (!speechSupported() || text.trim() === '') return
  const synth = window.speechSynthesis
  synth.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.lang = lang
  const voice = bestVoice(lang)
  if (voice) utterance.voice = voice
  utterance.rate = rate
  synth.speak(utterance)
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel()
}
