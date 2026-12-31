import { useRoute } from '../app/router';
import { progress } from '../progress';
import { Button } from '../ui';
import { vehicles } from '../vehicles/registry';
import { tour } from './tour';

/** Kroner without a game, to try the Workshop, a finished vehicle without building it, and a tour that changes page 30 times. */
export function EarnKroner() {
  const { page } = useRoute();
  const launchNext = () => {
    const { vehicles: built } = progress.store.getState();
    const next = vehicles.find(({ slug }) => !built[slug]?.launched);
    if (next) progress.store.setState({ vehicles: { ...built, [next.slug]: { ...built[next.slug], parts: next.parts.map(({ id }) => id), launched: true } } });
  };
  return (
    <>
      <Button look="quiet" onClick={() => progress.store.setState(({ kroner }) => ({ kroner: kroner + 50 }))}>
        +50<span className="visually-hidden"> kr for testing</span>
      </Button>
      <Button look="quiet" onClick={launchNext}>
        +1<span className="visually-hidden"> finished vehicle for testing</span>
      </Button>
      {/* On a phone there is no room for it. */}
      {page === 'home' && window.innerWidth >= 600 && (
        <Button look="quiet" onClick={() => tour()}>
          ×30<span className="visually-hidden"> change page by itself for testing</span>
        </Button>
      )}
    </>
  );
}
