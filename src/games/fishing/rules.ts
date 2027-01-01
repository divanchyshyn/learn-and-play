import { hasEquations, makeProblem, problemOf } from '../../maths';
import type { Practice, Problem, Rng, SkillId } from '../../maths';
import { isFair, nearestWay, offer, splitIn, staysOf, sumOf, TOO_EASY } from '../offer';

/** Orders from the harbour in each level. */
export const ORDERS_PER_LEVEL = 4;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20', 'doubles', 'balance20',
  'bonds100', 'plus100', 'minus100', 'missing100',
  'table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
  'plus1000', 'minus1000',
  // Not by 2, 5 and 10: there the last digit of a fish would tell whether it can be cut.
  'divide3', 'divide4', 'divide6', 'divide8', 'divide9', 'divide7',
] as const satisfies readonly SkillId[];

/** Fish among which some are to be taken. */
interface Fish {
  fish: readonly number[];
  /** The set that the task was made with. */
  way: readonly number[];
}

/** Catch fish that weigh exactly this much, together with the crate if there is one. */
export interface Catch extends Fish {
  kind: 'catch';
  goal: number;
  /** A sealed crate that hangs on the scale and stays there. 0 when there is none. */
  crate: number;
  boxes: { count: number; each: number } | null;
  /** What it is practised as. Null when it is the sum the player makes. */
  problem: Problem | null;
  /** Sums the player makes that are told too. */
  most: number;
}

/** Too many hang there, and the hold is closed. Only take off, until it is right. */
export interface Off extends Fish {
  kind: 'off';
  /** What hangs there, and what is to be left. */
  has: number;
  goal: number;
  problem: Problem;
}

/** The same with fish of 1 kg each, for small numbers: say how many to let go. */
export interface Release {
  kind: 'release';
  has: number;
  goal: number;
  problem: Problem;
}

/** A beam with two sides that must weigh the same: `known + ? = x + y`. */
export interface Balance extends Fish {
  kind: 'balance';
  known: number;
  against: readonly [number, number];
  practice: Practice;
}

/** Every fish that can be cut in pieces of this weight, with nothing left over. */
export interface Cut extends Fish {
  kind: 'cut';
  each: number;
  /** Whether it is practised as multiplication or as division. */
  as: 'times' | 'divide';
}

export type Order = Catch | Off | Release | Balance | Cut;

/** Places among the fish: those that were caught, or in `off` taken off. In `release` one number, the fish that were let go. */
export type Answer = readonly number[];

const SMALLEST_GOAL = 5;

/** With fewer a blind number would be right too often. */
const FEWEST_HANGING = 8;

const fishIn = (level: number): number => (level >= 6 ? 8 : level >= 3 ? 7 : 6);
/** One that is alone in being right needs more around it. */
const FOR_ONE = 8;

/** The largest number that fits with these, so that nothing is above what the player has learned. */
const limit = (n: number): number => (n <= 20 ? 20 : n <= 100 ? 100 : 1000);

/** What makes `whole`: itself, or two pieces when that is asked for or it is 10. Null when it cannot be parted. */
function pieces(rng: Rng, whole: number, parted: boolean): number[] | null {
  if (whole !== TOO_EASY && !(parted && whole >= 6)) return [whole];
  return splitIn(rng, whole);
}

function toCatch(rng: Rng, level: number, needed: readonly number[], more: Partial<Catch> = {}): Catch | null {
  const { crate = 0 } = more;
  const sum = sumOf(needed);
  const goal = crate + sum;
  const made = offer(rng, {
    needed, size: needed.length === 1 ? FOR_ONE : fishIn(level), most: limit(goal), never: [sum, goal],
    // Adding the crate once more, or taking the wrong way round.
    mistakes: crate > 0 ? [goal + crate, Math.abs(sum - crate), crate].filter((n) => n !== sum) : [],
  });
  return made && { kind: 'catch', goal, crate, boxes: null, problem: null, most: 1, fish: made.offered, way: made.at, ...more };
}

/** So many different numbers, none of them 10, that make the whole. */
function parted(rng: Rng, whole: number, count: number): number[] | null {
  const parts: number[] = [];
  let left = whole;
  for (let i = count; i > 1; i -= 1) {
    const most = Math.min(Math.ceil((2.2 * left) / i), left - i + 1);
    if (most < 1) return null;
    const part = rng.int(1, most);
    parts.push(part);
    left -= part;
  }
  parts.push(left);
  return left < 1 || parts.includes(TOO_EASY) || new Set(parts).size < count ? null : parts;
}

