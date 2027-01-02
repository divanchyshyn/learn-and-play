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
  /** The tables that are open. With such a number on the second crate, the first can be multiplied by it. */
  tables: readonly number[];
  shows: Shows;
}

export type Sign = '+' | '−';

/** What the two crates of a turn say. Both are used. */
export type Load = readonly [number, number];

/** How each crate is used. The first can also be multiplied by the second, and its sign says which way the jumps go. */
export interface Use {
  first: Sign;
  second: Sign | '×';
}

/** The numbers fade away as the levels go up. On the same levels the crates get numbers that are not whole tens. */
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

/** So far the two crates can reach together. */
export const reachOf = ({ size }: Pick<Board, 'size'>): number => (size === 20 ? 11 : 39);

const upTo = (least: number, most: number): number[] => Array.from({ length: most - least + 1 }, (_, i) => least + i);
const pairs = (first: readonly number[], second: readonly number[]): Load[] => first.flatMap((a) => second.flatMap((b): Load[] => (a === b ? [] : [[a, b]])));

// Ten alone is too easy to see, so it is never on a crate.
const SMALL = pairs(upTo(2, 6), upTo(2, 6));
const ONES = pairs(upTo(2, 9), upTo(2, 9));
const TENS = pairs([20, 30], upTo(2, 9));
const WIDER = pairs(upTo(11, 29).filter((n) => n % 10 > 0), upTo(2, 9));

/** How often the first crate can be multiplied, when tables are open, and how often it has both tens and ones, when the numbers fade. */
const EQUAL = 0.35;
const WIDE_ONES = 0.5;
/** So near the last square the crates have ones only, because tens would lead nowhere but back. */
const CLOSE = 20;
/** Turns before the crates that lead to the last square can come, and when they begin to hurry. */
const FEW = 4;
const LATE = 6;

/** Whether the first crate can be multiplied by the second. Tens cannot. */
export const canMultiply = ({ tables }: Pick<Board, 'tables'>, [a, b]: Load): boolean => a <= 6 && tables.includes(b) && a * b <= 39;

/** A number for each pair, to tell whether the same one comes again. */
export const keyOf = ([a, b]: Load): number => a * 100 + b;

const USES: readonly Use[] = (['+', '−'] as const).flatMap((first) => (['+', '−', '×'] as const).map((second) => ({ first, second })));

/** In which order the crates are used: 1 as they stand, 2 the other way round, 0 when neither is possible. */
function orderOf({ size }: Board, from: number, [a, b]: Load, { first, second }: Use): 0 | 1 | 2 {
  const [x, y] = [first === '+' ? a : -a, second === '+' ? b : -b];
  const end = from + x + y;
  if (end < 1 || end > size || end === from) return 0;
  // It stays on the board all the way, and does not come to the last square only to leave it again.
  if (from + x >= 1 && from + x < size) return 1;
  return from + y >= 1 && from + y < size ? 2 : 0;
}

/** The square the crates lead to, or 0 when they lead off the board or nowhere. */
export function endOf(board: Board, from: number, load: Load, use: Use): number {
  const [a, b] = load;
  const way = use.first === '+' ? 1 : -1;
  if (use.second === '×') {
    const end = from + way * a * b;
    return canMultiply(board, load) && end >= 1 && end <= board.size ? end : 0;
  }
  return orderOf(board, from, load, use) === 0 ? 0 : from + way * a + (use.second === '+' ? b : -b);
}

/** Every way the crates can be used from here. */
export const usesFrom = (board: Board, from: number, load: Load): Use[] => USES.filter((use) => endOf(board, from, load, use) > 0);

interface Drawing {
  /** Which turn it is for this player, from 0. */
  turn: number;
  /** The key of the crates the last time. They are never the same twice. */
  last?: number | undefined;
  /** How likely the crates to the last square are, when they can come. The computer changes its own. */
  luck?: number;
}

/**
 * The crates for a turn. They are drawn so that there is something to choose: mostly it is possible to get on, and something waits
 * at the end of one of the ways. Those that lead to the last square come after some turns, and then more and more surely, so that a
 * match is neither over at once nor endless.
 */
