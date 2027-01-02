import { hasEquations, isRight, makeProblem, problemOf } from '../../maths';
import type { Practice, Problem, Rng, SkillId } from '../../maths';

/** Hits in each level. */
export const SHOTS_PER_LEVEL = 4;

/** The catapult reaches this far. Nothing asked for is further away. */
export const FURTHEST = 100;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20', 'doubles', 'halves', 'line20', 'line100',
  'bonds100', 'plus100', 'minus100', 'missing100',
  'table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
  'divide2', 'divide10', 'divide5', 'divide3', 'divide4', 'divide6', 'divide8', 'divide9', 'divide7',
  'round100', 'estimate100',
] as const satisfies readonly SkillId[];

/**
 * - `more`, `less`: the winch holds some metres already. Wind in more, or let some out.
 * - `out`, `in`: the target has drifted from a known place.
 * - `turns`: every turn of the crank gives so many metres.
 * - `buoys`: the target is by a buoy, and the buoys are equally far apart.
 * - `twice`, `half`: compared with the last shot.
 * - `round`: the winch stops at whole tens only, and the target is long.
 * - `estimate`: drifted, and the target is so long that close is enough.
 */
export type Kind = 'more' | 'less' | 'out' | 'in' | 'turns' | 'buoys' | 'twice' | 'half' | 'round' | 'estimate';

/** A shot that is worked out. */
export interface SumShot {
  kind: Kind;
  problem: Problem;
  /** Metres to the middle of the target, and to its two ends. */
  target: number;
  from: number;
  to: number;
  /** What the winch holds before the player touches it, and what 1 more in the answer adds. */
  start: number;
  step: number;
  /** A distance that is known and marked on the water: the old place, or the last shot. */
  known: number | null;
  /** How long the range is drawn, how far apart its numbers are, and whether every metre is marked. */
  range: number;
  labels: number;
  metres: boolean;
}

/** A number to find on a line that shows only its two ends, 0 and `max`. */
export interface LineShot {
  kind: 'line';
  practice: Practice;
  target: number;
  max: 20 | 100;
  /** So far from it still hits. */
  near: number;
}

export type Shot = SumShot | LineShot;

/** Half of the raft that has to be hit exactly. A shot that is 1 m off lands beside it. */
const HALF = 0.6;

/** Close enough when a sum is estimated. */
const CLOSE = 5;
const toTen = (n: number): number => Math.round(n / 10) * 10;

const upTo = (n: number, step: number): number => Math.ceil(n / step) * step;

function shot(kind: Kind, problem: Problem, target: number, more: Partial<SumShot> = {}): SumShot {
  const known = more.known ?? null;
  const range = Math.max(20, upTo(Math.max(target, known ?? 0, more.start ?? 0), 10));
  return {
    kind, problem, target, from: target - HALF, to: target + HALF, start: 0, step: 1, known, range,
    labels: range <= 20 ? 5 : 10,
    metres: range <= 20,
    ...more,
  };
}

/** Turns a problem into a target on the water, or null when it would be too close to shoot at. */
export function toShot(problem: Problem): SumShot | null {
  const made = shotOf(problem);
  return made && made.target >= 1 && made.target <= FURTHEST && problem.answer >= 1 ? made : null;
}

function shotOf(problem: Problem): SumShot | null {
  const { operation, a, b, c, missing } = problem;
  switch (operation) {
    case 'plus': {
      // Fewer numbers on the range when the place has to be worked out, or it could be read off.
      if (missing === 'c') return shot('out', problem, c, { known: a, metres: false, labels: 10 });
      const held = missing === 'a' ? b : a;
      return shot('more', problem, c, { start: held });
    }
    case 'minus': {
      if (missing === 'c') return shot('in', problem, c, { known: a, metres: false, labels: 10 });
      // "? − 4 = 9" asks for the whole. The winch shows the whole, so ask for the part instead.
      const less = missing === 'a' ? problemOf('minus', a, c, 'b') : problem;
      return shot('less', less, less.c, { start: a, step: -1 });
    }
    case 'times': return shot('buoys', problem, c, { labels: b, metres: false });
    case 'divide': return shot('turns', problem, a, { step: b });
    case 'double': return shot('twice', problem, c, { known: a, metres: false, labels: 10 });
    case 'halve': return shot('half', problem, c, { known: a, metres: false, labels: 10 });
    case 'round':
      // 45 is as far from 40 as from 50, and is rounded up: that raft begins at 45.
      return shot('round', problem, a, a % 10 === 5 ? { from: a - 0.5, to: c + 0.5, metres: false, range: FURTHEST, labels: 10 } : { from: a - 4.5, to: a + 4.5, metres: false, range: FURTHEST, labels: 10 });
    case 'estimate-plus':
    case 'estimate-minus': {
      // Whoever rounds both numbers must hit, and the raft is no longer than that.
      const rounded = toTen(a) + (operation === 'estimate-plus' ? 1 : -1) * toTen(b);
      if (Math.abs(rounded - c) > CLOSE || rounded < 0) return null;
      return shot('estimate', { ...problem, tolerance: CLOSE }, c, { known: a, from: c - CLOSE - 0.5, to: c + CLOSE + 0.5, metres: false, range: FURTHEST, labels: 50 });
    }
  }
}

