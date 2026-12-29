import { lazy, Suspense, useState } from 'react';
import { Link, navigate } from '../app/router';
import { useTitle } from '../app/useTitle';
import { WORDS as APP } from '../app/words';
import type { Game } from '../games/registry';
import { useLanguage, useWords } from '../language/useLanguage';
import { useProgress } from '../progress';
import { hasWebGL } from '../three/support';
import { buttonClass } from '../ui';
import { paintOf } from '../vehicles/paints';
import { vehicles } from '../vehicles/registry';
import { WORDS } from './words';
import styles from './Base.module.css';

const BaseScene = lazy(() => import('./BaseScene'));

const WORKSHOP = 'workshop';
const open = (slug: string) => navigate(slug === WORKSHOP ? { page: 'workshop' } : { page: 'game', slug });

/** Basen: the harbour with a place for every activity, and the same places as links that are there at once. */
export function Base({ games }: { games: readonly Game[] }) {
  useTitle();
  const language = useLanguage();
  const t = useWords(WORDS);
  const { workshop } = useWords(APP);
  const built = useProgress((p) => p.vehicles);
  const is3D = hasWebGL();
  const [pointed, setPointed] = useState<string | null>(null);
  const activities = [{ slug: WORKSHOP, title: workshop }, ...games.map(({ slug, title }) => ({ slug, title: title[language] }))];

  const next = vehicles.find(({ slug }) => !built[slug]?.launched);
  const afloat = vehicles.flatMap((vehicle, berth) => {
    const { launched, parts, paint } = built[vehicle.slug] ?? {};
    return launched && parts ? [{ vehicle, parts, colour: paintOf(paint)?.colour, berth }] : [];
  });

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
              building={next ? { vehicle: next, parts: built[next.slug]?.parts ?? [] } : null}
              afloat={afloat}
            />
          </Suspense>
        )}
      </div>
      <ul className={styles.places}>
        {activities.map(({ slug, title }) => (
          <li key={slug}>
            <Link
              to={slug === WORKSHOP ? { page: 'workshop' } : { page: 'game', slug }}
              className={buttonClass(slug === WORKSHOP ? 'primary' : undefined)}
              onFocus={() => setPointed(slug)}
              onBlur={() => setPointed(null)}
              onPointerEnter={() => setPointed(slug)}
              onPointerLeave={() => setPointed(null)}
            >
              {title}
            </Link>
          </li>
        ))}
        <li><Link to={{ page: 'grown-ups' }} className={buttonClass('quiet')}>{t.grownUps}</Link></li>
      </ul>
    </div>
  );
}
