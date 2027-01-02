import { lazy, Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Link, navigate } from '../app/router';
import { useTitle } from '../app/useTitle';
import { WORDS as APP } from '../app/words';
import type { Game } from '../games/registry';
import { useLanguage, useWords } from '../language/useLanguage';
import { progress, useProgress } from '../progress';
import { askedFor, askFor } from '../shift/asked';
import { activeShift } from '../shift/rules';
import type { Shifts, Weather } from '../shift/rules';
import { comeHome, nextShift } from '../shift/shift';
import { ShiftPanel } from '../shift/ShiftPanel';
import { WORDS as SHIFT } from '../shift/words';
import { hasWebGL } from '../three/support';
import { Button, buttonClass, ReadAloud } from '../ui';
import { inHarbour } from '../vehicles/inHarbour';
import { preloadVehicles, vehicles } from '../vehicles/registry';
import { WORDS } from './words';
import styles from './Base.module.css';

const BaseScene = lazy(() => import('./BaseScene'));

const WORKSHOP = 'workshop';

const weatherOf = (shifts: Shifts): Weather | 'clear' => activeShift(shifts)?.weather ?? 'clear';

/** What a finished shift gave, in words. */
function useReward(): string | null {
  const t = useWords(SHIFT);
  const language = useLanguage();
  const { now, unpaid } = useProgress((p) => p.shifts);
  if (!now || now.job) return null;
  const { reward } = now;
  if (!reward) return unpaid > 0 ? t.waits : null;
  if (reward.kind === 'kroner') return t.kroner(reward.kroner);
  const vehicle = vehicles.find(({ slug }) => slug === reward.vehicle);
  if (!vehicle?.drives) return null;
  const { name, unit } = vehicle.drives;
  const litres = reward.ml / 1000;
  return t.fuel(`${litres} ${(litres === 1 ? unit.one : unit.many)[language]}`, name[language], vehicle.title[language]);
}

/**
 * Basen: the harbour with a place for every activity, and the same places as links that are there at once. During a shift two
 * of them are open, and the others say why they are closed.
 */
export function Base({ games }: { games: readonly Game[] }) {
  useTitle();
  const language = useLanguage();
  const t = useWords(WORDS);
  const s = useWords(SHIFT);
  const { workshop } = useWords(APP);
  const built = useProgress((p) => p.vehicles);
  const shifts = useProgress((p) => p.shifts);
  const is3D = hasWebGL();
  const [pointed, setPointed] = useState<string | null>(null);
  const [asked, setAsked] = useState(askedFor);
  /** The weather the player came home in. When that was the last job, it clears now. */
  const [cameIn] = useState(() => weatherOf(progress.store.getState().shifts));

  const { building, afloat } = inHarbour(built);
  const drivable = is3D ? afloat.filter(({ vehicle }) => vehicle.drives).map(({ vehicle }) => vehicle.slug) : [];
  const newestFirst = drivable.toReversed().join(' ');
  useLayoutEffect(() => {
    askFor(null);
    comeHome(games, newestFirst.split(' ').filter(Boolean));
  }, [games, newestFirst]);
  useEffect(() => {
    if (!hasWebGL()) return;
    const { building: next, afloat: launched } = inHarbour(progress.store.getState().vehicles);
    preloadVehicles([...launched, ...(next ? [next] : [])].map(({ vehicle }) => vehicle));
  }, []);

  const shift = activeShift(shifts);
  const reward = useReward();
  const places = games.map(({ slug, title, outside }) => ({ slug, title: title[language], outside }));
  const inShift = places.filter(({ outside }) => !outside);
  const isClosed = (slug: string): boolean => shift !== null && !shift.job.open.includes(slug) && inShift.some((place) => place.slug === slug);
  const activities = [
    { slug: WORKSHOP, title: workshop },
    ...places.map(({ slug, title, outside }) => ({ slug, title, state: !shift || outside ? undefined : isClosed(slug) ? 'closed' as const : 'lit' as const })),
  ];
  const open = (slug: string) => {
    if (isClosed(slug)) setAsked(slug);
    else navigate(slug === WORKSHOP ? { page: 'workshop' } : { page: 'game', slug });
  };
  const link = ({ slug, title }: { slug: string; title: string }, look?: 'primary') => (
    <li key={slug}>
      <Link
        to={slug === WORKSHOP ? { page: 'workshop' } : { page: 'game', slug }}
        className={buttonClass(look)}
        onFocus={() => setPointed(slug)}
        onBlur={() => setPointed(null)}
        onPointerEnter={() => setPointed(slug)}
        onPointerLeave={() => setPointed(null)}
      >
        {title}
      </Link>
    </li>
  );
  const trip = drivable.length > 0 && <li><Link to={{ page: 'drive', slug: drivable.at(-1)! }} className={buttonClass()}>{t.trip}</Link></li>;
  const grownUps = <li><Link to={{ page: 'grown-ups' }} className={buttonClass('quiet')}>{t.grownUps}</Link></li>;
  const freely = shifts.jobs > 0 && shifts.now !== null;
  const said = [reward ? s.shiftDone : s.allOpen, reward].filter(Boolean).join(' ');

  return (
    <div className={`${styles.base} ${is3D ? '' : styles.flat}`}>
      <h1 className="visually-hidden">{t.base}</h1>
      <div className={styles.scene}>
        {is3D && (
          <Suspense>
            <BaseScene
              activities={activities}
              pointed={pointed}
              onOpen={open}
              onTrip={(slug) => navigate({ page: 'drive', slug })}
              building={building}
              afloat={afloat}
              weather={weatherOf(shifts)}
              from={cameIn}
            />
          </Suspense>
        )}
      </div>
      {shift ? (
        <ShiftPanel shift={shift} places={inShift} asked={asked} onPoint={setPointed}>
          {link(activities[0]!)}
          {places.filter(({ outside }) => outside).map((place) => link(place))}
          {trip}
          {grownUps}
        </ShiftPanel>
      ) : (
        <div className={styles.free}>
          {freely && (
            <div className={styles.line}>
              <p role="status">{said}</p>
              <ReadAloud text={said} />
              <Button look="primary" onClick={() => { setAsked(null); nextShift(games); }}>{s.newShift}</Button>
            </div>
          )}
          <ul className={styles.places}>
            {link(activities[0]!, freely ? undefined : 'primary')}
            {places.map((place) => link(place))}
            {trip}
            {grownUps}
          </ul>
        </div>
      )}
    </div>
  );
}
