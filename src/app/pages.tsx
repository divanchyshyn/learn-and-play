import { buttonClass } from '../ui';
import { Message } from './Message';
import { Link } from './router';

const ToBase = () => <Link to={{ page: 'home' }} className={buttonClass('primary')}>Til basen</Link>;

export const NoGamePage = () => (
  <Message title="Ikke klart ennå" text="Dette spillet bygges nå."><ToBase /></Message>
);

export const NotFoundPage = () => (
  <Message title="Her er det tomt" text="Denne siden finnes ikke."><ToBase /></Message>
);
