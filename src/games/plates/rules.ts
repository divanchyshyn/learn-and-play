import type { Practice, Rng, SkillId } from '../../maths';
import { cutHole, isFilled, luckIn } from './filling';
import type { Hole, Mix, Put } from './filling';
import { cellAt, FULL, HALVES, mirroredMask, rectangle, sizeOf, splitBy, turnedMask } from './flat';
import type { Cover, P2 } from './flat';
import { sortDivided, sortShapes } from './sorting';
import type { Rule, Sorted, Tilt } from './sorting';

/** As many as in one job of a shift. */
export const TASKS_PER_LEVEL = 4;
/** A blind first try is right at most this often. */
export const LUCKY = 0.1;
/** The level from which the largest tasks of every sort come too. */
const GROWN = 9;

/** A plate that is divided in equal parts. Those that follow each other make up a half, a third or a quarter, as the task asks. */
export interface Divided {
  points: readonly P2[];
  parts: readonly (readonly P2[])[];
  /** Drawn as a circle. */
  round: boolean;
}
export interface Share {
  of: number;
  take: number;
}

export type Task =
  /** Put every plate that fits the description in the crate, and no other. */
  | { kind: 'sort'; practice: Practice; rule: Rule; plates: readonly Sorted[] }
  /** Fill a hole with some of the plates. */
  | { kind: 'compose'; practice: Practice } & Hole
  /** Build the other half. `given` is as large as both halves, and empty where it is to be built. */
  | { kind: 'mirror'; practice: Practice; upright: boolean; given: Cover; wanted: Cover; slanted: boolean }
  /** Paint so much of every plate. */
  | { kind: 'parts'; practice: Practice; share: Share; written: boolean; plates: readonly Divided[] }
  /** How many squares there are in a hole. With `lined` every square can be seen. */
  | { kind: 'squares'; practice: Practice; hole: Cover; lined: boolean }
  /** Make a plate of so many squares, and so high if that is said. */
  | { kind: 'make'; practice: Practice; count: number; high: number | null };
export type Kind = Task['kind'];
export type TaskOf<K extends Kind> = Extract<Task, { kind: K }>;

/** Seconds in which even a quick player who thinks has not answered yet. */
export const READING: Readonly<Record<Kind, number>> = { sort: 4, compose: 4, mirror: 4, parts: 4, squares: 3, make: 3 };

/** What the player has made: each sort of task uses its own part of it. */
export interface Made {
  /** The plates that are chosen, or the parts that are painted, as `plate * PARTS + part`. */
  chosen: readonly number[];
  puts: readonly Put[];
  /** What is built of the mirror picture, as large as both halves. */
  built: readonly number[];
  number: number;
  /** The plate that is made: how long and how high. */
  plate: readonly [long: number, high: number] | null;
}
export const PARTS = 8;
export const NOTHING: Made = { chosen: [], puts: [], built: [], number: 0, plate: null };
export const isEmpty = ({ chosen, puts, built, number, plate }: Made): boolean => chosen.length === 0 && puts.length === 0 && number === 0 && !plate && built.every((mask) => mask === 0);

/** The place where plates are made, in squares. */
export const TABLE = { long: 7, high: 5 } as const;
/** The numbers that can be set on two wheels, but for 0. */
export const ON_WHEELS = 99;

export const wantedOf = (task: TaskOf<'sort'>): number[] => task.plates.flatMap(({ fits }, i) => (fits ? [i] : []));
/** How many parts of each plate are to be painted. */
export const paintedOf = ({ share, plates }: TaskOf<'parts'>): number[] => plates.map(({ parts }) => (parts.length * share.take) / share.of);
export const paintedIn = (chosen: readonly number[], plate: number): number => chosen.filter((one) => Math.floor(one / PARTS) === plate).length;
/** Every plate with so many squares that there is room to make. */
export const platesOf = ({ count, high }: TaskOf<'make'>): [long: number, high: number][] =>
  Array.from({ length: TABLE.high }, (_, i) => i + 1).flatMap((h) => (count % h === 0 && count / h <= TABLE.long && (high === null || h === high) ? [[count / h, h] as [number, number]] : []));
/** The side that is built: every square where the line is not crossed. */
export const isGiven = ({ upright, given: { wide, high, cells } }: TaskOf<'mirror'>, i: number): boolean => {
  const before = upright ? (i % wide) * 2 < wide : Math.floor(i / wide) * 2 < high;
  return before === cells.some((mask, k) => mask > 0 && (upright ? (k % wide) * 2 < wide : Math.floor(k / wide) * 2 < high));
};

