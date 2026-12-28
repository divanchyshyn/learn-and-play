import { problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';

/** Bridges in each level. */
export const BRIDGES_PER_LEVEL = 4;

export const SKILLS_USED = [
  'bonds20', 'plus20', 'minus20', 'missing20',
  'bonds100', 'plus100', 'minus100', 'missing100',
  'table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
  'divide2', 'divide10', 'divide5', 'divide3', 'divide4', 'divide6', 'divide8', 'divide9', 'divide7',
] as const satisfies readonly SkillId[];

/** Different beams, each there once, that together fill the opening. */
export interface Mixed {
  kind: 'mixed';
  /** Metres from edge to edge, and metres that are bridged already. */
  gap: number;
  laid: number;
  stock: readonly number[];
  /** Problems in the way it was made. The pay never counts more than these. */
  most: number;
}

/** As many beams as wanted, but all of the same length. */
export interface Equal {
  kind: 'equal';
  gap: number;
  laid: 0;
  stock: readonly number[];
  /** Whether it is practised as multiplication or as division. */
  as: 'times' | 'divide';
}

/** Beams side by side, that together carry the lorry. */
export interface Carry {
  kind: 'carry';
  /** Tonnes: the lorry, and what one beam carries. */
  weight: number;
  each: number;
}

export type Bridge = Mixed | Equal | Carry;

/** What the player chose: places in the stock, or a length and how many. */
export type Choice = { beams: readonly number[] } | { length: number; count: number };

const STOCK = 6;
const SMALLEST_GAP = 6;
/** Not more equal beams than the tables go to. */
export const MOST_EQUAL = 10;

const sum = (numbers: readonly number[]): number => numbers.reduce((total, n) => total + n, 0);

/** Beams that nearly fit, so that the numbers decide and not the eye. */
function mixedStock(rng: Rng, parts: readonly number[], rest: number): number[] {
  const near = rng.shuffle(parts.flatMap((n) => [n - 1, n + 1, n - 2, n + 2, n - 10, n + 10]));
  const any = rng.shuffle(Array.from({ length: Math.min(rest - 1, 40) }, (_, i) => i + 1));
  const others = [...new Set([...near, ...any])].filter((n) => n >= 1 && n < rest && !parts.includes(n));
  return rng.shuffle([...parts, ...others.slice(0, STOCK - parts.length)]);
}

/** Turns a problem into a bridge, or null when the numbers are too small for one. */
export function toBridge(problem: Problem, level: number, rng: Rng): Bridge | null {
  const { operation, a, b, c } = problem;
  if (operation === 'times' || operation === 'divide') {
    const [count, length, gap] = operation === 'times' ? [a, b, c] : [c, b, a];
    if (count < 2 || length < 2) return null;
    if (operation === 'divide' && rng.chance(0.5)) return { kind: 'carry', weight: gap, each: length };
    const other = rng.pick([2, 5, 10, 3, 4].filter((n) => n !== length && n !== count));
    return { kind: 'equal', gap, laid: 0, stock: [...new Set([length, count, other])].sort((x, y) => x - y), as: operation };
  }
  const gap = Math.max(a, b, c);
  const parts = operation === 'plus' ? [a, b] : [b, c];
  if (gap < SMALLEST_GAP || parts.some((n) => n < 1)) return null;
  const [first, second] = rng.shuffle(parts) as [number, number];
  // Later some of it is bridged already, and the rest takes two beams.
  if (level >= 3 && second >= 4 && rng.chance(0.5)) {
    const piece = rng.int(1, second - 1);
    return { kind: 'mixed', gap, laid: first, stock: mixedStock(rng, [piece, second - piece], second), most: 2 };
  }
  // And later still, one of the beams is missing and has to be made of two.
  if (level >= 5 && second >= 4 && rng.chance(0.5)) {
    const piece = rng.int(1, second - 1);
    const parts3 = [first, piece, second - piece];
    return { kind: 'mixed', gap, laid: 0, stock: mixedStock(rng, parts3, gap).filter((n) => n !== second || parts3.includes(n)), most: 2 };
  }
  return { kind: 'mixed', gap, laid: 0, stock: mixedStock(rng, [first, second], gap), most: 1 };
}

/** The bridges of a level. `choose` gives problems that suit the player. */
export function bridgesFor(choose: (count: number) => readonly Problem[], level: number, rng: Rng, count = BRIDGES_PER_LEVEL): Bridge[] {
  const bridges: Bridge[] = [];
  for (let tries = 0; tries < 20 && bridges.length < count; tries += 1) {
    for (const problem of choose(count)) {
      const made = toBridge(problem, level, rng);
      if (made && bridges.length < count) bridges.push(made);
    }
  }
  while (bridges.length < count) bridges.push(toBridge(problemOf('plus', 8, 3 + bridges.length), 1, rng)!);
  return bridges;
}

export interface Outcome {
  /** Metres from the first edge to the end of the bridge, or tonnes it carries. */
  total: number;
  /** Below zero is too little, above is too much, 0 fits. */
  off: number;
}

export const chosenBeams = (bridge: Bridge, choice: Choice): number[] =>
  'beams' in choice
    ? choice.beams.map((place) => (bridge.kind === 'mixed' ? bridge.stock[place]! : 0))
    : Array.from({ length: choice.count }, () => choice.length);

export function build(bridge: Bridge, choice: Choice): Outcome {
  const chosen = sum(chosenBeams(bridge, choice));
  if (bridge.kind === 'carry') return { total: chosen, off: chosen - bridge.weight };
  const total = bridge.laid + chosen;
  return { total, off: total - bridge.gap };
}

/** The problems in a bridge that fits, as the player built it. */
export function problemsIn(bridge: Bridge, choice: Choice): Problem[] {
  if ('count' in choice) {
    const { count, length } = choice;
    return [bridge.kind === 'equal' && bridge.as === 'times' ? problemOf('times', count, length) : problemOf('divide', count * length, length)];
  }
  if (bridge.kind !== 'mixed') return [];
  const beams = chosenBeams(bridge, choice);
  let at = bridge.laid || beams.shift()!;
  const problems = beams.map((beam, i) => {
    const step = problemOf('plus', at, beam, i === beams.length - 1 ? 'b' : 'c');
    at += beam;
    return step;
  });
  return problems.slice(-bridge.most);
}
