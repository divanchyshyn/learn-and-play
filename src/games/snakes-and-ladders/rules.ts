import { problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';

const TABLES = ['table2', 'table10', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7'] as const satisfies readonly SkillId[];
export const SKILLS_USED = ['plus20', 'minus20', 'plus100', 'minus100', ...TABLES] as const satisfies readonly SkillId[];

export const WIDE = 10;

/** A ladder goes up and a hose goes down, from one square to another. */
export interface Link {
  from: number;
  to: number;
}

export interface Board {
  /** The last square, which must be hit exactly. Every row has ten squares, and runs from left to right. */
  size: 20 | 100;
  links: readonly Link[];
  /** What the second die can show when the numbers may be multiplied. None: they may not. */
  tables: readonly number[];
}

export type Dice = readonly [number, number];
/** How each die is used: added, taken away or left out. The second can also be multiplied with the first. */
export interface Use {
  first: '+' | '−' | '';
  second: '+' | '−' | '×' | '';
}

/**
 * Finds out what is open. `choose` never gives a problem from a skill that is
 * closed while another one in the list is open, so an easy one is always asked for too.
 */
export function openNumbers(choose: (count: number, skills: readonly SkillId[]) => readonly Problem[]): Pick<Board, 'size' | 'tables'> {
  // More than all the facts of the easy one, so that others must come.
  const big = choose(45, ['bonds20', 'plus100']).some(({ skill }) => skill === 'plus100');
  if (!big) return { size: 20, tables: [] };
  const seen = new Set(choose(40, ['plus100', ...TABLES]).map(({ skill }) => skill));
  return { size: 100, tables: TABLES.filter((id) => seen.has(id)).map((id) => Number(id.slice('table'.length))) };
}

/** Column and row from the bottom left, from 0. */
export const placeOf = (square: number): [column: number, row: number] => [(square - 1) % WIDE, Math.floor((square - 1) / WIDE)];

const NEAR = 0.95;

/** Whether two links come so near each other that they are hard to tell apart. */
function crowded(a: Link, b: Link): boolean {
  const [[ax, ay], [bx, by], [cx, cy], [dx, dy]] = [placeOf(a.from), placeOf(a.to), placeOf(b.from), placeOf(b.to)];
  // Most are far apart, which is quick to see.
  if (Math.min(ax, bx) - Math.max(cx, dx) >= NEAR || Math.min(cx, dx) - Math.max(ax, bx) >= NEAR) return false;
  if (Math.min(ay, by) - Math.max(cy, dy) >= NEAR || Math.min(cy, dy) - Math.max(ay, by) >= NEAR) return false;
  for (let i = 0; i <= 12; i += 1) for (let j = 0; j <= 12; j += 1) {
    const [s, t] = [i / 12, j / 12];
    if (Math.hypot(ax + (bx - ax) * s - cx - (dx - cx) * t, ay + (by - ay) * s - cy - (dy - cy) * t) < NEAR) return true;
  }
  return false;
}

/** Ladders and hoses that never touch, so that each is easy to follow. */
export function makeBoard(open: Pick<Board, 'size' | 'tables'>, rng: Rng): Board {
  const rows = open.size / WIDE;
  const each = open.size === 20 ? 2 : 5;
  const links: Link[] = [];
  for (const up of [true, false]) {
    const wanted = links.length + each;
    for (let tries = 0; tries < 400 && links.length < wanted; tries += 1) {
      const rise = open.size === 20 ? 1 : rng.int(1, up ? 4 : 3);
      const low = rng.int(0, rows - 1 - rise);
      const column = rng.int(0, WIDE - 1);
      const other = open.size === 20 ? column : column + rng.int(-1, 1);
      if (other < 0 || other >= WIDE) continue;
      const [bottom, top] = [low * WIDE + column + 1, (low + rise) * WIDE + other + 1];
      if (bottom === 1 || top === open.size) continue;
      const link = up ? { from: bottom, to: top } : { from: top, to: bottom };
      if (!links.some((placed) => crowded(placed, link))) links.push(link);
    }
  }
  return { ...open, links };
}

export function roll(board: Board, rng: Rng): Dice {
  if (board.size === 20) return [rng.int(1, 6), rng.int(1, 6)];
  if (board.tables.length > 0 && rng.chance(0.5)) return [rng.int(2, 6), rng.pick(board.tables)];
  return [rng.int(1, 3) * 10, rng.int(1, 6)];
}

type Sum = readonly ['plus' | 'minus' | 'times', number, number];

/** The squares on the way, one jump at a time, and what is worked out. */
export interface Way {
  /** From where the player stands to where the dice lead. */
  stops: readonly number[];
  sums: readonly Sum[];
  /** As it is written, without the answer: `27 + 20 − 3`. */
  text: string;
}

/** Only a die with ones counts jumps. One with tens is added. */
export const canMultiply = (board: Board, [a, b]: Dice): boolean => a < 10 && board.tables.includes(b);

const inside = (board: Board, square: number): boolean => square >= 1 && square <= board.size;

/** The way the dice lead, or null when it goes off the board. */
export function wayOf(board: Board, from: number, [a, b]: Dice, { first, second }: Use): Way | null {
  if (second === '×') {
    if (first === '' || !canMultiply(board, [a, b])) return null;
    const end = first === '+' ? from + a * b : from - a * b;
    if (!inside(board, end)) return null;
    const stops = Array.from({ length: a + 1 }, (_, i) => from + (first === '+' ? i * b : -i * b));
    return { stops, sums: [['times', a, b], [first === '+' ? 'plus' : 'minus', from, a * b]], text: `${from} ${first} ${a} × ${b}` };
  }
  const steps: [sign: '+' | '−', n: number][] = [];
  if (first !== '') steps.push([first, a]);
  if (second !== '') steps.push([second, b]);
  if (steps.length === 0) return null;
  // The way is taken in the order that stays on the board.
  for (const order of [steps, [...steps].reverse()]) {
    let at = from;
    const stops = [from];
    const sums: Sum[] = [];
    for (const [sign, n] of order) {
      const next = sign === '+' ? at + n : at - n;
      sums.push([sign === '+' ? 'plus' : 'minus', at, n]);
      // Whole tens go straight up or down, and the rest one square at a time.
      const jump = n % 10 === 0 ? 10 : 1;
      for (let i = jump; i <= n; i += jump) stops.push(sign === '+' ? at + i : at - i);
      at = next;
    }
    if (stops.every((square) => inside(board, square))) {
      return { stops, sums, text: `${from}${order.map(([sign, n]) => ` ${sign} ${n}`).join('')}` };
    }
  }
  return null;
}

/** The problems in a move, for the memory and the pay. */
export const problemsIn = (way: Way): Problem[] => way.sums.map(([operation, a, b]) => problemOf(operation, a, b));

const FIRST: readonly Use['first'][] = ['+', '−', ''];
const SECOND: readonly Use['second'][] = ['+', '−', '×', ''];
/** Every way the dice can be used from here. */
export const usesFrom = (board: Board, from: number, dice: Dice): Use[] =>
  FIRST.flatMap((first) => SECOND.map((second): Use => ({ first, second }))).filter((use) => wayOf(board, from, dice, use) !== null);

/** Where a player ends who lands here. */
export const landsAt = (board: Board, square: number): number => board.links.find(({ from }) => from === square)?.to ?? square;

/** What a sensible opponent does: it looks one move ahead, and now and then it does not look at all. */
export function opponentUse(board: Board, from: number, dice: Dice, skill: number, rng: Rng): Use {
  const uses = usesFrom(board, from, dice);
  if (!rng.chance(skill)) return rng.pick(uses);
  const value = (use: Use): number => landsAt(board, wayOf(board, from, dice, use)!.stops.at(-1)!);
  return uses.reduce((best, use) => (value(use) > value(best) ? use : best));
}
