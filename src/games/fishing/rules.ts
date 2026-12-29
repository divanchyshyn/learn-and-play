import { problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';

/** Orders from the harbour in each level. */
export const ORDERS_PER_LEVEL = 4;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20', 'doubles',
  'bonds100', 'plus100', 'minus100', 'missing100',
  'table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
  'plus1000', 'minus1000',
  'divide2', 'divide10', 'divide5', 'divide3', 'divide4', 'divide6', 'divide8', 'divide9', 'divide7',
] as const satisfies readonly SkillId[];

/** Fish that together weigh exactly this much. */
export interface Exact {
  kind: 'exact';
  /** Kilos. With boxes it is their number times what is in each. */
  goal: number;
  boxes: { count: number; each: number } | null;
  /** The weight of every fish, and which of them hang on the scale from the start. */
  fish: readonly number[];
  aboard: readonly number[];
  /** What it pays for when the numbers of the order decide it. Else the player's own sum does. */
  problem: Problem | null;
  /** Sums the player makes that are paid for, and whether the last fish was a number to find. */
  most: number;
  missing: boolean;
  /** The scale shows no more than this, so that no number is above what is open. */
  scale: number;
}

/** Every fish that can be cut in pieces of this weight, with nothing left over. */
export interface Cut {
  kind: 'cut';
  each: number;
  fish: readonly number[];
  aboard: readonly number[];
  /** Whether it is practised as multiplication or as division. */
  as: 'times' | 'divide';
}

export type Order = Exact | Cut;

const SMALLEST_GOAL = 5;

const sum = (numbers: readonly number[]): number => numbers.reduce((total, n) => total + n, 0);

const fishIn = (level: number): number => (level >= 6 ? 8 : level >= 3 ? 7 : 6);

function split(rng: Rng, whole: number): [number, number] {
  const part = rng.int(1, whole - 1);
  return [part, whole - part];
}

/** The fish that are needed, and others of nearly the same weight. None of the others is in `never`. */
function school(rng: Rng, needed: readonly number[], goal: number, size: number, never: readonly number[] = []): number[] {
  const steps = goal > 100 ? [1, 10, 20, 100] : [1, 2, 10];
  const near = rng.shuffle(needed.flatMap((n) => steps.flatMap((step) => [n - step, n + step])));
  const any = rng.shuffle(Array.from({ length: Math.min(goal - 1, 40) }, (_, i) => i + 1));
  // For a small order there are not enough smaller ones.
  const heavier = [1, 2, 3, 4].map((n) => goal + n);
  const others = [...new Set([...[...near, ...any].filter((n) => n < goal), ...heavier])].filter((n) => n >= 1 && !needed.includes(n) && !never.includes(n));
  return [...needed, ...others.slice(0, size - needed.length)];
}

/** Mixes the fish, and finds again those that hang on the scale. */
function mixed(rng: Rng, fish: readonly number[], hanging: number): Pick<Exact, 'fish' | 'aboard'> {
  const places = rng.shuffle(fish.map((_, i) => i));
  return { fish: places.map((i) => fish[i]!), aboard: Array.from({ length: hanging }, (_, i) => places.indexOf(i)) };
}

/** Fish in the table of `each`, among fish that are not. */
function toCut(each: number, times: number, as: Cut['as'], level: number, rng: Rng): Cut {
  const right = level >= 4 ? 3 : 2;
  const others = rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10].filter((k) => k !== times)).slice(0, right - 1);
  const fits = [times, ...others].map((k) => k * each);
  const near = rng.shuffle(fits.flatMap((n) => [n - 1, n + 1, n - 2, n + 2, n + 3, n - 3]));
  const wrong = [...new Set(near)].filter((n) => n >= 1 && n < 100 && n % each !== 0).slice(0, 3);
  return { kind: 'cut', each, as, fish: rng.shuffle([...fits, ...wrong]), aboard: [] };
}

