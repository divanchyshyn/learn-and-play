import { createRng, problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';
import { isOpen } from '../open';
import type { Choose } from '../open';

/** Yards in each level. */
export const YARDS_PER_LEVEL = 3;

export const SKILLS_USED = ['plus20', 'minus20', 'plus100', 'minus100', 'doubles', 'halves', 'plus1000', 'minus1000'] as const satisfies readonly SkillId[];

/** What a tile does to the battery. */
export type Effect = { by: number } | { times: 2 } | { halve: 2 };

/** Tiles are numbered row by row, from the far left. */
export interface Yard {
  wide: number;
  high: number;
  /** Null for the start and the station, 'wall' where nobody can drive. */
  tiles: readonly (Effect | 'wall' | null)[];
  start: number;
  station: number;
  /** The battery at the start, what the station needs, and the most it holds. */
  charge: number;
  goal: number;
  full: number;
  /** A way that arrives with the right charge. The game drives it when the player does not find one. */
  way: readonly number[];
}

export function neighbours({ wide, high, tiles }: Pick<Yard, 'wide' | 'high' | 'tiles'>, at: number): number[] {
  const [x, y] = [at % wide, Math.floor(at / wide)];
  return ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)
    .map(([dx, dy]) => [x + dx, y + dy] as const)
    .filter(([nx, ny]) => nx >= 0 && ny >= 0 && nx < wide && ny < high)
    .map(([nx, ny]) => ny * wide + nx)
    .filter((tile) => tiles[tile] !== 'wall');
}

/** Every way from the start to the station that crosses no tile twice. */
export function allPaths(yard: Pick<Yard, 'wide' | 'high' | 'tiles' | 'start' | 'station'>): number[][] {
  const found: number[][] = [];
  const walk = (path: number[]) => {
    const at = path.at(-1)!;
    if (at === yard.station) {
      found.push([...path]);
      return;
    }
    for (const next of neighbours(yard, at)) if (!path.includes(next)) walk([...path, next]);
  };
  walk([yard.start]);
  return found;
}

export interface Drive {
  /** The battery on every tile of the path, from the start. It ends early when the battery is empty. */
  charges: number[];
  /** Reached the station. */
  arrived: boolean;
  /** Too little is below zero, too much above. */
  off: number;
  problems: Problem[];
}

export function after(effect: Effect, charge: number): number {
  return 'by' in effect ? charge + effect.by : 'times' in effect ? charge * 2 : charge / 2;
}

/** Drives a path. The battery stops the rover at zero, and never holds more than full. */
export function drive(yard: Yard, path: readonly number[]): Drive {
  const charges = [yard.charge];
  const problems: Problem[] = [];
  let arrived = true;
  for (const tile of path.slice(1)) {
    const before = charges.at(-1)!;
    const effect = yard.tiles[tile];
    if (!effect || effect === 'wall') {
      charges.push(before);
      continue;
    }
    const now = after(effect, before);
    if (now < 0) {
      charges.push(0);
      arrived = false;
      break;
    }
    charges.push(Math.min(now, yard.full));
    // Halves of odd numbers are no problem in the engine, and neither is a battery that was full.
    if (now <= yard.full && Number.isInteger(before) && Number.isInteger(now) && before > 0) {
      problems.push('by' in effect ? problemOf(effect.by > 0 ? 'plus' : 'minus', before, Math.abs(effect.by)) : problemOf('times' in effect ? 'double' : 'halve', before, 2));
    }
  }
  return { charges, arrived, off: arrived ? charges.at(-1)! - yard.goal : -yard.goal, problems };
}

/** Never went empty and never ran over, so every number on the way was true. */
const isClean = (yard: Yard, path: readonly number[]): boolean => {
  const steps = path.length - 2;
  const { charges, arrived, problems } = drive(yard, path);
  return arrived && problems.length === steps && charges.every(Number.isInteger);
};

/**
 * Smaller yards with fewer ways come first, so that the sum, and not the way, is the exercise. Three by three has 12 ways from the
 * one corner to the other, and fewer than that would let a way picked at random be right more than one time in ten.
 */
export const sizeFor = (level: number): [wide: number, high: number, walls: number] =>
  level <= 4 ? [3, 3, 0] : level <= 9 ? [4, 3, 2] : level <= 14 ? [4, 3, 1] : [4, 4, 3];

/** Never among the numbers on the ground: it is too easy to see. */
const PLAIN = 10;

const effectOf = ({ operation, b }: Problem): Effect =>
  operation === 'double' ? { times: 2 } : operation === 'halve' ? { halve: 2 } : { by: operation === 'plus' ? b : -b };

function otherEffect(rng: Rng, full: number, problem: Problem): Effect {
  if (problem.operation === 'double' && rng.chance(0.15)) return { times: 2 };
  if (problem.operation === 'halve' && rng.chance(0.15)) return { halve: 2 };
  let size = PLAIN;
  while (size === PLAIN) {
    size = full === 20 ? rng.int(1, 8)
      : full === 100 ? (rng.chance(0.5) ? rng.int(1, 4) * 10 : rng.int(2, 15))
      : rng.pick([rng.int(1, 4) * 100, rng.int(2, 25) * 10, rng.int(11, 99)]);
  }
  return { by: rng.chance(0.5) ? size : -size };
}

/** A way picked at random is right at most this often. */
export const MOST_BLIND = 0.1;

