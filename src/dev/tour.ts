import { navigate } from '../app/router';
import { games } from '../games/registry';
import { progress } from '../progress';
import { vehicles } from '../vehicles/registry';

type To = Parameters<typeof navigate>[0];

/** Time to see each page, also on a slow tablet. */
const STAYS_MS = 5000;

/** Goes from page to page by itself, with everything in the harbour, to see that a device bears it. Ends at the base. */
export function tour(changes = 30): void {
  const built = Object.fromEntries(vehicles.map(({ slug, parts }) => [slug, { parts: parts.map(({ id }) => id), launched: true }]));
  progress.store.setState((now) => ({ vehicles: { ...now.vehicles, ...built } }));
  const pages: To[] = [
    ...vehicles.filter(({ drives }) => drives).map(({ slug }): To => ({ page: 'drive', slug })),
    { page: 'home' }, { page: 'workshop' },
    ...games.map(({ slug }): To => ({ page: 'game', slug })),
  ];
  const go = (nr: number): void => {
    if (nr === changes) return navigate({ page: 'home' });
    navigate(pages[nr % pages.length]!);
    setTimeout(() => go(nr + 1), STAYS_MS);
  };
  go(0);
}
