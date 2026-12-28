import { createRng, emptyMemory, openSkills, problemOf, skillOf } from '../maths';
import type { Problem, SkillId } from '../maths';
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
   * `several` is so many of the same.
   */
  made: { kind: 'whole' } | { kind: 'sum'; part: number; fitting: number } | { kind: 'several'; count: number; each: number };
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

/** The largest number the player may meet. */
export function mostFor(skills: readonly SkillId[]): Most {
  return Math.max(20, ...skills.map((id) => skillOf(id).max)) as Most;
}

/** Prices to aim for. One to three short rounds of a game earn one. */
const BANDS: Readonly<Record<Most, readonly [number, number]>> = { 20: [14, 20], 100: [20, 48], 1000: [110, 240] };
/** The very first part costs less than the player starts with. */
const FIRST: readonly [number, number] = [8, 12];

/** The problem, when the numbers fit and its skill is open. */
function allowed(skills: readonly SkillId[], ...numbers: Parameters<typeof problemOf>): Problem | null {
  try {
    const problem = problemOf(...numbers);
    return skills.includes(problem.skill) ? problem : null;
  } catch {
    return null;
  }
}

const problemIn = (skills: readonly SkillId[], made: Offer['made']): Problem | null =>
  made.kind === 'sum' ? allowed(skills, 'plus', made.part, made.fitting)
  : made.kind === 'several' ? allowed(skills, 'times', made.count, made.each)
  : null;

/** The price of a part. The same seed and skills always give the same. */
export function makeOffer(part: Pick<PartDefinition, 'id' | 'pieces'>, skills: readonly SkillId[], seed: string, first = false): Offer {
  const rng = createRng(`offer ${seed} ${part.id}`);
  if (first) return { part: part.id, price: rng.int(...FIRST), made: { kind: 'whole' } };
  const most = mostFor(skills);
  const [low, high] = BANDS[most];
  const several = part.pieces.counts.flatMap((count) => [2, 3, 4, 5, 6, 7, 8, 9, 10].map((each) => ({ kind: 'several', count, each }) as const))
    .filter(({ count, each }) => count * each >= Math.min(low, 22) && count * each <= high && allowed(skills, 'times', count, each));

  const kinds = rng.shuffle(several.length > 0 ? ['several', 'several', 'sum', 'whole'] : ['sum', 'whole']);
  if (kinds[0] === 'several') {
    const made = rng.pick(several);
    return { part: part.id, price: made.count * made.each, made };
  }
  const price = rng.int(low, high);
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
  if (price < BANDS[20][0]) return exact;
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

/** For tests: every number and skill in a bill. */
export function contents(bill: Bill): { numbers: number[]; skills: SkillId[] } {
  const { made } = bill;
  const inside = made.kind === 'sum' ? [made.part, made.fitting] : made.kind === 'several' ? [made.count, made.each] : [];
  return { numbers: [bill.price, bill.given, bill.target, ...inside], skills: bill.problems.map(({ skill }) => skill) };
}
