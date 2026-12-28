import { useEffect } from 'react';
import { IconButton } from './Button';
import { canSpeak, speak, stopSpeaking } from './speech';

/** Reads a line aloud. For a problem, pass `problemSpeech(problem)`. It is not there when the browser cannot speak. */
export function ReadAloud({ text }: { text: string }) {
  useEffect(() => stopSpeaking, [text]);
  return canSpeak() ? <IconButton icon="read" label="Les høyt" onClick={() => speak(text)} /> : null;
}
