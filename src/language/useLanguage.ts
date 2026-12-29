import { useProgress } from '../progress';
import { deviceLanguage } from '.';
import type { Language, Words } from '.';

/** The language the player has chosen, or else that of the device. */
export function useLanguage(): Language {
  return useProgress((p) => p.language) ?? deviceLanguage(navigator.language);
}

/** The words in the language that is used now: `const t = useWords(WORDS)`. */
export function useWords<T>(words: Words<T>): T {
  return words[useLanguage()];
}
