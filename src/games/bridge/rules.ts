import { problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';
import { limit, nearestWay, offer, pieces, staysOf, sumOf, sumsAlong, TOO_EASY } from '../offer';

/** Bridges in each level. */
export const BRIDGES_PER_LEVEL = 4;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20', 'doubles',
  'bonds100', 'plus100', 'minus100', 'missing100',
  'table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
  'divide2', 'divide10', 'divide5', 'divide3', 'divide4', 'divide6', 'divide8', 'divide9', 'divide7',
] as const satisfies readonly SkillId[];

/** Different beams, each there once, that together fill the opening. */
export interface Mixed {
  kind: 'mixed';
  /** Metres from edge to edge, and the beam that lies there already and stays. 0 when there is none. */
  gap: number;
  laid: number;
  stock: readonly number[];
  /** The beams the bridge was made with, as places in the stock. */
  way: readonly number[];
  /** What it is practised as. Null when it is the sum the player makes. */
  problem: Problem | null;
  /** Sums the player makes that are told too. */
  most: number;
}

/** As many beams as wanted, but all of the same length. */
export interface Equal {
  kind: 'equal';
  gap: number;
  /** The lengths there are, and the one it was made with. */
  stock: readonly number[];
  length: number;
  problem: Problem;
}

/** Beams side by side, that together carry the lorry. */
export interface Carry {
  kind: 'carry';
  /** Tonnes: the lorry, and what one beam carries. */
  weight: number;
  each: number;
  problem: Problem;
}

/** One beam that is too long: say how much to cut off. */
export interface Cut {
  kind: 'cut';
  gap: number;
  beam: number;
  problem: Problem;
}

export type Bridge = Mixed | Equal | Carry | Cut;

/** What the player chose: places in the stock, a length and how many, or metres to cut off. */
export type Choice = { beams: readonly number[] } | { length: number; count: number } | { off: number };

/** `short` and `long` is the bridge, `few` and `many` are beams that carry. */
export type Outcome = 'right' | 'short' | 'long' | 'few' | 'many';

const SMALLEST_GAP = 6;
/** With a shorter beam a blind number would be right too often. */
const SHORTEST_TO_CUT = 9;
/** One that is alone in being right needs more around it. */
const FOR_ONE = 8;
/** Lengths to choose among when all are to be the same. */
const LENGTHS = 4;
/** More equal beams than the tables go to, so that the end of the counter is not an answer. */
export const MOST_EQUAL = 12;

const stockIn = (level: number): number => (level >= 6 ? 8 : level >= 3 ? 7 : 6);

function toMixed(rng: Rng, level: number, laid: number, needed: readonly number[], problem: Problem | null, most: number): Mixed | null {
  const rest = sumOf(needed);
  const gap = laid + rest;
  const made = offer(rng, {
    needed, size: needed.length === 1 ? FOR_ONE : stockIn(level), most: limit(gap), never: [rest, gap],
    // Adding what is laid once more, or taking it for what is missing.
    mistakes: laid > 0 ? [gap + laid, Math.abs(rest - laid), laid].filter((n) => n !== rest) : [],
  });
  return made && { kind: 'mixed', gap, laid, stock: made.offered, way: made.at, problem, most };
}

/** Lengths near the right one, and the number of beams, which is easily taken for the length. */
function toEqual(rng: Rng, count: number, length: number, problem: Problem): Equal | null {
  const gap = count * length;
  if (count < 2 || length < 2 || length === TOO_EASY || count > MOST_EQUAL || gap < SMALLEST_GAP) return null;
  // Of two equal beams no other length goes up, so that it is a doubling.
  const fits = (n: number): boolean => n > 1 && n !== TOO_EASY && n !== length && n !== gap && !(problem.operation === 'double' && gap % n === 0);
  const near = rng.shuffle([length - 1, length + 1, length - 2, length + 2]);
  const others = [...new Set([count, ...near, length + 3, length + 5, length + 7])].filter(fits);
  const stock = [length, ...others.slice(0, LENGTHS - 1)].sort((x, y) => x - y);
  return { kind: 'equal', gap, stock, length, problem };
}

/** Turns a problem into a bridge, or null when the numbers are too small for one. */
export function toBridge(problem: Problem, level: number, rng: Rng): Bridge | null {
  const { operation, a, b, c, missing } = problem;
  if (operation === 'double') return toEqual(rng, 2, a, problem);
  if (operation === 'times') return b === TOO_EASY ? toEqual(rng, b, a, problem) : toEqual(rng, a, b, problem);
  if (operation === 'divide') {
    if (c < 2 || b < 2) return null;
    return b === TOO_EASY || rng.chance(0.5) ? { kind: 'carry', weight: a, each: b, problem } : toEqual(rng, c, b, problem);
  }
  const gap = Math.max(a, b, c);
  const parts = operation === 'plus' ? [a, b] as const : [b, c] as const;
  if (gap < SMALLEST_GAP || parts[0] < 1 || parts[1] < 1) return null;
  const later = level >= 3 && rng.chance(0.5);
  if (operation === 'minus' && missing !== 'a') {
    const [left, off] = missing === 'c' ? parts : [parts[1], parts[0]];
    if (gap >= SHORTEST_TO_CUT && rng.chance(0.6)) {
      // So little would be left that the lorry is longer than the bridge: then that little is cut off instead.
      const other: Problem = { ...problem, missing: missing === 'c' ? 'b' : 'c', answer: left };
      return left * 4 < gap || left < 3 ? { kind: 'cut', gap: off, beam: gap, problem: other } : { kind: 'cut', gap: left, beam: gap, problem };
    }
    return toMixed(rng, level, left, pieces(rng, off, later), problem, 0);
  }
  if (operation === 'plus' && missing !== 'c') {
    const [laid, rest] = missing === 'a' ? [b, a] : [a, b];
    const needed = pieces(rng, rest, later);
    return toMixed(rng, level, laid, needed, problem, needed.length - 1);
  }
  // 10 is never among the beams, but it can lie there already.
  const [fixed, rest] = parts[0] === TOO_EASY ? parts : parts[1] === TOO_EASY ? [parts[1], parts[0]] : [0, 0];
  if (fixed > 0) return toMixed(rng, level, fixed, pieces(rng, rest, later), problem, 0);
  const told = operation === 'minus' ? problem : null;
  const [first, second] = rng.shuffle(parts) as [number, number];
  const needed = [first, ...pieces(rng, second, later)];
  return toMixed(rng, level, 0, needed, told, told ? 0 : needed.length - 1);
}