/** Turns a problem into an order, or null when the numbers do not make a good one. */
export function toOrder(problem: Problem, level: number, rng: Rng): Order | null {
  const { operation, a, b, c, missing, skill } = problem;
  const size = fishIn(level);
  if (operation === 'divide') return toCut(b, c, 'divide', level, rng);
  if (operation === 'double') {
    if (c < SMALLEST_GOAL) return null;
    // To 20 the scale and the fish stay there too.
    return { kind: 'exact', goal: c, boxes: { count: 2, each: a }, ...mixed(rng, school(rng, split(rng, c), c, size), 0), problem, most: 1, missing: false, scale: c <= 20 ? 20 : 100 };
  }
  if (operation === 'times') {
    const table = Number(skill.slice('table'.length));
    if (level >= 2 && rng.chance(0.4)) return toCut(table, c / table, 'times', level, rng);
    if (a < 2 || b < 2 || c < SMALLEST_GOAL) return null;
    return { kind: 'exact', goal: c, boxes: { count: a, each: b }, ...mixed(rng, school(rng, split(rng, c), c, size), 0), problem, most: 1, missing: false, scale: 100 };
  }

  const goal = operation === 'minus' && missing === 'c' ? c : Math.max(a, b, c);
  const largest = Math.max(a, b, c);
  const scale = largest <= 20 ? 20 : largest <= 100 ? 100 : 1000;
  if (goal < SMALLEST_GOAL) return null;
  if (operation === 'minus' && missing === 'c') {
    // Too much hangs there already: some of it has to go back.
    if (b < 1 || b === c) return null;
    const hanging = [b, ...split(rng, c)];
    const others = school(rng, hanging, c, size).slice(hanging.length);
    return { kind: 'exact', goal, boxes: null, ...mixed(rng, [...hanging, ...others], hanging.length), problem, most: 0, missing: false, scale };
  }
  const parts = operation === 'plus' ? [a, b] : [b, c];
  if (parts.some((n) => n < 1)) return null;
  // One of them hangs there already when the problem is to find what is missing.
  const known = missing === 'c' ? 0 : 1;
  const [first, second] = (known && missing === 'a' ? [parts[1], parts[0]] : parts) as [number, number];
  // Later one of the fish is not there, and has to be made of two.
  const pieces = level >= 3 && second >= 4 && rng.chance(0.5) ? split(rng, second) : [second];
  const needed = [first, ...pieces];
  const fish = school(rng, needed, goal, size, [second]);
  return { kind: 'exact', goal, boxes: null, ...mixed(rng, fish, known), problem: null, most: pieces.length, missing: missing !== 'c', scale };
}

/** The orders of a level. `choose` gives problems that suit the player. */
export function ordersFor(choose: (count: number) => readonly Problem[], level: number, rng: Rng, count = ORDERS_PER_LEVEL): Order[] {
  const orders: Order[] = [];
  for (let tries = 0; tries < 20 && orders.length < count; tries += 1) {
    for (const problem of choose(count)) {
      const made = toOrder(problem, level, rng);
      if (made && orders.length < count) orders.push(made);
    }
  }
  while (orders.length < count) orders.push(toOrder(problemOf('plus', 8, 3 + orders.length), 1, rng)!);
  return orders;
}

export type Outcome =
  /** Below zero is too little, above is too much. */
  | { kind: 'weight'; total: number; off: number }
  /** A fish that does not divide, and what is left of it. */
  | { kind: 'left'; weight: number; left: number }
  /** All that hang there divide, but there are more in the sea. */
  | { kind: 'more' }
  | { kind: 'right'; total: number };

export function deliver(order: Order, caught: readonly number[]): Outcome {
  const weights = caught.map((i) => order.fish[i]!);
  const total = sum(weights);
  if (order.kind === 'exact') return total === order.goal ? { kind: 'right', total } : { kind: 'weight', total, off: total - order.goal };
  const wrong = weights.find((n) => n % order.each !== 0);
  if (wrong !== undefined) return { kind: 'left', weight: wrong, left: wrong % order.each };
  return weights.length < order.fish.filter((n) => n % order.each === 0).length ? { kind: 'more' } : { kind: 'right', total };
}

/** The problems in an order that is filled, as the player filled it. */
export function problemsIn(order: Order, caught: readonly number[]): Problem[] {
  const weights = caught.map((i) => order.fish[i]!);
  if (order.kind === 'cut') {
    return weights.map((n) => (order.as === 'times' ? problemOf('times', n / order.each, order.each) : problemOf('divide', n, order.each)));
  }
  let at = weights[0]!;
  const sums = weights.slice(1).map((n, i) => {
    const step = problemOf('plus', at, n, order.missing && i === weights.length - 2 ? 'b' : 'c');
    at += n;
    return step;
  });
  return [...(order.problem ? [order.problem] : []), ...(order.most > 0 ? sums.slice(-order.most) : [])];
}
