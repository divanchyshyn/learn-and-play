import { TANK } from '../progress/pay';
import type { Progress, Vehicle } from '../progress/saved';
import type { SkillId } from '../maths';
import { paintPricedFor, pricedFor } from '../workshop/rules';
import type { Offer } from '../workshop/rules';

/** Fuel. One litre lasts ten seconds at full speed. A battery has litres too, under another name. */

export const LITRE = 1000;
const ML_PER_SECOND = LITRE / 10;

/** Millilitres used in `seconds`. Half the speed uses a quarter, so slow goes further. Lying still is free. */
export const burnt = (throttle: number, seconds: number): number => ML_PER_SECOND * throttle ** 2 * seconds;

/** For the gauge: a tank with a little left never looks empty. */
export const litresIn = (ml: number): number => Math.ceil(ml / LITRE);

/** Litres. Never less at once. */
const LEAST_SOLD = 2;
/** Kroner for a litre, for everyone and always. `rules.test.ts` checks that a minute of play buys more than a minute at full speed. */
const PER_LITRE = 3;

export interface FuelOffer {
  litres: number;
  offer: Offer;
}

/** The skills the sums in the bill are made from. They change only when fuel is bought. */
export function fuelSkills(state: Pick<Progress, 'switches' | 'vehicles'>, vehicle: Vehicle | undefined): SkillId[] {
  return vehicle?.fuel?.pricedFor ? pricedFor(state, { ...vehicle, pricedFor: vehicle.fuel.pricedFor }) : paintPricedFor(state);
}

/**
 * Every amount that is sold, from the smallest to a full tank, whatever numbers the player knows: somebody who finds it
 * too much can buy less at a time. The whole price is told, so that there is only plus and minus in the bill.
 */
export function fuelOffers(): FuelOffer[] {
  return Array.from({ length: TANK / LITRE - LEAST_SOLD + 1 }, (_, i) => {
    const litres = LEAST_SOLD + i;
    return { litres, offer: { part: 'fuel', price: litres * PER_LITRE, made: { kind: 'whole' } } };
  });
}

/** Those there is room for in the tank. */
export const thatFit = (offers: readonly FuelOffer[], ml: number): FuelOffer[] => offers.filter(({ litres }) => ml + litres * LITRE <= TANK);
