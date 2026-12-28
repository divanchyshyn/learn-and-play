import { progress } from '../progress';
import { Button } from '../ui';

/** Kroner without a game, to try the Workshop. */
export function EarnKroner() {
  return (
    <Button look="quiet" onClick={() => progress.store.setState(({ kroner }) => ({ kroner: kroner + 50 }))}>
      +50<span className="visually-hidden"> kr for testing</span>
    </Button>
  );
}
