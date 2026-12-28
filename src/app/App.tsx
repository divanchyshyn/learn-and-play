import { lazy, Suspense, useEffect, useRef } from 'react';
import type { ComponentType } from 'react';
import { Base } from '../base/Base';
import type { Game } from '../games/registry';
import { useProgress } from '../progress';
import { buttonClass, Icon, Purse, SoundSwitch } from '../ui';
import { ErrorBoundary } from './ErrorBoundary';
import { GameHost } from './GameHost';
import { NoGamePage, NotFoundPage } from './pages';
import type { Route } from './route';
import { Link, useRoute } from './router';
import styles from './App.module.css';

const GrownUps = lazy(() => import('../grown-ups/GrownUps'));
const Workshop = lazy(() => import('../workshop/Workshop'));

interface Props {
  games: readonly Game[];
  /** The page with every shared component. Only in development and in the demo. */
  DevPage?: ComponentType;
  /** A button in the bar for trying things out. Only there as well. */
  DevTool?: ComponentType;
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
      return game ? <GameHost game={game} /> : <NoGamePage />;
    }
    case 'dev':
      return DevPage ? <DevPage /> : <NotFoundPage />;
    case 'not-found':
      return <NotFoundPage />;
  }
}

export function App({ games, DevPage, DevTool }: Props) {
  const route = useRoute();
  const kroner = useProgress((p) => p.kroner);
  const game = route.page === 'game' ? games.find(({ slug }) => slug === route.slug) : undefined;
  const place = route.page === 'game' ? route.slug : route.page;

  const main = useRef<HTMLElement>(null);
  const opened = useRef(place);
  useEffect(() => {
    // Moves the focus to a new page, but not when the site itself is opened.
    if (opened.current !== place) main.current?.focus();
    opened.current = place;
  }, [place]);

  return (
    <div className={`${styles.app} ${game || route.page === 'workshop' || route.page === 'home' ? styles.playing : ''}`}>
      <header className={styles.bar}>
        {route.page !== 'home' && (
          <Link to={{ page: 'home' }} className={buttonClass('quiet', true)} aria-label="Til basen" title="Til basen">
            <Icon name="back" />
          </Link>
        )}
        <span className={styles.name}>{game?.title ?? (route.page === 'workshop' ? 'Verkstedet' : 'Lek og lær')}</span>
        {DevTool && <DevTool />}
        <Purse amount={kroner} />
        <SoundSwitch />
      </header>
      <main ref={main} className={styles.main} tabIndex={-1}>
        <ErrorBoundary key={place}>
          <Suspense fallback={<p className={styles.loading} role="status">Henter …</p>}>
            <Page route={route} games={games} DevPage={DevPage} />
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  );
}
