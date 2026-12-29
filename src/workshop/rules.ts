import { games } from '../games/registry';
import { createRng, emptyMemory, moneyOf, openSkills, problemOf, skillOf, SKILLS } from '../maths';
import type { Problem, SkillId } from '../maths';
import { PAY } from '../progress/pay';
import type { Progress, Vehicle } from '../progress/saved';
import type { PartDefinition } from '../vehicles/contract';

/** Norwegian coins, then notes. */
export const MONEY = [1, 5, 10, 20, 50, 100, 200, 500, 1000] as const;
export type Money = (typeof MONEY)[number];
export const isCoin = (value: Money): boolean => value <= 20;
/** So much fits on the counter. The largest amount there is needs fewer. */
export const COUNTER = 30;

export type Most = 20 | 100 | 1000;

/** What a part costs, and how the price is put together. */
export interface Offer {
  part: string;
  price: number;
  /**
   * `whole` is one price. `sum` is the part and the work of fitting it.
   * `several` is so many of the same. `less` is a price that is cut, so that the
   * numbers can be larger than what the player can earn.
   */
  made: { kind: 'whole' } | { kind: 'sum'; part: number; fitting: number } | { kind: 'several'; count: number; each: number } | { kind: 'less'; full: number; off: number };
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
  /** The sums in it, for the memory and the hints. */
  problems: readonly Problem[];
}

/**
 * The skills prices are made from. They are kept from one purchase to the next,
 * so that a price never moves while the player saves for it. An adult's choice
 * counts at once. A new vehicle goes on from the one that was built `before` it.
 */
export function pricedFor({ switches }: Pick<Progress, 'switches'>, vehicle?: Vehicle, before?: Vehicle): SkillId[] {
  return openSkills({ ...emptyMemory(), opened: vehicle?.pricedFor ?? before?.pricedFor ?? emptyMemory().opened }, switches);
}

/** What paint is priced from: the most that was open at any purchase, so that a price does not move while the player saves for it. */
export function paintPricedFor({ switches, vehicles }: Pick<Progress, 'switches' | 'vehicles'>): SkillId[] {
  const latest = Object.values(vehicles).reduce<Vehicle | undefined>((most, vehicle) => ((vehicle.pricedFor?.length ?? 0) > (most?.pricedFor?.length ?? 0) ? vehicle : most), undefined);
  return pricedFor({ switches }, latest);
}

/** The largest number the player may meet. */
export function mostFor(skills: readonly SkillId[]): Most {
  return Math.max(20, ...skills.map((id) => skillOf(id).max)) as Most;
}

/** The skills that are practised here, and in no game. */
export const SKILLS_USED = ['money100', 'money1000'] as const satisfies readonly SkillId[];

/** Kroner the games pay for a problem now, on average. An adult may open numbers that few games use. */
export function earns(skills: readonly SkillId[]): number {
  const each = games.map((game) => {
    const open = SKILLS.filter(({ id }) => game.skills.includes(id) && skills.includes(id));
    return open.length > 0 ? open.reduce((sum, { topic }) => sum + PAY[topic], 0) / open.length : PAY.to20;
  });
  return each.reduce((sum, pay) => sum + pay, 0) / each.length;
}

/** Prices to aim for. One to three short rounds of a game earn one. */
function band(skills: readonly SkillId[]): readonly [low: number, high: number] {
  if (mostFor(skills) === 20) return [LEAST, 20];
  const pay = earns(skills);
  return [Math.round(Math.max(LEAST, pay * 2.6)), Math.round(Math.max(26, pay * pay * 0.9))];
}
/** Every price but the very first is at least this. */
const LEAST = 14;
/** The very first part costs less than the player starts with. */
const FIRST: readonly [number, number] = [8, 12];

/** The problem, when the numbers fit and its skill is open. */
function allowed(skills: readonly SkillId[], ...numbers: Parameters<typeof problemOf>): Problem | null {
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

/** The price of a part. The same seed and skills always give the same. */
export function makeOffer(part: Sold, skills: readonly SkillId[], seed: string, first = false): Offer {
  if (first) return { part: part.id, price: createRng(`offer ${seed} ${part.id}`).int(...FIRST), made: { kind: 'whole' } };
  return offerIn(band(skills), part, skills, seed);
}

/** Paint costs as much as a dear part, and more. It is for the largest numbers the player has. */
export function makePaintOffer(paint: Sold, skills: readonly SkillId[], seed: string): Offer {
  const [low, high] = band(skills);
  return offerIn([Math.round((low + high) / 2), Math.min(mostFor(skills), Math.round(high * 1.4))], paint, skills, seed, true);
}

function offerIn([low, high]: readonly [number, number], part: Sold, skills: readonly SkillId[], seed: string, largest = false): Offer {
  const rng = createRng(`offer ${seed} ${part.id}`);
  const several = part.pieces.counts.flatMap((count) => [2, 3, 4, 5, 6, 7, 8, 9, 10].map((each) => ({ kind: 'several', count, each }) as const))
    .filter(({ count, each }) => count * each >= (largest ? low : Math.min(low, 22)) && count * each <= high && allowed(skills, 'times', count, each));

  // As large as the money the player has learned to count.
  const fulls = SKILLS_USED.filter((id) => skills.includes(id)).map((id) => skillOf(id).max).slice(largest ? -1 : 0);
  const kinds = rng.shuffle([...(several.length > 0 ? ['several', 'several'] : []), ...(fulls.length > 0 ? ['less', 'less'] : []), 'sum', 'whole']);
  if (kinds[0] === 'several') {
    const made = rng.pick(several);
    return { part: part.id, price: made.count * made.each, made };
  }
  const price = rng.int(low, high);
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

/** How the player pays, with what is in the purse. */
export function makeBill(offer: Offer, purse: number, skills: readonly SkillId[], seed: string): Bill {
  const rng = createRng(`bill ${seed} ${offer.part}`);
  const most = mostFor(skills);
  const { price } = offer;
  const inside = problemIn(skills, offer.made);
  const exact: Bill = { ...offer, way: 'exact', given: 0, target: price, problems: inside ? [inside] : [] };
  // Only the very first part is this cheap: there the player just lays the price.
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

/** Parts that can be bought now. */
export function shelfOf(vehicle: { slug: string; parts: readonly PartDefinition[] }, built: Vehicle | undefined, skills: readonly SkillId[], isFirstVehicle: boolean): Shelf {
  const mounted = built?.parts ?? [];
  return vehicle.parts
    .filter(({ id, needs = [] }) => !mounted.includes(id) && needs.every((need) => mounted.includes(need)))
    .map((part) => ({ part, offer: makeOffer(part, skills, `${vehicle.slug} ${mounted.length}`, isFirstVehicle && mounted.length === 0) }));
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
