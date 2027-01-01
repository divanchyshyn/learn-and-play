import { useWords } from '../language/useLanguage';
import { WORDS } from './words';
import type { Place } from './world';
import styles from './Driving.module.css';

/** Silhouettes, as on a sea chart. */
const MARKS: Readonly<Record<Place, string>> = {
  lighthouse: 'M9.5 20 10.4 9h3.2l.9 11zM10 8V5.5L12 4l2 1.5V8zM7 7 3.5 5.8M17 7l3.5-1.2M7 20h10',
  seals: 'M3.5 17.5c4 1 8 1 11-1.5 2-1.7 2.3-4.5 2-7.5 0-2 3.5-2 4-.2-.5 1-1.7 1.2-2 2 0 3-.5 5-2.5 7.2zM3.5 17.5 2.5 15M11 17.5l1.5 2.5',
  wreck: 'M3 14.5 20.5 9c-.3 3.5-1.5 6-3.5 8M9.5 12.5 7.8 6l5-1.5 1.7 6.3M3 18.5c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0',
  nest: 'M3 13c1 5 4 7 9 7s8-2 9-7M2.5 13h19M5 16l14-1M7 18.5l11-1M9.5 13c-.6-4 .6-6 2-6s2.8 2 2.2 6M14 12.5c.2-3 1-4 2-4s2 1.6 1.6 4.5',
  balloon: 'M12 3c-4 0-6.5 2.8-6.5 6 0 3.2 2.8 5.5 4.5 7.5h4c1.7-2 4.5-4.3 4.5-7.5 0-3.2-2.5-6-6.5-6zM10 18.5h4v3h-4zM12 3c-3 4-2.5 9-1 13.5M12 3c3 4 2.5 9 1 13.5',
  plane: 'M2 13.5l6-1 5-8.5 2 .5-2 7.5 5.5-.5 2.5-3 1.3.5-1 4 1 3.5-1.3.5-2.5-2.5-5.5.5M3 19c2-1.5 4-1.5 6 0s4 1.5 6 0 4-1.5 6 0',
  chest: 'M3.5 11.5h17v8h-17zM3.5 11.5c0-4 1.5-6 4-6h9c2.5 0 4 2 4 6M10.5 10h3v4h-3zM7 6v13M17 6v13',
  summit: 'M2.5 20 9 8l3.5 5.5L15 10l6.5 10zM9 8V3l4.5 1.7L9 6.5M7.2 11.4l1.8 1.6 1.7-1.7',
  clouds: 'M4 11.5a3 3 0 0 1 .6-5.9 4.5 4.5 0 0 1 8.7-.6 3.3 3.3 0 0 1 1.2 6.5zM10 19a2.7 2.7 0 0 1 .5-5.3 4 4 0 0 1 7.7-.4 3 3 0 0 1 .8 5.7z',
  town: 'M3 20v-7l3.5-3L10 13v7M10 20V9.5h4V20M10 9.5 12 3l2 6.5M14 20v-8h6.5v8M14 12l3.2-2.5 3.3 2.5M2 20h20M5.5 15h2M16.5 15h2',
  village: 'M4 15V9.5L8 6l4 3.5V15zM12 15v-4l3.8-3 4.2 3v4zM3 15h18M5 15v5M9.5 15v5M14 15v5M18.5 15v5M6.8 15v-3h2.4v3',
  ferry: 'M2 13.5h20L19.5 18h-15zM5 13.5V10h14v3.5M8 10V6.5h8V10M12 6.5V3.5M9.5 8.2h5M2.5 20.5c2-1.2 4-1.2 6 0s4 1.2 6 0 4-1.2 6 0',
  farm: 'M12 12.5c5 0 9 1.3 9 3s-4 3-9 3-9-1.3-9-3 4-3 9-3zM6 8.5C8 5 12 4 15.5 6.5L18.5 4.5 18 9.5l-3.2-1C12 10.5 8.5 10.5 6 8.5z',
  cabin: 'M4 19v-7.5L12 6l8 5.5V19zM2.5 12.5 12 5.5l9.5 7M10 19v-4.5h4V19M16.5 8.5V5h2v5M2 21h20',
  resort: 'M2.5 6.5 21.5 3M12 4.8V9M8.5 9h7v4.5h-7zM8.5 13.5V16h7M3 21l18-4',
  ship: 'M3 15h18l-2.5 5h-13zM8 15V4M15 15V3M8 5c3 1 4 4 3.5 7H8M15 4.5c3.5 1 4.5 4.5 4 8h-4M21 15l2-2',
  fortress: 'M3 20V7h2v2h2V7h2v5h6V7h2v2h2V7h2v13h-6v-3a3 3 0 0 0-6 0v3z',
  whale: 'M2.5 13c0-3.5 3.5-5.5 8-5.5 5 0 7.5 3 9 5M2.5 13c1.5 3 5 4.5 9 4 4-.5 6.5-2.5 8-4.5M19.5 12.5c-1-1.5-1-3.5 0-5.5 1 .8 2 1.5 2.5 1.5M19.5 12.5c1.200-.3 2.300-1.5 2.5-4M9 14.5l2.5 5 1.5-4.5M6 11.5h.1',
  space: 'M12 6.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 1 0 0-11zM7.2 14.5C4 17 2 19 2.7 20c1.2 1.5 7-2 12-6.5s7.8-8.5 6.6-9.7c-.8-.8-3 .5-5.3 2.5M4.5 4v3M3 5.5h3M19 17v3M17.5 18.5h3',
  lake: 'M2 10.5 7 4l4 5 2.5-3L21 13M2.5 13.5h9v4M5 11h6.5M14.5 13.5v5M17.5 13.5v5M12 13.5h9M11 21c1.5-1 3-1 4.5 0s3 1 4.5 0',
  geese: 'M3 7.5c2-1 3.5-.3 4.5 1.5 1-1.8 2.5-2.5 4.5-1.5M10 14c2-1 3.5-.3 4.5 1.5 1-1.8 2.5-2.5 4.5-1.5M14.5 5.5c1.3-.7 2.3-.2 3 1 .7-1.2 1.7-1.7 3-1',
  barge: 'M2.5 13.5h19l-2 5h-15zM5.5 13.5V9h6v4.5M12.5 13.5V9h6v4.5',
};

/** What is found, and that there is more. */
export function Found({ places, found }: { places: readonly Place[]; found: readonly string[] }) {
  const t = useWords(WORDS);
  return (
    <ul className={styles.found} aria-label={t.places}>
      {places.map((place) => {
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
