import { useEffect, useSyncExternalStore } from 'react';
import { IconButton } from './Button';
import { canReadNorwegian, followVoices, speak, stopSpeaking } from './speech';

/** Reads a line aloud. For a problem, pass `problemSpeech(problem)`. It is not there when the browser cannot speak Norwegian. */
export function ReadAloud({ text }: { text: string }) {
  useEffect(() => stopSpeaking, [text]);
  const can = useSyncExternalStore(followVoices, canReadNorwegian);
  return can ? <IconButton icon="read" label="Les høyt" onClick={() => speak(text)} /> : null;
}
