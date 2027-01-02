import { problemOf } from '../maths';
import type { Problem, Rng } from '../maths';

/**
 * What a player chooses among when several numbers make a sum: fish on a scale, beams in an opening. Wrong ones come from
 * mistakes people make, and neither luck nor the last digit gives the answer away. Why is in `docs/LEARNING.md`, part 5.
 */

export const sumOf = (numbers: readonly number[]): number => numbers.reduce((total, n) => total + n, 0);

/** The sums one makes who adds these one after another. */
export function sumsAlong(numbers: readonly number[]): Problem[] {
  let at = numbers[0] ?? 0;
  return numbers.slice(1).map((n) => problemOf('plus', (at += n) - n, n));
}

/** Too easy to see, so it is never offered. */
export const TOO_EASY = 10;

/** Blind tries that may be right, for one number and for several. */
const ONE = 1 / 6;
const SEVERAL = 1 / 8;

interface Ways {
  /** For each size: how many sets there are, how many make the sum, and how many only end in the same digit as it. */
  all: readonly number[];
  right: readonly number[];
  alike: readonly number[];
}

/** Goes through every set of what is offered. */
export function waysIn(offered: readonly number[], goal: number): Ways {
  const count = offered.length;
  const [all, right, alike] = [0, 1, 2].map(() => new Array<number>(count + 1).fill(0)) as [number[], number[], number[]];
  const sums = new Int32Array(2 ** count);
  const sizes = new Int8Array(2 ** count);
  for (let set = 1; set < sums.length; set += 1) {
    const lowest = 31 - Math.clz32(set & -set);
    const rest = set & (set - 1);
    const total = sums[set] = sums[rest]! + offered[lowest]!;
    const size = sizes[set] = sizes[rest]! + 1;
    all[size]! += 1;
    if (total === goal) right[size]! += 1;
    else if ((total - goal) % 10 === 0) alike[size]! += 1;
  }
  return { all, right, alike };
}

/** The best chance of one who takes some blindly, if they even knew how many to take. */
export const luckIn = ({ all, right }: Ways): number => Math.max(...all.map((count, size) => (count === 0 ? 0 : right[size]! / count)));

/** Whether what is offered has an answer that neither luck nor the last digit finds. */
export function isFair(offered: readonly number[], goal: number): boolean {
  if (offered.includes(TOO_EASY)) return false;
  const ways = waysIn(offered, goal);
  const fewest = ways.right.findIndex((count) => count > 0);
  if (fewest < 1 || ways.right.some((count, size) => count > ways.all[size]! * (size === 1 ? ONE : SEVERAL))) return false;
  if (fewest > 1) return ways.alike[fewest]! > 0;
  // Three that end like the answer, or two others that do so together.
  return ways.alike[1]! >= 2 || ways.alike[2]! > 0;
}

const swapped = (n: number): number => (n > 10 && n < 100 ? (n % 10) * 10 + Math.floor(n / 10) : n);

/** What makes `whole`: itself, or two pieces when that is asked for or it is 10. */
export const pieces = (rng: Rng, whole: number, parted: boolean): number[] => (whole !== TOO_EASY && !(parted && whole >= 6) ? [whole] : splitIn(rng, whole));

/** Two parts of a whole, neither of them 10. The whole is at least 2. */
export function splitIn(rng: Rng, whole: number): [number, number] {
  for (;;) {
    const part = rng.int(1, whole - 1);
    if (part !== TOO_EASY && whole - part !== TOO_EASY) return [part, whole - part];
  }
}

/** The largest number that fits with these, so that nothing is above what the player has learned. */
export const limit = (n: number): number => (n <= 20 ? 20 : n <= 100 ? 100 : 1000);

interface Wanted {
  /** What makes the sum. */
  needed: readonly number[];
  size: number;
  /** Nothing that is offered is larger. */
  most: number;
  /** Other mistakes that are likely here, such as adding where something should be taken away. */
  mistakes?: readonly number[];
  /** Would make it too easy. */
  never?: readonly number[];
}

/** The needed numbers among others, mixed. The needed ones come first in `needed` and keep that order in `at`. Null if it cannot be made fair. */
export function offer(rng: Rng, { needed, size, most, mistakes = [], never = [] }: Wanted): { offered: number[]; at: number[] } | null {
  const goal = sumOf(needed);
  if (needed.includes(TOO_EASY)) return null;
  const steps = goal > 100 ? [1, 10, 20, 100] : [1, 2];
  for (let tries = 0; tries < 60; tries += 1) {
    const tenOff = rng.shuffle(needed.flatMap((n) => [n + 10, n - 10]));
    const near = rng.shuffle([...needed.flatMap((n) => [...steps.flatMap((step) => [n - step, n + step]), swapped(n)]), ...mistakes]);
    const any = Array.from({ length: 12 }, () => rng.int(1, Math.min(most, Math.max(20, goal))));
    const others = new Set<number>();
    // The more tries it takes, the less it is held to the likely ones.
    for (const n of [...mistakes, ...tenOff.slice(0, 2), ...near.slice(tries >> 3), ...any]) {
      if (n >= 1 && n <= most && n !== TOO_EASY && n !== goal && !needed.includes(n) && !never.includes(n)) others.add(n);
      if (others.size === size - needed.length) break;
    }
    const all = [...needed, ...others];
    if (all.length < size || !isFair(all, goal)) continue;
    const places = rng.shuffle(all.map((_, i) => i));
    return { offered: places.map((i) => all[i]!), at: needed.map((_, i) => places.indexOf(i)) };
  }
  return null;
}

/**
 * The right set that has most of what the player took, so that what was right can stay. `first` is the one the task was
 * made with, and is used when nothing was right.
 */
export function nearestWay(offered: readonly number[], goal: number, taken: readonly number[], first: readonly number[]): readonly number[] {
  const wanted = taken.reduce((set, i) => set | (1 << i), 0);
  const bits = (set: number): number => {
    let count = 0;
    for (let left = set; left > 0; left &= left - 1) count += 1;
    return count;
  };
  let [best, shared] = [first, first.filter((i) => taken.includes(i)).length];
  for (let set = 1; set < 2 ** offered.length; set += 1) {
    const common = bits(set & wanted);
    const size = bits(set);
    if (common < shared || (common === shared && (shared === 0 || size >= best.length))) continue;
    const way = offered.map((_, i) => i).filter((i) => set & (1 << i));
    if (sumOf(way.map((i) => offered[i]!)) === goal) [best, shared] = [way, common];
  }
  // What the player took first stays first.
  return [...taken.filter((i) => best.includes(i)), ...best.filter((i) => !taken.includes(i))];
}

/**
 * Where the second try starts: what was right stays. When nothing was right and more than one is needed, one of them is there, so
 * that the help never shows something that is not seen in the scene. At least one is always left to find.
 */
export function staysOf(offered: readonly number[], right: readonly number[], given: readonly number[]): readonly number[] {
  const kept = right.filter((i) => given.includes(i));
  if (kept.length > 0 || right.length < 2) return kept.slice(0, right.length - 1);
  // Not one of two equal ones: it would tell the other too.
  const one = right.find((i) => right.every((other) => other === i || offered[other] !== offered[i]));
  return one === undefined ? [] : [one];
}