function tryYard(problem: Problem, level: number, rng: Rng, least: number): Yard | null {
  const [wide, high, walls] = sizeFor(level);
  const largest = Math.max(problem.a, problem.b, problem.c, least);
  const full = largest > 100 ? 1000 : largest > 20 ? 100 : 20;
  const [start, station] = [(high - 1) * wide, wide - 1];
  const middle = Array.from({ length: wide * high }, (_, i) => i).filter((i) => i !== start && i !== station);
  const walled = new Set(rng.shuffle(middle).slice(0, walls));
  const tiles: (Effect | 'wall' | null)[] = Array.from({ length: wide * high }, (_, i) =>
    i === start || i === station ? null : walled.has(i) ? 'wall' : otherEffect(rng, full, problem));
  const plan = { wide, high, tiles, start, station };

  const paths = allPaths(plan);
  if (paths.length < 1 / MOST_BLIND) return null;
  const shortest = Math.min(...paths.map((path) => path.length));
  // The chosen problem is the first thing on one way that works.
  const way = rng.pick(paths.filter((path) => path.length <= shortest + 2));
  tiles[way[1]!] = effectOf(problem);
  const yard: Yard = { ...plan, charge: problem.a, goal: 0, full, way };
  if (!isClean(yard, way)) return null;
  yard.goal = drive(yard, way).charges.at(-1)!;
  if (yard.goal < 1 || yard.goal === yard.charge || yard.goal === PLAIN) return null;

  const isRight = (path: readonly number[]): boolean => drive(yard, path).arrived && drive(yard, path).off === 0;
  const right = paths.filter(isRight);
  if (right.length > paths.length * MOST_BLIND) return null;
  // One who only takes the shortest ways finds no more than one of them.
  const short = paths.filter((path) => path.length === shortest);
  if (right.filter((path) => path.length === shortest).length > short.length * 2 * MOST_BLIND) return null;
  // Some wrong ways arrive too, and one of them ends with the same last digit: that digit alone does not decide.
  const wrong = paths.filter((path) => isClean(yard, path) && !isRight(path));
  if (wrong.length < 2 || !wrong.some((path) => drive(yard, path).charges.at(-1)! % 10 === yard.goal % 10)) return null;
  return yard;
}

/**
 * A yard around a problem. It can always be solved, and not by simply taking the
 * shortest way. The battery holds at least `least`, whatever the problem is.
 */
export function yardFor(problem: Problem, level: number, rng: Rng, least = 20): Yard | null {
  // Ten is never painted on the ground.
  if (problem.a < 1 || (problem.b === PLAIN && (problem.operation === 'plus' || problem.operation === 'minus'))) return null;
  for (let tries = 0; tries < 600; tries += 1) {
    const yard = tryYard(problem, level, rng, least);
    if (yard) return yard;
  }
  return null;
}

/** The yards of a level. `choose` gives problems that suit the player. */
export function yardsFor(choose: Choose, level: number, rng: Rng, count = YARDS_PER_LEVEL): Yard[] {
  const yards: Yard[] = [];
  // The yard is filled with both plus and minus, so larger numbers wait until both are open.
  const least = isOpen(choose, 'minus100') || isOpen(choose, 'minus1000') ? 100 : 20;
  for (let tries = 0; tries < 10 && yards.length < count; tries += 1) {
    for (const problem of choose(count)) {
      if (least === 20 && Math.max(problem.a, problem.c) > 20) continue;
      const yard = yards.length < count ? yardFor(problem, level, rng, least) : null;
      if (yard) yards.push(yard);
    }
  }
  for (let seed = 0; yards.length < count; seed += 1) {
    const yard = yardFor(problemOf('plus', 8, 5), level, createRng(seed));
    if (yard) yards.push(yard);
  }
  return yards;
}

/** Continues or shortens a plan when a tile is chosen. Tiles that are not next to it change nothing. */
export function extend(yard: Yard, path: readonly number[], tile: number): readonly number[] {
  const before = path.indexOf(tile);
  if (before >= 0) return path.slice(0, before + 1);
  const at = path.at(-1)!;
  return at !== yard.station && neighbours(yard, at).includes(tile) ? [...path, tile] : path;
}

/** What a miss shows. */
export const missOf = ({ arrived, off }: Drive): 'little' | 'much' => (arrived && off > 0 ? 'much' : 'little');

export const isRightWay = (yard: Yard, path: readonly number[]): boolean => {
  const { arrived, off } = drive(yard, path);
  return arrived && off === 0;
};

/** One tile on the way: what is painted on it, and what the battery holds after it. Null where that is not a true sum. */
export interface Link {
  effect: Effect;
  /** Null when the battery ran empty or was full there. */
  after: number | null;
}

/** The tiles of a way in order, without the start and the station. */
export function chainOf(yard: Yard, path: readonly number[]): Link[] {
  let charge: number | null = yard.charge;
  return path.slice(1).flatMap((tile): Link[] => {
    const effect = yard.tiles[tile];
    if (!effect || effect === 'wall') return [];
    const now: number | null = charge === null ? null : after(effect, charge);
    charge = now !== null && now >= 0 && now <= yard.full && Number.isInteger(now) ? now : null;
    return [{ effect, after: charge }];
  });
}

/** How many of the first links the help works out: about half, and never the last one. */
export function knownOf(chain: readonly Link[]): number {
  const empty = chain.findIndex((link) => link.after === null);
  return Math.max(0, Math.min(Math.ceil(chain.length / 2), chain.length - 1, empty < 0 ? chain.length : empty));
}
