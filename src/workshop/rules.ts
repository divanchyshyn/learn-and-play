import { IN_WORKSHOP, INSTALLED } from '../games/installed';
import { games } from '../games/registry';
import { createRng, emptyMemory, moneyOf, openSkills, problemOf, skillOf } from '../maths';
import type { Problem, SkillId } from '../maths';
import { worthOf } from '../progress/pay';
import type { Price, Progress, Vehicle } from '../progress/saved';
import type { PartDefinition } from '../vehicles/contract';

/** Norwegian coins, then notes. */
export const MONEY = [1, 5, 10, 20, 50, 100, 200, 500, 1000] as const;
export type Money = (typeof MONEY)[number];
export const isCoin = (value: Money): boolean => value <= 20;
/** So much fits on the counter. The largest amount there is needs fewer. */
export const COUNTER = 30;

export type Most = 20 | 100 | 1000;

/** What a part or paint costs. */
export interface Offer extends Price {
  part: string;
}

/** How it is paid this time. The player always lays `target` on the counter. */
export interface Bill extends Offer {
  /**
   * `exact`: lay the price. `rest`: `given` was paid before, lay what is left.
   * `change`: `given` is handed over, lay what comes back.
   */
  way: 'exact' | 'rest' | 'change';
  given: number;
  target: number;
  /** The sums in it, for the memory. */
  problems: readonly Problem[];
}

/**
 * The skills new prices are made from. They are kept from one purchase to the next.
 * An adult's choice counts at once. A new vehicle goes on from the one that was built `before` it.
 */
export function pricedFor({ switches }: Pick<Progress, 'switches'>, vehicle?: Vehicle, before?: Vehicle): SkillId[] {
  return openSkills({ opened: vehicle?.pricedFor ?? before?.pricedFor ?? emptyMemory().opened }, { installed: INSTALLED, switches });
}

/** What new paint is priced from: the most that was open at any purchase. */
export function paintPricedFor({ switches, vehicles }: Pick<Progress, 'switches' | 'vehicles'>): SkillId[] {
  const latest = Object.values(vehicles).reduce<Vehicle | undefined>((most, vehicle) => ((vehicle.pricedFor?.length ?? 0) > (most?.pricedFor?.length ?? 0) ? vehicle : most), undefined);
  return pricedFor({ switches }, latest);
}

/** The largest number the player may meet. */
export function mostFor(skills: readonly SkillId[]): Most {
  return Math.max(20, ...skills.map((id) => skillOf(id).max)) as Most;
}

const LEAST_PAY = worthOf('plus20');

/** Kroner the games pay for a problem now, on average. An adult may open numbers that few games use. */
export function earns(skills: readonly SkillId[]): number {
  const each = games.map((game) => {
    const open = game.skills.filter((id) => skills.includes(id));
    return open.length > 0 ? open.reduce((sum, id) => sum + worthOf(id), 0) / open.length : LEAST_PAY;
  });
  return each.reduce((sum, pay) => sum + pay, 0) / each.length;
}

/**
 * So many solved problems a part is worth, for each vehicle in the order they are
 * built: each one is a little more work than the one before. The first has fewer parts, of
 * which two are nearly free, and the shifts help to pay it: later they give fuel.
 */
const EFFORT = [3.9, 3.2, 3.5, 3.8, 4.1] as const;
/** The same for paint. */
const PAINT_EFFORT = 5;
/** Parts of a vehicle cost this much more or less than each other. */
const SPREAD = 0.15;
/** A price may be so far from what it aims for, to be written in another way. */
const NEARLY = 0.1;
/** A new price is never more than this many times the dearest the player has seen. */
export const MOST_DEARER = 1.5;
/** Every price but those on the very first shelf is at least this. */
export const LEAST = 14;
/** The very first parts cost less than the player starts with. */
const FIRST: readonly [number, number] = [8, 12];

/** The dearest price the player has seen, or null before the first. */
export function dearestSeen({ vehicles }: Pick<Progress, 'vehicles'>): number | null {
  const prices = Object.values(vehicles).flatMap(({ offers = {} }) => Object.values(offers).map(({ price }) => price));
  return prices.length > 0 ? Math.max(...prices) : null;
}