/** Fish that weigh `has` together, where some of them weigh exactly what is too much. */
function toTakeOff(rng: Rng, level: number, problem: Problem, has: number, goal: number): Off | null {
  const much = has - goal;
  const size = level >= 5 ? 7 : 6;
  for (let tries = 0; tries < 200; tries += 1) {
    const taken = pieces(rng, much, much >= 6 && rng.chance(0.8))!;
    // One of those that stay is nearly right.
    const near = rng.pick([much - 1, much + 1, much - 10, much + 10, taken[0]! - 1, taken[0]! + 1]);
    const rest = near > 0 && near < goal ? parted(rng, goal - near, size - taken.length - 1) : null;
    const fish = rest && [...taken, near, ...rest];
    if (!fish || new Set(fish).size < size || (taken.length > 1 && fish.includes(much)) || !isFair(fish, much)) continue;
    const places = rng.shuffle(fish.map((_, i) => i));
    return { kind: 'off', has, goal, problem, fish: places.map((i) => fish[i]!), way: taken.map((_, i) => places.indexOf(i)) };
  }
  return null;
}

/** Fish in the table of `each`, among fish that are not. */
function toCut(each: number, times: number, as: Cut['as'], level: number, rng: Rng): Cut {
  const right = level >= 4 ? 3 : 2;
  const fits = [times, ...rng.shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10].filter((k) => k !== times)).slice(0, right - 1)].map((k) => k * each);
  const isWrong = (n: number): boolean => n >= 1 && n < 100 && n !== TOO_EASY && n % each !== 0;
  const alike = rng.shuffle(fits.flatMap((n) => [n + 10, n - 10])).filter(isWrong);
  const near = rng.shuffle(fits.flatMap((n) => [n - 1, n + 1, n - 2, n + 2])).filter(isWrong);
  const fish = [...new Set([...fits, alike[0]!, ...near])].slice(0, 6);
  const places = rng.shuffle(fish.map((_, i) => i));
  return { kind: 'cut', each, as, fish: places.map((i) => fish[i]!), way: fits.map((_, i) => places.indexOf(i)) };
}

/** The numbers for a fact of `balance20`, as `known + ? = x + y`. */
function sides(fact: string, rng: Rng): [known: number, x: number, y: number] | null {
  const sort = fact.slice('balance20/'.length);
  const whole = sort === 'to-10' ? 10 : sort === 'over-10' ? rng.int(11, 18) : sort === 'any' ? rng.int(7, 20) : rng.int(6, 18);
  const x = rng.int(1, whole - 1);
  const y = whole - x;
  const by = rng.pick([-1, 1]);
  const known = sort === 'same-number' ? rng.pick([x, y]) : sort === 'one-more' ? x + by : sort === 'two-more' ? x + 2 * by : rng.int(1, whole - 1);
  const rest = whole - known;
  if (known < 1 || rest < 1 || rest === TOO_EASY || x === y) return null;
  if (sort !== 'same-number' && (known === x || known === y)) return null;
  if (sort === 'over-10' && (x > 9 || y > 9)) return null;
  if (sort === 'far-apart' && Math.min(Math.abs(known - x), Math.abs(known - y)) < 3) return null;
  return [known, x, y];
}

function toBalance(practice: Practice, rng: Rng): Balance | null {
  for (let tries = 0; tries < 40; tries += 1) {
    const found = sides(practice.fact, rng);
    if (!found) continue;
    const [known, x, y] = found;
    const rest = x + y - known;
    // The mistakes: the sum of the other side, a number that is copied, and everything added.
    const made = offer(rng, { needed: [rest], size: FOR_ONE, most: 20, mistakes: [x + y, known + x + y, x, y].filter((n) => n !== rest) });
    if (made) return { kind: 'balance', known, against: [x, y], practice, fish: made.offered, way: made.at };
  }
  return null;
}

/** Turns a problem into an order, or null when the numbers do not make a good one. */
export function toOrder(problem: Problem, level: number, rng: Rng): Order | null {
  const { operation, a, b, c, missing, skill } = problem;
  if (operation === 'divide') return toCut(b, c, 'divide', level, rng);
  if (operation === 'double' || operation === 'times') {
    const [count, each] = operation === 'double' ? [2, a] : [a, b];
    const table = Number(skill.slice('table'.length));
    if (table > 2 && table % 5 !== 0 && level >= 2 && rng.chance(0.4)) return toCut(table, c / table, 'times', level, rng);
    if (count < 2 || each < 2 || c < SMALLEST_GOAL) return null;
    return toCatch(rng, level, splitIn(rng, c), { boxes: { count, each }, problem });
  }
  if (Math.max(a, b, c) < SMALLEST_GOAL) return null;
  if (operation === 'minus' && missing !== 'a') {
    // What hangs there, and what the harbour wants: one of the two others is asked for.
    const goal = missing === 'c' ? b : c;
    if (goal < 1 || goal >= a) return null;
    if (a <= 20 && a > FEWEST_HANGING) return { kind: 'release', has: a, goal, problem };
    const other = missing === 'c' ? c : b;
    return (a > 20
      ? toTakeOff(rng, level, problem, a, goal)
        // Too little would be left, so that little is taken off instead. The same numbers, with another one of them to find.
        ?? (other > 0 ? toTakeOff(rng, level, { ...problem, missing: missing === 'c' ? 'b' : 'c', answer: goal }, a, other) : null)
      : null) ?? toCatch(rng, level, pieces(rng, a - goal, false)!, { crate: goal, problem });
  }
  const parts = operation === 'plus' ? [a, b] as const : [b, c] as const;
  if (parts[0] < 1 || parts[1] < 1) return null;
  const later = level >= 3 && rng.chance(0.5);
  if (operation === 'plus' && missing !== 'c') {
    // One part is in a crate that cannot be opened.
    const [crate, rest] = missing === 'a' ? [b, a] : [a, b];
    const needed = pieces(rng, rest, later)!;
    return toCatch(rng, level, needed, { crate, problem, most: needed.length - 1 });
  }
  const told = operation === 'minus' ? problem : null;
  // 10 is never a fish, but it can be in the crate.
  const [crate, rest] = parts[0] === TOO_EASY ? parts : parts[1] === TOO_EASY ? [parts[1], parts[0]] : [0, 0];
  if (crate > 0) return toCatch(rng, level, pieces(rng, rest, later)!, { crate, problem, most: 0 });
  const [first, second] = rng.shuffle(parts) as [number, number];
  const needed = [first, ...pieces(rng, second, later)!];
  return toCatch(rng, level, needed, { problem: told, most: told ? 0 : needed.length - 1 });
}

