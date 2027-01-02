import { problemOf } from '../../maths';
import type { How, Problem, Rng, SkillId } from '../../maths';
import { isOpen } from '../open';
import type { Choose } from '../open';

// Not the ten times table: ten more is straight up, which is seen and not worked out.
const TABLES = ['table2', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7'] as const satisfies readonly SkillId[];
export const SKILLS_USED = ['plus20', 'minus20', 'plus100', 'minus100', ...TABLES] as const satisfies readonly SkillId[];

export const WIDE = 10;

/** A ladder goes up and a hose goes down, from one square to another. */
export interface Link {
  from: number;
  to: number;
}

/** Which squares have their number on them. The others have to be thought out. */
export type Shows = 'all' | 'fives' | 'tens';

export interface Board {
  /** The last square, which must be hit exactly. Every row has ten squares, and runs from left to right. */
  size: 20 | 100;
  links: readonly Link[];
  /** The tables that are open. A crate can then hold several equal ones. */
  tables: readonly number[];
  shows: Shows;
}

export type Sign = '+' | '−';

/** What the crate says: so many squares, or so many times as many. */
export interface Load {
  squares: number;
  times?: readonly [times: number, each: number];
}

/** The numbers fade away as the levels go up. */
export const showsAt = (level: number): Shows => (level <= 5 ? 'all' : level <= 10 ? 'fives' : 'tens');

export const hasNumber = ({ size, shows }: Pick<Board, 'size' | 'shows'>, square: number): boolean =>
  shows === 'all' || square === 1 || square === size || square % (shows === 'fives' ? 5 : 10) === 0;

/** The board for the numbers that are open. */
export function openNumbers(choose: Choose): Pick<Board, 'size' | 'tables'> {
  // Every move can go both ways.
  if (!isOpen(choose, 'minus100')) return { size: 20, tables: [] };
  return { size: 100, tables: TABLES.filter((id) => isOpen(choose, id)).map((id) => Number(id.slice('table'.length))) };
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
export function makeBoard(open: Pick<Board, 'size' | 'tables'>, shows: Shows, rng: Rng): Board {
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
  return { ...open, links, shows };
}

/** Where somebody ends who stops here. A ladder that is locked does not take anyone up. */
export function landsAt(board: Board, square: number, locked = false): number {
  const to = board.links.find(({ from }) => from === square)?.to ?? square;
  return locked && to > square ? square : to;
}

const inside = (board: Board, square: number): boolean => square >= 1 && square <= board.size;

/** So far a crate can reach. */
export const reachOf = ({ size }: Pick<Board, 'size'>): number => (size === 20 ? 12 : 39);

/** How often a crate has equal parts in it, when tables are open. */
const EQUAL = 0.35;
/** Turns before the crate that leads to the last square can come, and when the crates begin to hurry. */
const FEW = 4;
const LATE = 6;

interface Drawing {
  /** Which turn it is for this player, from 0. */
  turn: number;
  /** What the crate said the last time. It is never the same twice. */
  last?: number | undefined;
  /** How likely the crate to the last square is, when it can come. The computer changes its own. */
  luck?: number;
}

/**
 * The crate for a turn. It is drawn so that there is something to choose: mostly both ways are open, and something waits at the end
 * of one of them. The one that leads to the last square comes after some turns, and then more and more surely, so that a match is
 * neither over at once nor endless.
 */
export function drawLoad(board: Board, from: number, { turn, last, luck = 1 }: Drawing, rng: Rng): Load {
  const reach = reachOf(board);
  const gap = board.size - from;
  // Ten alone is too easy to see, so it is never on a crate.
  const fits = gap >= 2 && gap <= reach && gap !== 10 && gap !== last;
  const few = luck > 1.5 ? FEW - 1 : FEW;
  if (fits && rng.chance(turn < few ? 0 : luck * (0.35 + Math.max(0, turn - FEW) * 0.2))) return { squares: gap };
  const loads: Load[] = [];
  if (board.tables.length > 0 && rng.chance(EQUAL)) {
    for (const each of board.tables) for (let times = 2; times <= 6; times += 1) if (times * each <= reach) loads.push({ squares: times * each, times: [times, each] });
  } else for (let squares = 2; squares <= reach; squares += 1) loads.push({ squares });
  const weights = loads.map(({ squares }) => {
    if (squares === 10 || squares === gap || squares === last) return 0;
    const ends = [from + squares, from - squares].filter((end) => inside(board, end));
    if (ends.length === 0) return 0;
    const waits = ends.some((end) => landsAt(board, end) !== end);
    const hurries = turn >= LATE && squares < gap;
    return (ends.length === 2 ? 3 : 1) * (waits ? 4 : 1) * (hurries ? squares : 1);
  });
  let left = rng.next() * weights.reduce((sum, weight) => sum + weight, 0);
  return loads[weights.findIndex((weight) => (left -= weight) < 0)]!;
}

type Sum = readonly ['plus' | 'minus' | 'times', number, number];

/** The squares on the way, one jump at a time. */
export interface Way {
  from: number;
  end: number;
  sign: Sign;
  load: Load;
  /** From where the vehicle stands to the end: whole tens first and then one at a time, or one equal part at a time. */
  stops: readonly number[];
}

/** The way a crate leads, or null when it goes off the board. */
export function wayOf(board: Board, from: number, load: Load, sign: Sign): Way | null {
  const way = sign === '+' ? 1 : -1;
  const end = from + way * load.squares;
  if (!inside(board, end)) return null;
  const stops = [from];
  for (let gone = 0; gone < load.squares;) {
    gone += load.times ? load.times[1] : load.squares - gone >= 10 ? 10 : 1;
    stops.push(from + way * gone);
  }
  return { from, end, sign, load, stops };
}

export const signsFrom = (board: Board, from: number, load: Load): Sign[] => (['+', '−'] as const).filter((sign) => wayOf(board, from, load, sign));

/** The problems in a move, for the memory and the pay. */
export function problemsIn({ from, sign, load }: Way): Problem[] {
  const sums: Sum[] = load.times ? [['times', ...load.times]] : [];
  return [...sums, [sign === '+' ? 'plus' : 'minus', from, load.squares] as const].map(([operation, a, b]) => problemOf(operation, a, b));
}

/**
 * How many of the stops the help draws: the whole tens, or up to the next ten when the step is small, or all equal parts but
 * one. The rest is for the player, and is never nothing.
 */
export function helpOf({ from, sign, load, stops }: Way): number {
  const jumps = stops.length - 1;
  if (load.times) return jumps - 1;
  const ones = load.squares % 10;
  const tens = (load.squares - ones) / 10;
  if (tens > 0) return ones > 0 ? tens : tens - 1;
  const into = sign === '+' ? (10 - (from % 10)) % 10 : from % 10;
  return into > 0 && into < ones ? into : Math.floor(ones / 2);
}

/** One step of a way as an equation: `27 + 10 = 37`. */
export interface Leg {
  from: number;
  /** `10`, or `2 × 8`. */
  by: string;
  to: number;
  sign: Sign;
}

/** What the help does, and what is left after it. */
export function legsOf(way: Way): readonly [known: Leg, rest: Leg] {
  const { from, sign, load, stops, end } = way;
  const known = helpOf(way);
  const to = stops[known]!;
  const size = (a: number, b: number): string => String(Math.abs(a - b));
  const by = load.times && known > 1 ? `${known} × ${load.times[1]}` : size(from, to);
  return [{ from, by, to, sign }, { from: to, by: size(to, end), to: end, sign }];
}

/** The legs whose numbers do not happen to be the answer, for the words of the help. A number that is in the question is no secret. */
export function tellable(way: Way): { known: boolean; rest: boolean } {
  const [known, rest] = legsOf(way);
  const asked = [way.load.squares, ...(way.load.times ?? [])];
  const secret = ({ by }: Leg): boolean => !asked.includes(way.end) && by.split(' × ').map(Number).includes(way.end);
  return { known: !secret(known), rest: !secret(rest) };
}

/** The chance of one who presses anywhere within reach of a crate, and then on another square. Both ways are as likely, because the sign is free. */
export function blindOn(board: Pick<Board, 'size'>, from: number): readonly [number, number] {
  const reach = reachOf(board);
  const near = Math.min(reach, from - 1) + Math.min(reach, board.size - from);
  return [1 / near, 1 / (near - 1)];
}

/** What the computer does: it looks where it lands, and now and then it does not look at all. */
export function rivalSign(board: Board, from: number, load: Load, care: number, rng: Rng): Sign {
  const signs = signsFrom(board, from, load);
  if (!rng.chance(care)) return rng.pick(signs);
  const value = (sign: Sign): number => landsAt(board, wayOf(board, from, load, sign)!.end);
  return signs.reduce((best, sign) => (value(sign) > value(best) ? sign : best));
}

const LUCK = { 20: 0.8, 100: 0.95 } as const;

/** How lucky and how careful the computer is. */
export interface Rival {
  luck: number;
  care: number;
}

/**
 * The computer adjusts itself, never the player: ahead of somebody who works it out it gets careless, and its crate to the last
 * square is slow to come. `ended` is how the turns of the player have ended so far in this match.
 */
export function rivalNow(board: Board, [player, rival]: readonly [number, number], ended: readonly How[]): Rival {
  const thought = ended.filter((how) => how === 'alone' || how === 'helped').length;
  // As if two turns had gone well already, so that one miss at the start does not decide it.
  const share = (thought + 2) / (ended.length + 2);
  const lead = (rival - player) / board.size;
  const clamp = (n: number): number => Math.min(1, Math.max(0, n));
  return { luck: Math.max(0, LUCK[board.size] - lead * share + (1 - share) * 2), care: clamp(0.5 - lead * share + (1 - share)) };
}

/** Somebody to play against, for the tests: how often the sign is thought out, and how often the flag is right at the first and second try. */
export interface Habits {
  looks: number;
  alone: number;
  helped: number;
}

/** One match against the computer, played by the rules. */
export function playMatch(open: Pick<Board, 'size' | 'tables'>, habits: Habits | null, rng: Rng, most = 200): { won: boolean; turns: number; moves: readonly Way[] } {
  const board = makeBoard(open, 'all', rng);
  let [player, rival] = [1, 1];
  const ended: How[] = [];
  const moves: Way[] = [];
  let [last, lastOther] = [0, 0];
  for (let turn = 0; turn < most; turn += 1) {
    const load = drawLoad(board, player, { turn, last }, rng);
    const [first, second] = habits ? [habits.alone, habits.helped] : blindOn(board, player);
    const sign = habits && rng.chance(habits.looks) ? rivalSign(board, player, load, 1, rng) : rng.pick(signsFrom(board, player, load));
    const how: How = rng.chance(first) ? 'alone' : rng.chance(second) ? 'helped' : habits ? 'shown' : 'clicked';
    ended.push(how);
    const way = wayOf(board, player, load, sign)!;
    moves.push(way);
    last = load.squares;
    player = landsAt(board, way.end, how === 'shown' || how === 'clicked');
    if (player === board.size) return { won: true, turns: turn + 1, moves };
    const { luck, care } = rivalNow(board, [player, rival], ended);
    const other = drawLoad(board, rival, { turn, last: lastOther, luck }, rng);
    rival = landsAt(board, wayOf(board, rival, other, rivalSign(board, rival, other, care, rng))!.end);
    lastOther = other.squares;
    if (rival === board.size) return { won: false, turns: turn + 1, moves };
  }
  return { won: false, turns: most, moves };
}
