import { TANK } from '../progress/pay';
import type { Progress, Vehicle } from '../progress/saved';
import type { SkillId } from '../maths';
import { allowed, earns, mostFor, paintPricedFor, pricedFor } from '../workshop/rules';
import type { Offer } from '../workshop/rules';

/** Fuel. One litre lasts ten seconds at full speed. A battery has litres too, under another name. */

export const LITRE = 1000;
const ML_PER_SECOND = LITRE / 10;

/** Millilitres used in `seconds`. Half the speed uses a quarter, so slow goes further. Lying still is free. */
export const burnt = (throttle: number, seconds: number): number => ML_PER_SECOND * throttle ** 2 * seconds;

/** For the gauge: a tank with a little left never looks empty. */
export const litresIn = (ml: number): number => Math.ceil(ml / LITRE);

/** Never more at once, so that the sum stays in the tables. */
const MOST = 10;
/**
 * The price of a litre, compared with what a solved problem pays. A minute of play solves about 3.5 problems, and a
 * minute at full speed takes 6 litres. `driving/rules.test.ts` checks that the two minutes are about as long.
 */
const PER_LITRE = 0.55;

export interface FuelOffer {
  litres: number;
  offer: Offer;
}

/** The skills fuel is priced from: they change only when fuel is bought, so that the price stays while the player saves for it. */
export function fuelPricedFor(state: Pick<Progress, 'switches' | 'vehicles'>, vehicle: Vehicle | undefined): SkillId[] {
  return vehicle?.fuel?.pricedFor ? pricedFor(state, { ...vehicle, pricedFor: vehicle.fuel.pricedFor }) : paintPricedFor(state);
}

/** Every amount that is sold, from the smallest. The player who has the tables works out the price of so many litres. */
export function fuelOffers(skills: readonly SkillId[]): FuelOffer[] {
  const goal = earns(skills) * PER_LITRE;
  const most = mostFor(skills);
  const counts = Array.from({ length: MOST - 1 }, (_, i) => i + 2);
  const best = [2, 3, 4, 5, 6, 7, 8, 9, 10]
    .filter((each) => Math.abs(each - goal) <= Math.max(0.5, goal * 0.1))
    .map((each) => ({ each, sold: counts.filter((count) => count * each <= most && allowed(skills, 'times', count, each)) }))
    .filter(({ sold }) => sold.length >= 5)
    .sort((a, b) => b.sold.length - a.sold.length || Math.abs(a.each - goal) - Math.abs(b.each - goal))[0];
  if (best) return best.sold.map((count) => ({ litres: count, offer: { part: 'fuel', price: count * best.each, made: { kind: 'several', count, each: best.each } } }));
  return counts.map((litres) => ({ litres, offer: { part: 'fuel', price: Math.round(litres * goal), made: { kind: 'whole' } } as const })).filter(({ offer }) => offer.price <= most);
}

/** Those there is room for in the tank. */
export const thatFit = (offers: readonly FuelOffer[], ml: number): FuelOffer[] => offers.filter(({ litres }) => ml + litres * LITRE <= TANK);