export function drawLoad(board: Board, from: number, { turn, last, luck = 1 }: Drawing, rng: Rng): Load {
  const gap = board.size - from;
  const plain = board.size === 20 ? SMALL : gap <= CLOSE ? ONES : board.shows !== 'all' && rng.chance(WIDE_ONES) ? WIDER : TENS;
  const few = luck > 1.5 ? FEW - 1 : FEW;
  if (gap <= reachOf(board) && rng.chance(turn < few ? 0 : luck * (0.35 + Math.max(0, turn - FEW) * 0.2))) {
    const all = board.size === 20 ? SMALL : board.shows === 'all' ? [...ONES, ...TENS] : [...ONES, ...TENS, ...WIDER];
    const finishing = all.filter((load) => keyOf(load) !== last && USES.some((use) => endOf(board, from, load, use) === board.size));
    if (finishing.length > 0) return rng.pick(finishing);
  }
  const equal = board.tables.length > 0 && rng.chance(EQUAL)
    ? board.tables.flatMap((each) => upTo(2, 6).map((times): Load => [times, each])).filter((load) => canMultiply(board, load)) : [];
  for (const loads of [equal, plain]) {
    const weights = loads.map((load) => {
      if (keyOf(load) === last) return 0;
      let [uses, most, waits] = [0, 0, false];
      for (const use of USES) {
        const end = endOf(board, from, load, use);
        if (end === board.size) return 0;
        if (end === 0) continue;
        uses += 1;
        most = Math.max(most, end - from);
        // Where multiplying is possible, it is what should be worth while.
        if ((loads === plain || use.second === '×') && landsAt(board, end) !== end) waits = true;
      }
      return uses === 0 ? 0 : (most > 0 ? 3 : 1) * (waits ? 4 : 1) * (turn >= LATE && most > 0 ? most : 1);
    });
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (total === 0) continue;
    let left = rng.next() * total;
    return loads[weights.findIndex((weight) => (left -= weight) < 0)]!;
  }
  return plain[0]!;
}

/** One step of a way as an equation: `27 + 20 = 47`. */
export interface Leg {
  from: number;
  /** `20`, or `2 × 8`. */
  by: string;
  to: number;
  sign: Sign;
}

/** The squares on the way, one jump at a time. */
export interface Way {
  from: number;
  end: number;
  load: Load;
  use: Use;
  /** From where the vehicle stands to the end: for each crate whole tens first and then one at a time, or one equal part at a time. */
  stops: readonly number[];
  /** How many jumps the first leg has. */
  known: number;
  /** What the help does, and what is left after it: one crate each, or all equal parts but one and the last. */
  legs: readonly [known: Leg, rest: Leg];
  /** As it is written, without the answer: `27 + 20 − 3`. */
  text: string;
}

/** The way the crates lead, or null when it goes off the board or nowhere. */
export function wayOf(board: Board, from: number, load: Load, use: Use): Way | null {
  const end = endOf(board, from, load, use);
  if (end === 0) return null;
  const [a, b] = load;
  const { first, second } = use;
  const stops = [from];
  if (second === '×') {
    const each = first === '+' ? b : -b;
    for (let i = 1; i <= a; i += 1) stops.push(from + i * each);
    const to = end - each;
    return {
      from, end, load, use, stops, known: a - 1, text: `${from} ${first} ${a} × ${b}`,
      legs: [{ from, by: a > 2 ? `${a - 1} × ${b}` : String(b), to, sign: first }, { from: to, by: String(b), to: end, sign: first }],
    };
  }
  const [[n, sign], [m, other]] = orderOf(board, from, load, use) === 1 ? [[a, first], [b, second]] as const : [[b, second], [a, first]] as const;
  const drive = (by: number, way: Sign): void => {
    for (let gone = 0; gone < by;) {
      const jump = by - gone >= 10 ? 10 : 1;
      gone += jump;
      stops.push(stops.at(-1)! + (way === '+' ? jump : -jump));
    }
  };
  drive(n, sign);
  const [known, middle] = [stops.length - 1, stops.at(-1)!];
  drive(m, other);
  return {
    from, end, load, use, stops, known, text: `${from} ${sign} ${n} ${other} ${m}`,
    legs: [{ from, by: String(n), to: middle, sign }, { from: middle, by: String(m), to: end, sign: other }],
  };
}

