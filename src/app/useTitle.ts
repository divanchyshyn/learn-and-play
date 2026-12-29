import { useEffect } from 'react';
import { useWords } from '../language/useLanguage';
import { WORDS } from './words';

/** The name of the page in the browser tab. */
export function useTitle(title?: string): void {
  const { app } = useWords(WORDS);
  useEffect(() => {
    document.title = title ? `${title} – ${app}` : app;
  }, [title, app]);
}
