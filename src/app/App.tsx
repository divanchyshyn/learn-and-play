import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import type { ComponentType } from 'react';
import { Base } from '../base/Base';
import type { Game } from '../games/registry';
import { useLanguage, useWords } from '../language/useLanguage';
import { useProgress } from '../progress';
import { JobMarks } from '../shift/JobMarks';
import { openHarbour } from '../shift/shift';
import { buttonClass, Icon, LanguageSwitch, Purse, SoundSwitch } from '../ui';
import { hasWebGL } from '../three/support';
import { vehicles } from '../vehicles/registry';
import { ErrorBoundary } from './ErrorBoundary';
import { GameHost } from './GameHost';
import { NotFoundPage } from './pages';
import type { Route } from './route';
import { Link, useRoute } from './router';
import { useHeldKeys } from './useHeldKeys';
import { useTimeInSight } from './useTimeInSight';
import { WORDS } from './words';
import styles from './App.module.css';

const GrownUps = lazy(() => import('../grown-ups/GrownUps'));
const Driving = lazy(() => import('../driving/Driving'));
const Workshop = lazy(() => import('../workshop/Workshop'));

interface Props {
  games: readonly Game[];
  /** The page with every shared component. Only in development and in the demo. */
  DevPage?: ComponentType;
  /** A button in the bar for trying things out. Only there as well. */
  DevTool?: ComponentType;
}

/** Only a finished vehicle can be taken out, and only on a device that can show it. */
function OnTrip({ slug }: { slug: string }) {
  const vehicle = vehicles.find((one) => one.slug === slug);
  const launched = useProgress((p) => p.vehicles[slug]?.launched);
  return vehicle?.drives && launched && hasWebGL() ? <Driving vehicle={vehicle} /> : <NotFoundPage />;
}

function Page({ route, games, DevPage }: Props & { route: Route }) {
  switch (route.page) {
    case 'home':
      return <Base games={games} />;
    case 'workshop':
      return <Workshop />;
    case 'grown-ups':
      return <GrownUps />;
    case 'game': {
      const game = games.find(({ slug }) => slug === route.slug);
      return game ? <GameHost game={game} /> : <NotFoundPage />;
    }
    case 'drive':
      return <OnTrip slug={route.slug} />;
    case 'dev':
      return DevPage ? <DevPage /> : <NotFoundPage />;
    case 'not-found':
      return <NotFoundPage />;
  }
}

export function App({ games, DevPage, DevTool }: Props) {
  useTimeInSight();
  useHeldKeys();
  // Before anything is shown, so that a link straight to a game knows whether it is open.
  useState(() => openHarbour(games));
  const route = useRoute();
  const language = useLanguage();
  const t = useWords(WORDS);
  const kroner = useProgress((p) => p.kroner);
  const game = route.page === 'game' ? games.find(({ slug }) => slug === route.slug) : undefined;
  const driven = route.page === 'drive' ? vehicles.find(({ slug }) => slug === route.slug) : undefined;
  const place = route.page === 'game' ? route.slug : route.page === 'drive' ? `drive ${route.slug}` : route.page;

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const main = useRef<HTMLElement>(null);
  const opened = useRef(place);
  useEffect(() => {
    // Moves the focus to a new page, but not when the site itself is opened.
    if (opened.current !== place) main.current?.focus();
    opened.current = place;
  }, [place]);

  return (
    <div className={`${styles.app} ${game || route.page === 'workshop' || route.page === 'home' || route.page === 'drive' ? styles.playing : ''}`}>
      <header className={styles.bar}>
        {route.page !== 'home' && (
          <Link to={{ page: 'home' }} className={buttonClass('quiet', true)} aria-label={t.toBase} title={t.toBase}>
            <Icon name="back" />
          </Link>
        )}
        <div className={styles.title}>
          <span className={styles.name}>{(game ?? driven)?.title[language] ?? (route.page === 'workshop' ? t.workshop : t.app)}</span>
          {game && !game.outside && <JobMarks slug={game.slug} />}
        </div>
        {DevTool && <DevTool />}
        <Purse amount={kroner} />
        {/* Only here, so that the words never change in the middle of a game. */}
        {route.page === 'home' && <LanguageSwitch />}
        <SoundSwitch />
      </header>
      <main ref={main} className={styles.main} tabIndex={-1}>
        <ErrorBoundary key={place}>
          <Suspense fallback={<p className={styles.loading} role="status">{t.loading}</p>}>
            <Page route={route} games={games} DevPage={DevPage} />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
