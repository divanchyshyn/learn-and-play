import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useLanguage, useWords } from '../language/useLanguage';
import { IconButton } from './Button';
import { canRead, followVoices, speak, stopSpeaking } from './speech';
import { WORDS } from './words';

/** Reads a line aloud. For a problem, pass `problemSpeech(problem, language)`. It is not there when the browser cannot speak the language. */
export function ReadAloud({ text }: { text: string }) {
  const language = useLanguage();
  const t = useWords(WORDS);
  useEffect(() => stopSpeaking, [text]);
  const can = useSyncExternalStore(followVoices, useCallback(() => canRead(language), [language]));
  return can ? <IconButton icon="read" label={t.read} onClick={() => speak(text, language)} /> : null;
}
