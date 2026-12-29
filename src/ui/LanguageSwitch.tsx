import type { Language } from '../language';
import { useLanguage } from '../language/useLanguage';
import { progress } from '../progress';
import { buttonClass } from './Button';
import { play } from './sound';

/** The one that is not used now, in its own words, so that those who need it can read it. */
const OTHER: Readonly<Record<Language, { language: Language; short: string; label: string }>> = {
  nb: { language: 'en', short: 'EN', label: 'Switch to English' },
  en: { language: 'nb', short: 'NO', label: 'Bytt til norsk' },
};

/** Changes the language of the whole app. */
export function LanguageSwitch() {
  const { language, short, label } = OTHER[useLanguage()];
  return (
    <button
      type="button"
      lang={language}
      className={buttonClass('quiet', true)}
      aria-label={label}
      title={label}
      onClick={() => {
        progress.setLanguage(language);
        play('click');
      }}
    >
      {short}
    </button>
  );
}
