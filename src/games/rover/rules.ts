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

/** Moves from a tile to the station, as the rover drives: never on a slant. */
const toStation = ({ wide, station }: Pick<Yard, 'wide' | 'station'>, tile: number): number =>
  Math.abs((tile % wide) - (station % wide)) + Math.abs(Math.floor(tile / wide) - Math.floor(station / wide));

/** Where the rover can go on to from a tile: only nearer the station. */
const onward = (yard: Pick<Yard, 'wide' | 'high' | 'tiles' | 'station'>, at: number): number[] =>
  neighbours(yard, at).filter((next) => toStation(yard, next) < toStation(yard, at));

/**
 * Every way that can be driven: from the start to the station, always nearer. So no way changes the battery more than four or
 * five times, which can be worked out in the head.
 */
export function allPaths(yard: Pick<Yard, 'wide' | 'high' | 'tiles' | 'start' | 'station'>): number[][] {
  const found: number[][] = [];
  const walk = (path: number[]) => {
    const at = path.at(-1)!;
    if (at === yard.station) {
      found.push([...path]);
      return;
    }
    for (const next of onward(yard, at)) walk([...path, next]);
  };
  walk([yard.start]);
  return found;
}

/** The ways of a size of yard are the same whatever is painted there, so they are found once. */
const WAYS = new Map<number, readonly (readonly number[])[]>();
function waysOf(yard: Parameters<typeof allPaths>[0], level: number): readonly (readonly number[])[] {
  const [wide, high, walls] = sizeFor(level);
  const key = wide * 100 + high * 10 + walls;
  let ways = WAYS.get(key);
  if (!ways) WAYS.set(key, (ways = allPaths(yard)));
  return ways;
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

/**
 * The battery at the end of a way where every step is a true sum, and -1 where one is not: a fraction, below nought, more than
 * the battery holds, or a step from an empty battery. A plain loop, because every way is tried for every yard that is drawn.
 */
function endOf({ tiles, charge, full }: Yard, path: readonly number[]): number {
  let now = charge;
  for (let i = 1; i < path.length - 1; i += 1) {
    if (now <= 0) return -1;
    now = after(tiles[path[i]!] as Effect, now);
    if (now < 0 || now > full || !Number.isInteger(now)) return -1;
  }
  return now;
}

/**
 * The first yards have ten ways, and each changes the battery four times. Fewer would let a way picked at random be right more
 * than one time in ten. Later ones have twenty or eighteen ways of five steps, and then containers stand in two corners.
 */
export const sizeFor = (level: number): [wide: number, high: number, walls: number] =>
  level <= 4 ? [4, 3, 0] : level <= 9 ? [4, 4, 0] : [4, 4, 2];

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
  // The two corners that are left over: the far left and the near right.
  const walled = new Set(walls > 0 ? [0, wide * high - 1] : []);
  const tiles: (Effect | 'wall' | null)[] = Array.from({ length: wide * high }, (_, i) =>
    i === start || i === station ? null : walled.has(i) ? 'wall' : otherEffect(rng, full, problem));
  const plan = { wide, high, tiles, start, station };

  const paths = waysOf(plan, level);
  // The chosen problem is the first thing on one way that works.
  const way = rng.pick(paths);
  tiles[way[1]!] = effectOf(problem);
  const yard: Yard = { ...plan, charge: problem.a, goal: 0, full, way };
  yard.goal = endOf(yard, way);
  if (yard.goal < 1 || yard.goal === yard.charge || yard.goal === PLAIN) return null;

  // Every way that can be driven can also be worked out.
  let right = 0;
  let alike = false;
  for (const path of paths) {
    const end = endOf(yard, path);
    if (end < 0) return null;
    if (end === yard.goal) right += 1;
    else if (end % 10 === yard.goal % 10) alike = true;
  }
  if (right > paths.length * MOST_BLIND) return null;
  // One of the wrong ways ends with the same last digit: that digit alone does not decide.
  if (!alike) return null;
  return yard;
}

/**
 * A yard around a problem. It can always be solved, and not by simply taking the
 * shortest way. The battery holds at least `least`, whatever the problem is.
 */
export function yardFor(problem: Problem, level: number, rng: Rng, least = 20): Yard | null {
  // Ten is never painted on the ground.
  if (problem.a < 1 || (problem.b === PLAIN && (problem.operation === 'plus' || problem.operation === 'minus'))) return null;
  for (let tries = 0; tries < 2000; tries += 1) {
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
  return onward(yard, at).includes(tile) ? [...path, tile] : path;
}

/** What a miss shows. Every way that can be driven arrives, with too little or too much. */
export const missOf = ({ off }: Drive): 'little' | 'much' => (off > 0 ? 'much' : 'little');

export const isRightWay = (yard: Yard, path: readonly number[]): boolean => {
  const { arrived, off } = drive(yard, path);
  return arrived && off === 0;
};

/** One tile on the way: the battery before it, what is painted on it, and the battery after it. */
export interface Link {
  before: number;
  effect: Effect;
  after: number;
}

/** The tiles of a way in order, without the start and the station. */
export function chainOf(yard: Yard, path: readonly number[]): Link[] {
  let charge = yard.charge;
  return path.slice(1).flatMap((tile): Link[] => {
    const effect = yard.tiles[tile];
    if (!effect || effect === 'wall') return [];
    const before = charge;
    charge = after(effect, before);
    return [{ before, effect, after: charge }];
  });
}

/** How many of the first links the help works out: about half, and never the last one. */
export const knownOf = (chain: readonly Link[]): number => Math.max(0, Math.min(Math.ceil(chain.length / 2), chain.length - 1));