/** The problem, when the numbers fit and its skill is open. */
export function allowed(skills: readonly SkillId[], ...numbers: Parameters<typeof problemOf>): Problem | null {
  try {
    const [operation, a, b, place] = numbers;
    const problem = problemOf(...numbers);
    if (operation === 'plus' || operation === 'minus') {
      const money = moneyOf(operation, a, b, place === 'b' ? 'b' : 'c');
      if (skills.includes(money.skill)) return money;
    }
    return skills.includes(problem.skill) ? problem : null;
  } catch {
    return null;
  }
}

const problemIn = (skills: readonly SkillId[], made: Offer['made']): Problem | null =>
  made.kind === 'sum' ? allowed(skills, 'plus', made.part, made.fitting)
  : made.kind === 'several' ? allowed(skills, 'times', made.count, made.each)
  : made.kind === 'less' ? allowed(skills, 'minus', made.full, made.off)
  : null;

type Sold = Pick<PartDefinition, 'id' | 'pieces'>;

/** Where a part is sold. */
export interface Sale {
  /** The place of the vehicle in the order they are built, from 0. */
  place?: number;
  /** The very first shelf there is. */
  first?: boolean;
  /** See `dearestSeen`. */
  dearest?: number | null;
}

/** The price of a part. The same seed, skills and sale always give the same. */
export function makeOffer(part: Sold, skills: readonly SkillId[], seed: string, { place = 0, first = false, dearest = null }: Sale = {}): Offer {
  if (first) return { part: part.id, price: createRng(`offer ${seed} ${part.id}`).int(...FIRST), made: { kind: 'whole' } };
  return offerFor(EFFORT[Math.min(place, EFFORT.length - 1)]!, part, skills, seed, dearest);
}

/** Paint costs more than a part. It is for the largest numbers the player has. */
export function makePaintOffer(paint: Sold, skills: readonly SkillId[], seed: string, dearest: number | null = null): Offer {
  return offerFor(PAINT_EFFORT, paint, skills, seed, dearest, true);
}

/** First what it is worth, and then a way to write it that comes to about that. So it costs as much work however it is written. */
function offerFor(effort: number, part: Sold, skills: readonly SkillId[], seed: string, dearest: number | null, largest = false): Offer {
  const rng = createRng(`offer ${seed} ${part.id}`);
  const high = Math.min(mostFor(skills), Math.max(LEAST, Math.floor((dearest ?? Infinity) * MOST_DEARER)));
  const worth = earns(skills) * effort * (1 - SPREAD + 2 * SPREAD * rng.next());
  const price = Math.min(high, Math.max(LEAST, Math.round(worth)));
  const several = part.pieces.counts.flatMap((count) => [2, 3, 4, 5, 6, 7, 8, 9, 10].map((each) => ({ kind: 'several', count, each }) as const))
    .filter(({ count, each }) => count * each >= LEAST && count * each <= high && Math.abs(count * each - price) <= price * NEARLY && allowed(skills, 'times', count, each));

  // As large as the money the player has learned to count.
  const fulls = IN_WORKSHOP.filter((id) => skills.includes(id)).map((id) => skillOf(id).max).slice(largest ? -1 : 0);
  const kinds = rng.shuffle([...(several.length > 0 ? ['several', 'several'] : []), ...(fulls.length > 0 ? ['less', 'less'] : []), 'sum', 'whole']);
  if (kinds[0] === 'several') {
    const made = rng.pick(several);
    return { part: part.id, price: made.count * made.each, made };
  }
  if (kinds[0] === 'less') {
    const most = rng.pick(fulls);
    const full = rng.int(Math.max(price + 5, most / 4), Math.max(price + 10, most));
    if (full <= most) return { part: part.id, price, made: { kind: 'less', full, off: full - price } };
  }
  if (kinds[0] === 'sum') {
    for (let tries = 0; tries < 40; tries += 1) {
      const fitting = rng.int(2, Math.floor(price / 2));
      const made = { kind: 'sum', part: price - fitting, fitting } as const;
      if (problemIn(skills, made)) return { part: part.id, price, made };
    }
  }
  return { part: part.id, price, made: { kind: 'whole' } };
}

/** The price the player has seen. It counts no longer when an adult has turned off something in it. */
function keptOffer(part: string, built: Vehicle | undefined, skills: readonly SkillId[]): Offer | null {
  const kept = built?.offers?.[part];
  if (!kept || kept.price > mostFor(skills)) return null;
  return kept.made.kind === 'whole' || problemIn(skills, kept.made) ? { part, ...kept } : null;
}

