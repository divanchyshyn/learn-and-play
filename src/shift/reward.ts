import { fuelOffers, fuelPricedFor, LITRE } from '../driving/rules';
import { openSkills } from '../maths';
import { fuelIn, TANK } from '../progress';
import type { Progress } from '../progress';
import { INSTALLED } from '../games/installed';
import { earns } from '../workshop/rules';
import type { Reward } from './rules';

/** A finished shift is worth about as much as three or four tasks. A task pays for one to three problems. */
const WORTH = 5;

/**
 * What a shift gives: fuel for a trip, or kroner when no vehicle can be taken out, or there is no room in the tank.
 * `vehicles` are those that can be taken out, the newest first, and `shifts` how many are paid at once.
 */
export function rewardFor(state: Pick<Progress, 'memory' | 'switches' | 'vehicles'>, vehicles: readonly string[], shifts = 1): Reward {
  const kroner = Math.round(WORTH * shifts * earns(openSkills(state.memory, { installed: INSTALLED, switches: state.switches })));
  for (const vehicle of vehicles) {
    const built = state.vehicles[vehicle];
    const { litres, offer } = fuelOffers(fuelPricedFor(state, built))[0]!;
    const ml = Math.round(kroner / (offer.price / litres)) * LITRE;
    if (fuelIn(built) + ml <= TANK) return { kind: 'fuel', vehicle, ml };
  }
  return { kind: 'kroner', kroner };
}