const between = (from: number, to: number): number[] => Array.from({ length: to - from + 1 }, (_, i) => from + i);

/** Where the target can be, for each fact of `line20` and `line100`. Never at an end: those are written. */
const PLACES: Record<string, readonly number[]> = {
  'line20/near-0': [1, 2],
  'line20/near-20': [18, 19],
  'line20/middle': [9, 10, 11],
  'line20/below-middle': [7, 8],
  'line20/above-middle': [12, 13],
  'line20/by-5': [4, 5, 6],
  'line20/by-15': [14, 15, 16],
  'line20/low': between(2, 7),
  'line20/high': between(13, 18),
  'line20/below-10': between(3, 9),
  'line20/above-10': between(11, 17),
  'line20/any': between(1, 19),
  'line100/ends': [...between(3, 8), ...between(92, 97)],
  'line100/middle': between(48, 52),
  'line100/tens': [20, 30, 40, 60, 70, 80],
  'line100/quarters': [24, 25, 26, 74, 75, 76],
  'line100/by-ten': [19, 21, 29, 31, 39, 41, 59, 61, 69, 71, 79, 81],
  'line100/fives': [15, 35, 45, 55, 65, 85],
  'line100/low': between(11, 39),
  'line100/high': between(61, 89),
  'line100/any': between(8, 92),
};

const toLine = (practice: Practice, level: number, rng: Rng): LineShot => {
  const max = practice.skill === 'line20' ? 20 : 100;
  return { kind: 'line', practice, target: rng.pick(PLACES[practice.fact]!), max, near: max === 20 ? 1 : level >= 6 ? 4 : CLOSE };
};

/** The shots of a level. `choose` gives what suits the player. */
export function shotsFor(choose: (count: number) => readonly Practice[], level: number, rng: Rng, count = SHOTS_PER_LEVEL): Shot[] {
  const shots: Shot[] = [];
  for (let tries = 0; tries < 20 && shots.length < count; tries += 1) {
    for (const practice of choose(count)) {
      const made = hasEquations(practice.skill) ? toShot(makeProblem(practice.skill, rng, practice.fact)) : toLine(practice, level, rng);
      // Nothing is asked twice in a row.
      const before = shots.at(-1);
      if (made && shots.length < count && !(before && made.kind === before.kind && made.target === before.target)) shots.push(made);
    }
  }
  while (shots.length < count) shots.push(toShot(problemOf('plus', 8, 3 + shots.length, 'b'))!);
  return shots;
}

export interface Landing {
  /** Metres from the edge of the quay, or the place on the line. */
  at: number;
  found: 'hit' | 'short' | 'long';
}

/** Where the shot lands for an answer. An empty winch drops it by the quay. */
export function land(shot: Shot, given: number): Landing {
  const { target } = shot;
  const at = shot.kind === 'line' ? given : Math.max(0, shot.start + given * shot.step);
  const hit = shot.kind === 'line' ? Math.abs(at - target) <= shot.near : isRight(shot.problem, given);
  return { at, found: hit ? 'hit' : at < target ? 'short' : 'long' };
}

/** What has to be given to hit the middle of the target. */
export const rightAnswer = (shot: Shot): number => (shot.kind === 'line' ? shot.target : shot.problem.answer);

/** What is told when it is hit. */
export const practisedIn = (shot: Shot): Practice => (shot.kind === 'line' ? shot.practice : shot.problem);

/** How close the aim can be set on the line. */
export const snapOf = ({ max }: LineShot): number => (max === 20 ? 0.5 : 1);

/** What helps on the line: the middle and the quarters, but none that is a hit itself. */
export function helpOn({ target, max, near }: LineShot): number[] {
  const middle = max / 2;
  const quarters = [middle / 2, middle + middle / 2];
  const free = [middle, ...quarters].filter((n) => Math.abs(n - target) > near);
  return free.sort((a, b) => a - b);
}

/** What comes up one by one when the game shows it: every ten, or every five on the short line. */
export const stepsOn = ({ max }: LineShot): number[] => (max === 20 ? [5, 10, 15] : between(1, 9).map((n) => n * 10));

/** The two or one levers of the winch: null means that the number is typed. */
export function levers({ kind, range }: SumShot): readonly number[] | null {
  if (kind === 'round') return [10];
  if (kind === 'turns' || range <= 20) return null;
  return [10, 1];
}
