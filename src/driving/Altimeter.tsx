import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useLanguage, useWords } from '../language/useLanguage';
import { alongLadder, countBelow, kmAt, layerAt, LAYERS, MARKS, REACHED, shownHeight, SPACE_KM } from './heights';
import type { Mark, Reached } from './heights';
import { hasLanded } from './trip';
import type { Trip } from './trip';
import { WORDS } from './words';
import { SPACE } from './world';
import styles from './Driving.module.css';

/** Drawn with one line, like the places in `Found.tsx`. */
const DRAWN: Readonly<Record<Mark, string>> = {
  mountain: 'M2.5 20 9 8l3.5 5.5L15 10l6.5 10zM7.2 11.4l1.8 1.6 1.7-1.7',
  airliner: 'M2.5 12.5c0-1 1.5-1.5 3-1.5H10L7.5 4h2l5 7h4.5c1.5 0 2.5.7 2.5 1.5s-1 1.5-2.5 1.5h-4.5l-5 7h-2L10 14H5.5c-1.5 0-3-.5-3-1.5zM4 11 2.5 8',
  ozone: 'M3 9c3-2.5 6-2.5 9 0s6 2.5 9 0M3 15c3-2.5 6-2.5 9 0s6 2.5 9 0',
  weatherBalloon: 'M12 2.5c-3.6 0-5.5 2.6-5.5 5.5 0 3.2 3.2 5.5 5.5 7 2.3-1.5 5.5-3.8 5.5-7 0-2.9-1.9-5.5-5.5-5.5zM12 15v3M10 18h4v3.5h-4z',
  shootingStars: 'M8 13.5 9.3 16l2.7.4-2 1.9.5 2.7L8 19.7 5.5 21l.5-2.7-2-1.9 2.7-.4zM11 13l9.5-9.5M12.5 16l6-6M8 10.5l5-5',
  northernLights: 'M4 17V8c2-3 4 2 6 0s3-5 5-3 3 1 5-1v10c-2 2-3 2-5 1s-3 2-5 3-4-2-6 0zM8 9v6M12 7v7M16 6v7',
  station: 'M2.5 5h5v14h-5zM16.5 5h5v14h-5zM7.5 12h9M10 9.5h4v5h-4zM2.5 12h5M16.5 12h5',
  satellites: 'M9.5 9.5h5v5h-5zM9.5 12h-2M14.5 12h2M2.5 9.5h5v5h-5zM16.5 9.5h5v5h-5zM12 14.5V17M9 19.5c1-3.3 5-3.3 6 0z',
};
const percent = (km: number): string => `${alongLadder(km) * 100}%`;
const PASSED = MARKS.map(({ at }) => ({ from: at }));
/** Milliseconds between two numbers. More often than this they cannot be read. */
const WRITES_MS = 100;

/**
 * How high the rocket is, which layer of the air that is, and what it has passed on this flight. It follows the trip by
 * itself and is drawn again only when it comes to something new, so that the page and the picture are left alone.
 */
export function Altimeter({ trip, rests = 0, onReach }: { trip: RefObject<Trip>; rests?: number; onReach: (what: Reached) => void }) {
  const language = useLanguage();
  const t = useWords(WORDS);
  const number = useRef<HTMLParagraphElement>(null);
  const pointer = useRef<HTMLSpanElement>(null);
  const [layer, setLayer] = useState(() => layerAt(kmAt(trip.current.level.y, SPACE, rests)));
  /** How many of the marks it has passed. */
  const [passed, setPassed] = useState(0);
  /** It is still above the last of them. On the way down nothing is named. */
  const [above, setAbove] = useState(true);
  const reach = useEffectEvent((what: Reached) => onReach(what));

  useEffect(() => {
    let [frame, next, text] = [0, 0, ''];
    // It may have been up here for a while already, when the gauge was away.
    const begins = kmAt(trip.current.level.y, SPACE, rests);
    let [highest, told] = [begins, countBelow(REACHED, begins)];
    const follow = (now: number) => {
      frame = requestAnimationFrame(follow);
      const km = kmAt(trip.current.level.y, SPACE, rests);
      pointer.current!.style.transform = `translateY(${-100 * alongLadder(km)}%)`;
      if (now < next) return;
      next = now + WRITES_MS;
      const written = shownHeight(km, language);
      if (written !== text) {
        text = written;
        number.current!.textContent = written;
      }
      // A new flight begins each time it stands on the ground.
      const landed = hasLanded(trip.current);
      highest = landed ? km : Math.max(highest, km);
      setLayer(layerAt(km));
      const lit = countBelow(PASSED, highest);
      setPassed(lit);
      setAbove(countBelow(PASSED, km) === lit);
      const many = countBelow(REACHED, highest);
      if (many > told) reach(REACHED[many - 1]!.id);
      told = many;
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [trip, rests, language]);

  return (
    <div className={styles.altimeter} role="group" aria-label={t.altimeter}>
      <div className={styles.height}>
        <p ref={number} className={styles.km} />
        <p className={styles.layer}>{t.layers[layer]}</p>
      </div>
      <div className={styles.ladder}>
        {LAYERS.map(({ id, from }, i) => {
          const to = LAYERS[i + 1]?.from ?? Infinity;
          return (
            <span key={id} className={styles.band} data-layer={id} data-here={id === layer} aria-hidden="true" style={{ bottom: percent(from), height: `${(alongLadder(to) - alongLadder(from)) * 100}%` }}>
              <span>{t.layers[id]}</span>
            </span>
          );
        })}
        <span className={styles.border} aria-hidden="true" style={{ bottom: percent(SPACE_KM) }}><span>{SPACE_KM} km</span></span>
        <ul aria-label={t.passed}>
          {MARKS.map(({ id, at }, i) => (
            <li key={id} className={styles.mark} data-passed={i < passed} data-last={above && i === passed - 1} style={{ bottom: percent(at) }}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d={DRAWN[id]} /></svg>
              {i < passed && <span>{t.marks[id]}</span>}
            </li>
          ))}
        </ul>
        <span ref={pointer} className={styles.pointer} aria-hidden="true" />
      </div>
    </div>
  );
}
