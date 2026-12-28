import type { Game } from '../games/registry';
import { buttonClass } from '../ui';
import { Message } from './Message';
import { Link } from './router';
import { useTitle } from './useTitle';
import styles from './App.module.css';

/** A placeholder: the 3D base replaces it. */
export function HomePage({ games }: { games: readonly Game[] }) {
  useTitle();
  return (
    <div className={styles.page}>
      <h1>Basen</h1>
      <ul className={styles.places}>
        <li>
          <Link to={{ page: 'workshop' }} className={styles.place}>
            <strong>Verkstedet</strong>
            <span>Kjøp deler og bygg.</span>
          </Link>
        </li>
        {games.map((game) => (
          <li key={game.slug}>
            <Link to={{ page: 'game', slug: game.slug }} className={styles.place}>
              <strong>{game.title}</strong>
              <span>{game.goal}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p>
        <Link to={{ page: 'grown-ups' }} className={buttonClass()}>For voksne</Link>
      </p>
    </div>
  );
}

const ToBase = () => <Link to={{ page: 'home' }} className={buttonClass('primary')}>Til basen</Link>;

/** A placeholder: the 3D workshop replaces it. */
export const WorkshopPage = () => (
  <Message title="Verkstedet" text="Verkstedet bygges nå."><ToBase /></Message>
);

/** A placeholder: topics, what sticks, and saving to a file come later. */
export const GrownUpsPage = () => (
  <Message title="For voksne" text="Her kommer valg av tema og lagring til fil. Alt lagres bare i denne nettleseren."><ToBase /></Message>
);

export const NoGamePage = () => (
  <Message title="Ikke klart ennå" text="Dette spillet bygges nå."><ToBase /></Message>
);

export const NotFoundPage = () => (
  <Message title="Her er det tomt" text="Denne siden finnes ikke."><ToBase /></Message>
);
