import { isRight, problemOf } from '../../maths';
import type { Problem, SkillId } from '../../maths';

/** Hits in each level. */
export const SHOTS_PER_LEVEL = 5;

/** The catapult reaches this far. Nothing asked for is further away. */
export const FURTHEST = 100;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20', 'doubles', 'halves',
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

export interface Shot {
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

/** Half of the raft that has to be hit exactly. A shot that is 1 m off lands beside it. */
const HALF = 0.6;

const upTo = (n: number, step: number): number => Math.ceil(n / step) * step;

function shot(kind: Kind, problem: Problem, target: number, more: Partial<Shot> = {}): Shot {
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
export function toShot(problem: Problem): Shot | null {
  const made = shotOf(problem);
  return made && made.target >= 1 && made.target <= FURTHEST && problem.answer >= 1 ? made : null;
}

function shotOf(problem: Problem): Shot | null {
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
      return shot('round', problem, a, a % 10 === 5 ? { from: a - 0.5, to: c + 0.5, metres: false } : { from: a - 4.5, to: a + 4.5, metres: false });
    case 'estimate-plus':
    case 'estimate-minus':
      return shot('estimate', problem, c, { known: a, from: c - problem.tolerance - 0.5, to: c + problem.tolerance + 0.5, metres: false, labels: 50 });
  }
}

/** The shots of a level. `choose` gives problems that suit the player. */
export function shotsFor(choose: (count: number) => readonly Problem[], count = SHOTS_PER_LEVEL): Shot[] {
  const shots: Shot[] = [];
  for (let tries = 0; tries < 20 && shots.length < count; tries += 1) {
    for (const problem of choose(count)) {
      const made = toShot(problem);
      if (made && shots.length < count) shots.push(made);
    }
  }
  while (shots.length < count) shots.push(toShot(problemOf('plus', 8, 3 + shots.length, 'b'))!);
  return shots;
}

export interface Landing {
  /** Metres from the edge of the quay. */
  at: number;
  /** Below zero is too short, above is too long, 0 is a hit. */
  off: number;
  hit: boolean;
}

/** Where the shot lands for an answer. An empty winch drops it by the quay. */
export function land({ problem, start, step, target }: Shot, given: number): Landing {
  const at = Math.max(0, start + given * step);
  const hit = isRight(problem, given);
  return { at, off: hit ? 0 : at - target, hit };
}

/** The two or one levers of the winch: null means that the number is typed. */
export function levers({ kind, range }: Shot): readonly number[] | null {
  if (kind === 'round') return [10];
  if (kind === 'turns' || range <= 20) return null;
  return [10, 1];
}