/** The price of paint for a launched vehicle. A price the player has seen stays as it is: save the others with `keepOffers`. */
export function paintOffer(paint: Sold, slug: string, state: Pick<Progress, 'switches' | 'vehicles'>): Offer {
  const skills = paintPricedFor(state);
  return keptOffer(paint.id, state.vehicles[slug], skills) ?? makePaintOffer(paint, skills, `${slug} paint`, dearestSeen(state));
}

/** How the player pays, with what is in the purse. */
export function makeBill(offer: Offer, purse: number, skills: readonly SkillId[], seed: string): Bill {
  const rng = createRng(`bill ${seed} ${offer.part}`);
  const most = mostFor(skills);
  const { price } = offer;
  const inside = problemIn(skills, offer.made);
  const exact: Bill = { ...offer, way: 'exact', given: 0, target: price, problems: inside ? [inside] : [] };
  // Only the very first parts and a little fuel are this cheap: there the player just lays the price.
  if (price < LEAST) return exact;
  // Two sums in one bill come only when the numbers are no longer new.
  if (inside && (most === 20 || rng.chance(0.5))) return exact;

  const ways: Bill[] = [];
  const add = (way: 'rest' | 'change', given: number, problem: Problem | null) => {
    if (problem) ways.push({ ...offer, way, given, target: problem.answer, problems: inside ? [inside, problem] : [problem] });
  };
  for (const note of MONEY.filter((value) => value >= 20 && value > price && value <= purse && value <= most).slice(0, 2)) {
    add('change', note, allowed(skills, 'minus', note, price));
  }
  for (let tries = 0; tries < 6; tries += 1) {
    const paid = rng.int(2, price - 2);
    add('rest', paid, allowed(skills, 'plus', paid, price - paid, 'b'));
  }
  if (ways.length === 0) return exact;
  // One of each way is as likely, however many there are of it.
  const way = rng.pick([...new Set(ways.map((bill) => bill.way))]);
  return rng.pick(ways.filter((bill) => bill.way === way));
}

/** Coins and notes to lay with: no larger than the numbers the player knows, or than what there is. */
export function moneyFor(bill: Bill, purse: number, skills: readonly SkillId[]): Money[] {
  const most = Math.min(mostFor(skills), bill.way === 'change' ? bill.given : purse);
  return MONEY.filter((value) => value <= most);
}

export const totalOf = (laid: readonly number[]): number => laid.reduce((sum, value) => sum + value, 0);

/** 0 is right, −4 is 4 kr too little, 3 is 3 kr too much. */
export const offBy = (bill: Bill, laid: readonly number[]): number => totalOf(laid) - bill.target;

export type Shelf = { offer: Offer; part: PartDefinition }[];

/** Parts that can be bought now. A price the player has seen stays as it is: save the others with `keepOffers`. */
export function shelfOf(vehicle: { slug: string; parts: readonly PartDefinition[] }, built: Vehicle | undefined, skills: readonly SkillId[], place: number, dearest: number | null): Shelf {
  const mounted = built?.parts ?? [];
  const first = place === 0 && mounted.length === 0;
  return vehicle.parts
    .filter(({ id, needs = [] }) => !mounted.includes(id) && needs.every((need) => mounted.includes(need)))
    .map((part) => ({ part, offer: keptOffer(part.id, built, skills) ?? makeOffer(part, skills, vehicle.slug, { place, first, dearest }) }));
}

/** What stands on the shelf. The player works out what it comes to. */
export const priceText = ({ price, made }: Offer): string =>
  made.kind === 'sum' ? `${made.part} + ${made.fitting} kr`
  : made.kind === 'several' ? `${made.count} × ${made.each} kr`
  : made.kind === 'less' ? `${made.full} − ${made.off} kr`
  : `${price} kr`;

/** For tests: every number and skill in a bill. */
export function contents(bill: Bill): { numbers: number[]; skills: SkillId[] } {
  const { made } = bill;
  const inside = made.kind === 'sum' ? [made.part, made.fitting] : made.kind === 'several' ? [made.count, made.each] : made.kind === 'less' ? [made.full, made.off] : [];
  return { numbers: [bill.price, bill.given, bill.target, ...inside], skills: bill.problems.map(({ skill }) => skill) };
}