/** The orders of a level. `choose` gives what suits the player. */
export function ordersFor(choose: (count: number) => readonly Practice[], level: number, rng: Rng, count = ORDERS_PER_LEVEL): Order[] {
  const orders: Order[] = [];
  for (let tries = 0; tries < 20 && orders.length < count; tries += 1) {
    for (const practice of choose(count)) {
      const made = hasEquations(practice.skill) ? toOrder(makeProblem(practice.skill, rng, practice.fact), level, rng) : toBalance(practice, rng);
      // Nothing is asked twice in a row.
      const before = orders.at(-1);
      const again = made && before && made.kind === before.kind && 'goal' in made && 'goal' in before && made.goal === before.goal;
      if (made && !again && orders.length < count) orders.push(made);
    }
  }
  for (let more = 1; orders.length < count; more += 1) {
    const made = toOrder(problemOf('plus', 7, 2 + (more % 7)), 1, rng);
    if (made) orders.push(made);
  }
  return orders;
}

/** `left` is a fish that does not divide. `more`: all that were taken divide, but there are more of them. */
export type Outcome = 'right' | 'little' | 'much' | 'left' | 'more';

const weightOf = (fish: readonly number[], places: readonly number[]): number => places.reduce((total, i) => total + fish[i]!, 0);

/** What the fish in an answer must weigh together. */
const asked = (order: Exclude<Order, Cut>): number => {
  switch (order.kind) {
    case 'catch': return order.goal - order.crate;
    case 'balance': return order.against[0] + order.against[1] - order.known;
    default: return order.has - order.goal;
  }
};

export function deliver(order: Order, answer: Answer): Outcome {
  if (order.kind === 'cut') {
    if (answer.some((i) => order.fish[i]! % order.each !== 0)) return 'left';
    return answer.length < order.way.length ? 'more' : 'right';
  }
  const off = (order.kind === 'release' ? answer[0] ?? 0 : weightOf(order.fish, answer)) - asked(order);
  if (off === 0) return 'right';
  // What is taken off too little hangs there too much.
  return (order.kind === 'off' || order.kind === 'release' ? off > 0 : off < 0) ? 'little' : 'much';
}

/** An answer that is right, and as much as possible like the one that was given. */
export function rightAnswer(order: Order, given: Answer = []): Answer {
  if (order.kind === 'release') return [asked(order)];
  if (order.kind === 'cut') return [...given.filter((i) => order.way.includes(i)), ...order.way.filter((i) => !given.includes(i))];
  return nearestWay(order.fish, asked(order), given, order.way);
}

/** What hangs there, or is off, when the second try starts. */
export const afterMiss = (order: Order, given: Answer): Answer =>
  (order.kind === 'release' ? [] : staysOf(order.fish, rightAnswer(order, given), given));

/** What is told when an order is filled with this answer. */
export function practisedIn(order: Order, answer: Answer): Practice[] {
  if (order.kind === 'release' || order.kind === 'off') return [order.problem];
  if (order.kind === 'balance') return [order.practice];
  const weights = answer.map((i) => order.fish[i]!);
  if (order.kind === 'cut') return weights.map((n) => (order.as === 'times' ? problemOf('times', n / order.each, order.each) : problemOf('divide', n, order.each)));
  let at = weights[0]!;
  const sums = weights.slice(1).map((n) => {
    at += n;
    return problemOf('plus', at - n, n);
  });
  return [...(order.problem ? [order.problem] : []), ...(order.most > 0 ? sums.slice(-order.most) : [])];
}
