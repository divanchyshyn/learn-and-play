import { buttonClass } from '../ui';
import { Message } from './Message';
import { Link } from './router';

const ToBase = () => <Link to={{ page: 'home' }} className={buttonClass('primary')}>Til basen</Link>;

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
