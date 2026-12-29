/** Reading aloud with the voices of the browser. It is extra help: without a voice, nothing happens. */

/** Bokmål first, then nynorsk, then the wider tag some voices use. */
const NORWEGIAN = ['nb', 'nn', 'no'];

/** A voice on the device is preferred, because it needs no network. */
export function pickNorwegianVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const rank = (voice: SpeechSynthesisVoice): number =>
    2 * NORWEGIAN.indexOf(voice.lang.toLowerCase().split(/[-_]/)[0]!) + (voice.localService ? 0 : 1);
  return voices.filter((voice) => rank(voice) >= 0).sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export const canSpeak = (): boolean => typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;

// Chrome loads its voices only after somebody asks for them.
if (canSpeak()) window.speechSynthesis.getVoices();

/** False when the voices are known and none of them is Norwegian: an English one makes nonsense of the words. */
export function canReadNorwegian(): boolean {
  if (!canSpeak()) return false;
  const voices = window.speechSynthesis.getVoices();
  return voices.length === 0 || pickNorwegianVoice(voices) !== null;
}

/** Calls back when the browser has found its voices. */
export function followVoices(onChange: () => void): () => void {
  if (!canSpeak()) return () => undefined;
  const synth = window.speechSynthesis;
  synth.addEventListener?.('voiceschanged', onChange);
  return () => synth.removeEventListener?.('voiceschanged', onChange);
}

/** Reads a Norwegian text aloud, and stops whatever was being read. */
export function speak(text: string): void {
  if (!canReadNorwegian()) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = pickNorwegianVoice(synth.getVoices());
  utterance.voice = voice;
  utterance.lang = voice?.lang ?? 'nb-NO';
  utterance.rate = 0.95;
  synth.speak(utterance);
}

export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel();
}