/** The bridges of a level. `choose` gives problems that suit the player. */
export function bridgesFor(choose: (count: number) => readonly Problem[], level: number, rng: Rng, count = BRIDGES_PER_LEVEL): Bridge[] {
  const bridges: Bridge[] = [];
  const same = (one: Bridge, other: Bridge): boolean => one.kind === other.kind && spanOf(one) === spanOf(other);
  for (let tries = 0; tries < 20 && bridges.length < count; tries += 1) {
    for (const problem of choose(count)) {
      const made = toBridge(problem, level, rng);
      // Nothing is asked twice in a row.
      if (made && bridges.length < count && !(bridges.length > 0 && same(made, bridges.at(-1)!))) bridges.push(made);
    }
  }
  for (let more = 1; bridges.length < count; more += 1) {
    const made = toBridge(problemOf('plus', 7, 2 + (more % 7)), 1, rng);
    if (made) bridges.push(made);
  }
  return bridges;
}

/** What has to be reached: metres, or tonnes. */
export const spanOf = (bridge: Bridge): number => (bridge.kind === 'carry' ? bridge.weight : bridge.gap);

/** The beams that are chosen, as lengths. Side by side they are tonnes. */
export function chosenBeams(bridge: Bridge, choice: Choice): number[] {
  if ('off' in choice) return bridge.kind === 'cut' ? [Math.max(0, bridge.beam - choice.off)] : [];
  if ('beams' in choice) return bridge.kind === 'mixed' ? choice.beams.map((place) => bridge.stock[place]!) : [];
  return Array.from({ length: choice.count }, () => choice.length);
}

export function build(bridge: Bridge, choice: Choice): Outcome {
  const off = (bridge.kind === 'mixed' ? bridge.laid : 0) + sumOf(chosenBeams(bridge, choice)) - spanOf(bridge);
  if (off === 0) return 'right';
  return bridge.kind === 'carry' ? (off < 0 ? 'few' : 'many') : off < 0 ? 'short' : 'long';
}

/** Whether this length goes up in the opening, within the tables. 12 × 2 is right too, but nobody practises it here. */
const inTables = (gap: number, length: number): boolean => length > 1 && length <= 10 && gap % length === 0 && gap / length <= 10;

/** A choice that is right, and as much as possible like the one that was given. */
export function rightChoice(bridge: Bridge, given: Choice): Choice {
  if (bridge.kind === 'mixed') return { beams: nearestWay(bridge.stock, bridge.gap - bridge.laid, 'beams' in given ? given.beams : [], bridge.way) };
  if (bridge.kind === 'cut') return { off: bridge.beam - bridge.gap };
  if (bridge.kind === 'carry') return { length: bridge.each, count: bridge.weight / bridge.each };
  const length = 'length' in given && inTables(bridge.gap, given.length) ? given.length : bridge.length;
  return { length, count: bridge.gap / length };
}

/** What is chosen before anything is pressed. */
export function nothing(bridge: Bridge): Choice {
  if (bridge.kind === 'mixed') return { beams: [] };
  return bridge.kind === 'cut' ? { off: 0 } : { length: bridge.kind === 'carry' ? bridge.each : 0, count: 0 };
}

/** What is chosen when the second try starts: the beams that were right, or a length that goes up. */
export function afterMiss(bridge: Bridge, given: Choice): Choice {
  const right = rightChoice(bridge, given);
  if ('beams' in right && bridge.kind === 'mixed') return { beams: staysOf(bridge.stock, right.beams, 'beams' in given ? given.beams : []) };
  // The number of beams stays when the length does, to be made more or fewer.
  return 'length' in right ? { length: right.length, count: 'length' in given && given.length === right.length ? given.count : 0 } : nothing(bridge);
}

/** What is told when a bridge is filled with this choice. */
export function practisedIn(bridge: Bridge, choice: Choice): Problem[] {
  if (bridge.kind === 'mixed') return [...(bridge.problem ? [bridge.problem] : []), ...(bridge.most > 0 ? sumsAlong(chosenBeams(bridge, choice)).slice(-bridge.most) : [])];
  if (bridge.kind === 'equal' && 'length' in choice && choice.length !== bridge.length && inTables(bridge.gap, choice.length)) {
    // Another length than it was made with, which goes up too.
    return [bridge.problem.operation === 'divide' ? problemOf('divide', bridge.gap, choice.length) : problemOf('times', choice.count, choice.length)];
  }
  return [bridge.problem];
}
