import { useWords } from '../language/useLanguage';
import { WORDS } from './words';
import { PLACES } from './world';
import type { Place } from './world';
import styles from './Driving.module.css';

/** Silhouettes, as on a sea chart. */
const MARKS: Readonly<Record<Place, string>> = {
  lighthouse: 'M9.5 20 10.4 9h3.2l.9 11zM10 8V5.5L12 4l2 1.5V8zM7 7 3.5 5.8M17 7l3.5-1.2M7 20h10',
  seals: 'M3.5 17.5c4 1 8 1 11-1.5 2-1.7 2.3-4.5 2-7.5 0-2 3.5-2 4-.2-.5 1-1.7 1.2-2 2 0 3-.5 5-2.5 7.2zM3.5 17.5 2.5 15M11 17.5l1.5 2.5',
  wreck: 'M3 14.5 20.5 9c-.3 3.5-1.5 6-3.5 8M9.5 12.5 7.8 6l5-1.5 1.7 6.3M3 18.5c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0',
  barge: 'M2.5 13.5h19l-2 5h-15zM5.5 13.5V9h6v4.5M12.5 13.5V9h6v4.5',
};

/** What is found, and that there is more. */
export function Found({ found }: { found: readonly string[] }) {
  const t = useWords(WORDS);
  return (
    <ul className={styles.found} aria-label={t.places}>
      {PLACES.map((place) => {
        const known = found.includes(place);
        return (
          <li key={place} data-known={known}>
            <span className="visually-hidden">{known ? t.names[place] : t.unknown}</span>
            {known && <svg viewBox="0 0 24 24" aria-hidden="true"><path d={MARKS[place]} /></svg>}
          </li>
        );
      })}
    </ul>
  );
}