export function isRight(task: Task, made: Made): boolean {
  switch (task.kind) {
    case 'sort': return task.plates.every(({ fits }, i) => fits === made.chosen.includes(i));
    case 'compose': return isFilled(task.hole, task.plates, made.puts);
    case 'mirror': return task.wanted.cells.every((mask, i) => mask === (made.built[i] ?? 0));
    case 'parts': return paintedOf(task).every((count, i) => count === paintedIn(made.chosen, i));
    case 'squares': return made.number === sizeOf(task.hole);
    case 'make': return platesOf(task).some(([long, high]) => long === made.plate?.[0] && high === made.plate[1]);
  }
}

// Chance

const choose = (n: number, k: number): number => {
  let ways = 1;
  for (let i = 1; i <= k; i += 1) ways = (ways * (n - k + i)) / i;
  return ways;
};

/** How likely somebody who presses without thinking is right at the first try, in the best case. */
export function luck(task: Task): number {
  switch (task.kind) {
    // One who always takes as many as there are.
    case 'sort': return 1 / choose(task.plates.length, wantedOf(task).length);
    case 'compose': return luckIn(task.hole, task.plates);
    case 'mirror': {
      const count = task.wanted.cells.filter((mask) => mask > 0).length;
      return 1 / choose(task.wanted.cells.length / 2, count);
    }
    case 'parts': {
      const wanted = paintedOf(task);
      // Either as many on each plate as it happens, or every part with the same chance, whichever is best.
      let best = 1 / task.plates.reduce((all, { parts }) => all * parts.length, 1);
      for (let p = 0.05; p < 1; p += 0.05) {
        best = Math.max(best, task.plates.reduce((all, { parts: { length } }, i) => all * choose(length, wanted[i]!) * p ** wanted[i]! * (1 - p) ** (length - wanted[i]!), 1));
      }
      return best;
    }
    case 'squares': return 1 / ON_WHEELS;
    case 'make': return platesOf(task).length / (TABLE.long * TABLE.high);
  }
}

// Making tasks

/** Draws until one fits. Every rule here leaves plenty, and the tests try them all. */
function until<T>(make: () => T, fits: (made: T) => boolean): T {
  for (let i = 0; i < 20_000; i += 1) {
    const made = make();
    if (fits(made)) return made;
  }
  throw new Error('No task fits');
}

const SHAPES: Readonly<Record<string, readonly [Exclude<Rule, 'halves' | 'quarters'>, Tilt]>> = {
  circle: ['round', 'any'], square: ['square', 'little'], triangle: ['three', 'little'], rectangle: ['rectangle', 'little'],
  'turned-square': ['square', 'corner'], 'turned-triangle': ['three', 'any'], 'turned-rectangle': ['rectangle', 'any'], 'four-corners': ['four', 'any'],
  pentagon: ['five', 'any'], hexagon: ['six', 'any'], octagon: ['eight', 'any'], 'square-corners': ['square-corners', 'any'],
  'square-triangle': ['square-three', 'any'], 'equal-triangle': ['equal-three', 'any'], rhombus: ['equal-four', 'any'],
};

const SQUARES = ['square', 'bar', 'big-square', 'long-bar'] as const;
const CORNERS = ['corner', 'big-corner', 'roof'] as const;
const LEANING = ['slant', 'ramp', 'boat'] as const;
const MIXES: Readonly<Record<string, Mix>> = {
  'two-squares': { from: SQUARES, others: [...SQUARES, 'big-corner', 'roof'], count: 2, extra: 3, turned: false, most: [4, 3], corners: 6 },
  'two-triangles': { from: CORNERS, others: [...CORNERS, 'square', 'bar'], count: 2, extra: 3, turned: false, most: [4, 3], corners: 5 },
  'two-mixed': { from: [...SQUARES, ...CORNERS], others: [...SQUARES, ...CORNERS], count: 2, extra: 3, turned: false, most: [4, 3], corners: 5 },
  'three-squares': { from: SQUARES, others: ['long-bar', 'big-square', 'bar', 'big-corner', 'roof'], count: 3, extra: 3, turned: false, most: [4, 3], corners: 6 },
  'three-mixed': { from: [...SQUARES, ...CORNERS], others: [...SQUARES, ...CORNERS], count: 3, extra: 3, turned: false, most: [4, 3], corners: 6 },
  'one-turned': { from: ['bar', ...CORNERS, 'square'], others: ['bar', ...CORNERS], count: 2, extra: 3, turned: true, most: [4, 3], corners: 6 },
  slanted: { from: [...LEANING, ...CORNERS, 'square'], others: [...LEANING, 'roof', 'bar'], count: 2, extra: 3, turned: true, most: [4, 3], corners: 6 },
  four: { from: ['square', 'bar', ...CORNERS], others: [...CORNERS, 'slant', 'bar', 'square'], count: 4, extra: 2, turned: true, most: [4, 4], corners: 7 },
  five: { from: ['square', 'bar', ...CORNERS, 'slant'], others: [...CORNERS, 'ramp', 'bar'], count: 5, extra: 2, turned: true, most: [5, 4], corners: 8 },
};

