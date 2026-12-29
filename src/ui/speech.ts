/** Reading aloud with the voices of the browser. It is extra help: without a voice, nothing happens. */

import type { Language } from '../language';

/** For Norwegian: bokmål first, then nynorsk, then the wider tag some voices use. */
const TAGS: Readonly<Record<Language, readonly string[]>> = { nb: ['nb', 'nn', 'no'], en: ['en'] };
const FALLBACK: Readonly<Record<Language, string>> = { nb: 'nb-NO', en: 'en-GB' };

/** A voice on the device is preferred, because it needs no network. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[], language: Language): SpeechSynthesisVoice | null {
  const rank = (voice: SpeechSynthesisVoice): number =>
    2 * TAGS[language].indexOf(voice.lang.toLowerCase().split(/[-_]/)[0]!) + (voice.localService ? 0 : 1);
  return voices.filter((voice) => rank(voice) >= 0).sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

// Chrome loads its voices only after somebody asks for them.
if (canSpeak()) window.speechSynthesis.getVoices();

/** False when the voices are known and none of them has the language: another one makes nonsense of the words. */
export function canRead(language: Language): boolean {
  if (!canSpeak()) return false;
  const voices = window.speechSynthesis.getVoices();
  return voices.length === 0 || pickVoice(voices, language) !== null;
}

/** Calls back when the browser has found its voices. */
export function followVoices(onChange: () => void): () => void {
  if (!canSpeak()) return () => undefined;
  const synth = window.speechSynthesis;
  synth.addEventListener?.('voiceschanged', onChange);
  return () => synth.removeEventListener?.('voiceschanged', onChange);
}

/** Reads a text aloud, and stops whatever was being read. */
export function speak(text: string, language: Language): void {
  if (!canRead(language)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickVoice(synth.getVoices(), language);
  utterance.voice = voice;
  utterance.lang = voice?.lang ?? FALLBACK[language];
  utterance.rate = 0.95;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}