/** The problems in a move, for the memory and the pay. */
export function problemsIn({ from, load: [a, b], use, legs }: Way): Problem[] {
  const plain = (sign: Sign, start: number, n: number): Problem => problemOf(sign === '+' ? 'plus' : 'minus', start, n);
  return use.second === '×' ? [problemOf('times', a, b), plain(use.first, from, a * b)] : legs.map((leg) => plain(leg.sign, leg.from, Number(leg.by)));
}

/** The chance of one who presses anywhere within reach of the crates, and then on another square. Both ways are as likely, because the signs are free. */
export function blindOn(board: Pick<Board, 'size'>, from: number): readonly [number, number] {
  const reach = reachOf(board);
  const near = Math.min(reach, from - 1) + Math.min(reach, board.size - from);
  return [1 / near, 1 / (near - 1)];
}

/** What the computer does: it looks where it lands, and now and then it does not look at all. */
export function rivalUse(board: Board, from: number, load: Load, care: number, rng: Rng): Use {
  const uses = usesFrom(board, from, load);
  if (!rng.chance(care)) return rng.pick(uses);
  const value = (use: Use): number => landsAt(board, endOf(board, from, load, use));
  return uses.reduce((best, use) => (value(use) > value(best) ? use : best));
}

const LUCK = { 20: 0.8, 100: 0.95 } as const;

/** How lucky and how careful the computer is. */
export interface Rival {
  luck: number;
  care: number;
}

/**
 * The computer adjusts itself, never the player: ahead of somebody who works it out it gets careless, and its crates to the last
 * square are slow to come. `ended` is how the turns of the player have ended so far in this match.
 */
export function rivalNow(board: Board, [player, rival]: readonly [number, number], ended: readonly How[]): Rival {
  const thought = ended.filter((how) => how === 'alone' || how === 'helped').length;
  // As if two turns had gone well already, so that one miss at the start does not decide it.
  const share = (thought + 2) / (ended.length + 2);
  const lead = (rival - player) / board.size;
  const clamp = (n: number): number => Math.min(1, Math.max(0, n));
  return { luck: Math.max(0, LUCK[board.size] - lead * share + (1 - share) * 2), care: clamp(0.5 - lead * share + (1 - share)) };
}

/** Somebody to play against, for the tests: how often the signs are thought out, and how often the flag is right at the first and second try. */
export interface Habits {
  looks: number;
  alone: number;
  helped: number;
}

/** One match against the computer, played by the rules. */
export function playMatch(open: Pick<Board, 'size' | 'tables'>, habits: Habits | null, rng: Rng, shows: Shows = 'all', most = 200): { won: boolean; turns: number; moves: readonly Way[] } {
  const board = makeBoard(open, shows, rng);
  let [player, rival] = [1, 1];
  const ended: How[] = [];
  const moves: Way[] = [];
  let [last, lastOther] = [0, 0];
  for (let turn = 0; turn < most; turn += 1) {
    const load = drawLoad(board, player, { turn, last }, rng);
    const [first, second] = habits ? [habits.alone, habits.helped] : blindOn(board, player);
    const use = rivalUse(board, player, load, habits && rng.chance(habits.looks) ? 1 : 0, rng);
    const how: How = rng.chance(first) ? 'alone' : rng.chance(second) ? 'helped' : habits ? 'shown' : 'clicked';
    ended.push(how);
    const way = wayOf(board, player, load, use)!;
    moves.push(way);
    last = keyOf(load);
    player = landsAt(board, way.end, how === 'shown' || how === 'clicked');
    if (player === board.size) return { won: true, turns: turn + 1, moves };
    const { luck, care } = rivalNow(board, [player, rival], ended);
    const other = drawLoad(board, rival, { turn, last: lastOther, luck }, rng);
    rival = landsAt(board, wayOf(board, rival, other, rivalUse(board, rival, other, care, rng))!.end);
    lastOther = keyOf(other);
    if (rival === board.size) return { won: false, turns: turn + 1, moves };
  }
  return { won: false, turns: most, moves };
}