// A cover turned a quarter clockwise, and as in a mirror.
const turnedCover = ({ wide, high, cells }: Cover): Cover => ({ wide: high, high: wide, cells: Array.from({ length: wide * high }, (_, i) => turnedMask(cells[(i % high) * wide + wide - 1 - Math.floor(i / high)]!)) });
export const mirroredCover = (cover: Cover, upright: boolean): Cover => ({ ...cover, cells: cover.cells.map((_, i) => {
  const [x, y] = [i % cover.wide, Math.floor(i / cover.wide)];
  return mirroredMask(upright ? cellAt(cover, cover.wide - 1 - x, y) : cellAt(cover, x, cover.high - 1 - y), upright);
}) });

/** How far from the line a picture can reach. */
export const REACH = 3;
/** Half a picture to the right of an upright line: in each row it goes from one distance to another. */
function halfFigure(steps: number, slanted: boolean, rows: number, rng: Rng): number[] | null {
  const from = Array.from({ length: rows }, () => rng.int(0, steps));
  const to = from.map((start) => rng.int(start + 1, REACH));
  if (Math.max(...from) !== steps) return null;
  const cells = Array<number>(rows * REACH).fill(0);
  for (let y = 0; y < rows; y += 1) {
    // Every row hangs together with the next one.
    if (y > 0 && (Math.min(to[y]!, to[y - 1]!) <= Math.max(from[y]!, from[y - 1]!) || Math.abs(to[y]! - to[y - 1]!) > 1)) return null;
    for (let x = from[y]!; x < to[y]!; x += 1) cells[y * REACH + x] = FULL;
  }
  if (slanted) {
    for (let y = 0; y < rows; y += 1) {
      const [end, below, above] = [to[y]!, to[y - 1] ?? 0, to[y + 1] ?? 0];
      // A step between two rows is made even.
      if (above > end) cells[y * REACH + end] = HALVES[0];
      else if (below > end) cells[y * REACH + end] = HALVES[3];
    }
    if (!cells.some((mask) => mask !== 0 && mask !== FULL)) return null;
  }
  return cells;
}

function mirror(fact: string, grown: number, rng: Rng): Omit<TaskOf<'mirror'>, 'practice' | 'kind'> {
  const slanted = fact.startsWith('slanted');
  const steps = fact === 'one-step' ? 1 : fact === 'two-steps' ? 2 : fact === 'slanted-steps' ? 1 : 0;
  const rows = grown > 0.5 ? 4 : 3;
  const upright = fact !== 'lying' && (fact === 'upright' || grown < 0.3 || rng.chance(0.5));
  const cells = until(() => halfFigure(steps, slanted, rows, rng), (half) => {
    if (!half) return false;
    const count = half.filter((mask) => mask > 0).length;
    // Moved across instead of mirrored it must look different, or the mirror is not seen.
    const moved = half.some((mask, i) => mask !== half[i - (i % REACH) + REACH - 1 - (i % REACH)]);
    const block = new Set(Array.from({ length: rows }, (_, y) => half.slice(y * REACH, (y + 1) * REACH).join())).size === 1;
    return count >= 4 && count <= 5 + Math.round(grown * 3) && moved && !block;
  })!;
  let wanted: Cover = { wide: REACH * 2, high: rows, cells: Array.from({ length: rows * REACH * 2 }, (_, i) => {
    const x = (i % (REACH * 2)) - REACH;
    return x < 0 ? 0 : cells[Math.floor(i / (REACH * 2)) * REACH + x]!;
  }) };
  if (!upright) wanted = turnedCover(wanted);
  if (grown > 0.3 && rng.chance(0.5)) wanted = mirroredCover(wanted, upright);
  return { upright, wanted, given: mirroredCover(wanted, upright), slanted };
}

