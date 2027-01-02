import { TANK } from '../progress/pay';
import type { Progress, Vehicle } from '../progress/saved';
import type { SkillId } from '../maths';
import { earns, paintPricedFor, pricedFor } from '../workshop/rules';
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
/**
 * The price of a litre, about 2.60 kr for a new player: some kroner that never change, and a share of what a solved problem pays. So it rises more
 * slowly than the pay. `driving/rules.test.ts` checks that a minute of play buys about a minute at full speed or more.
 */
const LITRE_BASE = 1;
const LITRE_SHARE = 0.32;

export interface FuelOffer {
  litres: number;
  offer: Offer;
}

/** The skills fuel is priced from: they change only when fuel is bought, so that the price stays while the player saves for it. */
export function fuelPricedFor(state: Pick<Progress, 'switches' | 'vehicles'>, vehicle: Vehicle | undefined): SkillId[] {
  return vehicle?.fuel?.pricedFor ? pricedFor(state, { ...vehicle, pricedFor: vehicle.fuel.pricedFor }) : paintPricedFor(state);
}

/**
 * Every amount that is sold, from the smallest to a full tank, whatever numbers the player knows: somebody who finds it
 * too much can buy less at a time. The whole price is told, so that there is only plus and minus in the bill.
 */
export function fuelOffers(skills: readonly SkillId[]): FuelOffer[] {
  const each = LITRE_BASE + LITRE_SHARE * earns(skills);
  return Array.from({ length: TANK / LITRE - LEAST_SOLD + 1 }, (_, i) => {
    const litres = LEAST_SOLD + i;
    return { litres, offer: { part: 'fuel', price: Math.round(litres * each), made: { kind: 'whole' } } };
  });
}

/** Those there is room for in the tank. */
export const thatFit = (offers: readonly FuelOffer[], ml: number): FuelOffer[] => offers.filter(({ litres }) => ml + litres * LITRE <= TANK);
