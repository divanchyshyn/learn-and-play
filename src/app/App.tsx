import { Suspense, useEffect, useRef } from 'react';
import type { ComponentType } from 'react';
import type { Game } from '../games/registry';
import { useProgress } from '../progress';
import { buttonClass, Icon, Purse, SoundSwitch } from '../ui';
import { ErrorBoundary } from './ErrorBoundary';
import { GameHost } from './GameHost';
import { GrownUpsPage, HomePage, NoGamePage, NotFoundPage, WorkshopPage } from './pages';
import type { Route } from './route';
import { Link, useRoute } from './router';
import styles from './App.module.css';

interface Props {
  games: readonly Game[];
  /** The page with every shared component. Only in development and in the demo. */
  DevPage?: ComponentType;
}

function Page({ route, games, DevPage }: Props & { route: Route }) {
  switch (route.page) {
    case 'home':
      return <HomePage games={games} />;
    case 'workshop':
      return <WorkshopPage />;
    case 'grown-ups':
      return <GrownUpsPage />;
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

export function App({ games, DevPage }: Props) {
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
    <div className={`${styles.app} ${game ? styles.playing : ''}`}>
      <header className={styles.bar}>
        {route.page !== 'home' && (
          <Link to={{ page: 'home' }} className={buttonClass('quiet', true)} aria-label="Til basen" title="Til basen">
            <Icon name="back" />
          </Link>
        )}
        <span className={styles.name}>{game?.title ?? 'Lek og lær'}</span>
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