const arc = (from: number, to: number, radius: number): P2[] => {
  const steps = Math.max(2, Math.round(((to - from) / (2 * Math.PI)) * 48));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius];
  });
};
/** A round plate. The first piece begins straight up, so that two halves are beside each other. */
const round = (count: number, radius: number): Divided => ({
  round: true,
  points: arc(0, 2 * Math.PI, radius).slice(1),
  parts: Array.from({ length: count }, (_, i) => [[0, 0], ...arc(Math.PI / 2 + (i / count) * 2 * Math.PI, Math.PI / 2 + ((i + 1) / count) * 2 * Math.PI, radius)]),
});
/** Rows and columns, in such an order that the first `of`th of them hangs together. */
function rows(columns: number, lines: number, wide: number, high: number, of: number): Divided {
  const byRow = lines % of === 0 || columns % of !== 0;
  const [w, h] = [wide / columns, high / lines];
  return { round: false, points: rectangle(wide, high), parts: Array.from({ length: columns * lines }, (_, i) => {
    const [x, y] = byRow ? [i % columns, lines - 1 - Math.floor(i / columns)] : [Math.floor(i / lines), lines - 1 - (i % lines)];
    return rectangle(w, h).map(([px, py]): P2 => [px + (x + 0.5) * w - wide / 2, py + (y + 0.5) * h - high / 2]);
  }) };
}
const crossed = (side: number): Divided => {
  const points = rectangle(side, side);
  return { round: false, points, parts: points.map((point, i) => [[0, 0], point, points[(i + 1) % 4]!]) };
};
const slit = (wide: number, high: number): Divided => {
  const points = rectangle(wide, high);
  return { round: false, points, parts: splitBy(points, [[0, 0], Math.atan2(high, wide)]) };
};
type Make = (of: number) => Divided;
const DIVIDED = {
  'square-2': [(of) => rows(2, 1, 2.5, 2.5, of), (of) => rows(1, 2, 2.5, 2.5, of), () => slit(2.5, 2.5)],
  'wide-2': [(of) => rows(2, 1, 3, 2, of), (of) => rows(1, 2, 3, 2, of), () => slit(3, 2)],
  'round-2': [() => round(2, 1.35)],
  'strips-3': [(of) => rows(3, 1, 3, 2.2, of)],
  'round-3': [() => round(3, 1.35)],
  'square-4': [(of) => rows(2, 2, 2.5, 2.5, of)],
  'cross-4': [() => crossed(2.7)],
  'wide-4': [(of) => rows(2, 2, 3, 2, of)],
  'round-4': [() => round(4, 1.35)],
  'rows-6': [(of) => rows(3, 2, 3.3, 2.2, of)],
  'round-6': [() => round(6, 1.55)],
  'rows-8': [(of) => rows(4, 2, 4, 2, of)],
  'round-8': [() => round(8, 1.7)],
} as const satisfies Record<string, readonly Make[]>;
type DividedId = keyof typeof DIVIDED;
/** Three plates that are divided differently, with the finest cut last, so that no number of parts is right for all of them. */
const SHARES: Readonly<Record<string, { share: Share; plates: readonly (readonly DividedId[])[] }>> = {
  'half-square': { share: { of: 2, take: 1 }, plates: [['square-2'], ['square-4', 'cross-4'], ['rows-6', 'rows-8']] },
  'half-rectangle': { share: { of: 2, take: 1 }, plates: [['wide-2', 'wide-4'], ['rows-6'], ['rows-8']] },
  'half-circle': { share: { of: 2, take: 1 }, plates: [['round-2'], ['round-4'], ['round-6', 'round-8']] },
  'quarter-square': { share: { of: 4, take: 1 }, plates: [['square-4'], ['cross-4', 'wide-4'], ['rows-8']] },
  'quarter-circle': { share: { of: 4, take: 1 }, plates: [['round-4'], ['square-4', 'cross-4'], ['round-8']] },
  thirds: { share: { of: 3, take: 1 }, plates: [['strips-3'], ['round-3'], ['rows-6', 'round-6']] },
  'three-quarters': { share: { of: 4, take: 3 }, plates: [['round-4'], ['square-4', 'cross-4', 'wide-4'], ['rows-8', 'round-8']] },
};

/** Rows of one length, with a corner taken off where that is said. */
const hole = (wide: number, high: number, off: readonly [number, number] = [0, 0], side = 0): Cover => ({ wide, high, cells: Array.from({ length: wide * high }, (_, i) => {
  const [x, y] = [side % 2 ? wide - 1 - (i % wide) : i % wide, side > 1 ? high - 1 - Math.floor(i / wide) : Math.floor(i / wide)];
  return x >= wide - off[0] && y >= high - off[1] ? 0 : FULL;
}) });
type Range = readonly [least: number, most: number];
const HOLES: Readonly<Record<string, { wide: Range; high: Range; off?: readonly [Range, Range]; lined: boolean }>> = {
  'two-rows': { wide: [3, 6], high: [2, 2], lined: true },
  small: { wide: [3, 5], high: [3, 4], lined: true },
  'rows-of-5': { wide: [5, 5], high: [3, 5], lined: true },
  'corner-off': { wide: [4, 5], high: [3, 4], off: [[1, 2], [1, 1]], lined: true },
  'edges-only': { wide: [4, 6], high: [3, 5], lined: false },
  'two-rectangles': { wide: [5, 6], high: [3, 5], off: [[2, 3], [1, 2]], lined: true },
  large: { wide: [5, 7], high: [4, 5], off: [[0, 3], [0, 2]], lined: false },
};

function make(practice: Practice, level: number, rng: Rng): Task {
  const fact = practice.fact.slice(practice.fact.indexOf('/') + 1);
  const grown = Math.min(1, (level - 1) / (GROWN - 1));
  const upTo = ([least, most]: Range): number => rng.int(least, least + Math.ceil((most - least) * Math.min(1, grown + 0.4)));
  switch (practice.skill) {
    case 'shapes': {
      const [rule, tilt] = SHAPES[fact]!;
      return { kind: 'sort', practice, rule, plates: sortShapes(rule, tilt, grown, rng) };
    }
    case 'compose': return { kind: 'compose', practice, ...cutHole(MIXES[fact]!, LUCKY, rng) };
    case 'mirror': return { kind: 'mirror', practice, ...mirror(fact, grown, rng) };
    case 'parts': {
      if (fact === 'equal-halves' || fact === 'equal-quarters') {
        const rule = fact === 'equal-halves' ? 'halves' : 'quarters';
        return { kind: 'sort', practice, rule, plates: sortDivided(rule, grown, rng) };
      }
      const { share, plates } = SHARES[fact]!;
      // Words first, and then ½ and ¼.
      const written = grown > 0.4 && rng.chance(0.6);
      return { kind: 'parts', practice, share, written, plates: plates.map((ids) => rng.pick(DIVIDED[rng.pick(ids)] as readonly Make[])(share.of)) };
    }
    default: {
      if (fact === 'make' || fact === 'high') {
        return until((): TaskOf<'make'> => {
          const [long, high] = [rng.int(2, 4 + Math.round(grown * 3)), rng.int(2, 3 + Math.round(grown * 2))];
          return { kind: 'make', practice, count: long * high, high: fact === 'high' ? high : null };
        }, (task) => task.count >= 6 && task.count !== 10 && luck(task) <= LUCKY);
      }
      const { wide, high, off, lined } = HOLES[fact]!;
      const cover = until(() => hole(upTo(wide), upTo(high), off && [upTo(off[0]), upTo(off[1])], rng.int(0, 3)), (one) => sizeOf(one) !== 10);
      return { kind: 'squares', practice, hole: cover, lined };
    }
  }
}

/** What the player sees of it, so that the same is not asked twice in a row. */
export function keyOf(task: Task): string {
  switch (task.kind) {
    case 'sort': return `sort ${task.rule} ${task.plates.map(({ points }) => points[0]!.join()).join(' ')}`;
    case 'compose': return `compose ${task.hole.wide} ${task.hole.cells.join()}`;
    case 'mirror': return `mirror ${task.given.wide} ${task.given.cells.join()}`;
    case 'parts': return `parts ${task.share.take}/${task.share.of} ${task.plates.map(({ parts }) => parts[0]!.join()).join(' ')}`;
    case 'squares': return `squares ${task.hole.wide} ${task.hole.cells.join()}`;
    case 'make': return `make ${task.count} ${task.high}`;
  }
}

export const SKILLS: readonly [SkillId, ...SkillId[]] = ['shapes', 'compose', 'mirror', 'parts', 'area'];

/** The tasks of a level. None is like the one before it, nor like `before`, the last one of the level before. */
export function tasksFor(choosePractice: (count: number) => readonly Practice[], level: number, rng: Rng, before?: Task): Task[] {
  const tasks: Task[] = [];
  for (const practice of choosePractice(TASKS_PER_LEVEL)) {
    const last = tasks.at(-1) ?? before;
    tasks.push(until(() => make(practice, level, rng), (task) => !last || keyOf(task) !== keyOf(last)));
  }
  return tasks;
}
