import type { Practice, Rng, SkillId } from '../../maths';
import { draw, hiddenIn, sameDrawing, seenFromAbove } from './drawing';
import type { Drawing, Stack } from './drawing';

/** As many as in one job of a shift. */
export const TASKS_PER_LEVEL = 4;
/** The place for building is this many squares each way, and a stack is this high at most, as the crane reaches no higher. */
export const SIDE = 3;
export const HIGH = 3;
/** A level from which the largest tasks of every sort come too. */
const GROWN = 7;
/** A blind first try is right at most this often. */
const LUCKY = 0.1;

export type Side = 'front' | 'right' | 'above';

export type Task =
  | { kind: 'build'; practice: Practice; stack: Stack }
  | { kind: 'cubes'; practice: Practice; stack: Stack }
  | { kind: 'views'; practice: Practice; stack: Stack; given: readonly Side[] }
  | { kind: 'volume'; practice: Practice; size: Size };

/** Places along the length, places across, and layers. */
export interface Size {
  long: number;
  wide: number;
  high: number;
}

export type Kind = Task['kind'];
export const isBuilt = (task: Task): task is Extract<Task, { kind: 'build' | 'views' }> => task.kind === 'build' || task.kind === 'views';

/** Seconds in which even a quick player who thinks has not answered yet. */
export const READING: Readonly<Record<Kind, number>> = { build: 4, cubes: 3, views: 5, volume: 3 };

export const EMPTY: Stack = { wide: SIDE, deep: SIDE, heights: Array<number>(SIDE * SIDE).fill(0) };

export const countOf = ({ heights }: Stack): number => heights.reduce((sum, height) => sum + height, 0);
export const volumeOf = ({ long, wide, high }: Size): number => long * wide * high;

/** The container goes on top of what stands there. Null when it is as high as it can be. */
export function put(stack: Stack, square: number): Stack | null {
  return stack.heights[square]! >= HIGH ? null : { ...stack, heights: stack.heights.map((height, i) => (i === square ? height + 1 : height)) };
}
/** Takes the top one. Null when nothing stands there. */
export function take(stack: Stack, square: number): Stack | null {
  return stack.heights[square] === 0 ? null : { ...stack, heights: stack.heights.map((height, i) => (i === square ? height - 1 : height)) };
}

/** The same stack a quarter turn on, seen from the same place. Once around is four. */
export function turned({ wide, deep, heights }: Stack, quarters = 1): Stack {
  let now: Stack = { wide, deep, heights };
  for (let i = 0; i < (((quarters % 4) + 4) % 4); i += 1) {
    const before = now;
    // (x, z) goes to (z, wide − 1 − x).
    now = { wide: before.deep, deep: before.wide, heights: Array.from({ length: wide * deep }, (_, k) => {
      const [x, z] = [k % before.deep, Math.floor(k / before.deep)];
      return before.heights[x * before.wide + before.wide - 1 - z]!;
    }) };
  }
  return now;
}

/** Each square of the turned stack, with its number before it was turned. */
export const turnedSquares = (quarters: number): readonly number[] => turned({ ...EMPTY, heights: EMPTY.heights.map((_, i) => i) }, quarters).heights;

/** Heights, as they are seen from a side: from the front and from the right from left to right. From above it is 1 where something stands. */
export function seenFrom({ wide, deep, heights }: Stack, side: Side): number[] {
  if (side === 'above') return heights.map((height) => (height > 0 ? 1 : 0));
  const seen = Array<number>(side === 'front' ? wide : deep).fill(0);
  heights.forEach((height, i) => {
    const k = side === 'front' ? i % wide : deep - 1 - Math.floor(i / wide);
    seen[k] = Math.max(seen[k]!, height);
  });
  return seen;
}

const same = (a: readonly number[], b: readonly number[]): boolean => a.every((n, i) => n === b[i]);

/** The sides whose drawing is not met. */
export const unlike = (task: Extract<Task, { kind: 'views' }>, built: Stack): Side[] => task.given.filter((side) => !same(seenFrom(task.stack, side), seenFrom(built, side)));

/** Any stack that gives the drawings is right, not only the one they were made from. */
export const isRightStack = (task: Extract<Task, { kind: 'build' | 'views' }>, built: Stack): boolean =>
  task.kind === 'build' ? sameDrawing(draw(task.stack), draw(built)) : unlike(task, built).length === 0;

export const answerOf = (task: Extract<Task, { kind: 'cubes' | 'volume' }>): number => (task.kind === 'cubes' ? countOf(task.stack) : volumeOf(task.size));

/** How many are in each layer, from the lowest. */
export const layersOf = ({ heights }: Stack): number[] =>
  Array.from({ length: Math.max(...heights) }, (_, y) => heights.filter((height) => height > y).length);

/** The squares in the order they are filled when the game builds: the lowest layer first, and in it from the back. */
export const orderOf = ({ heights }: Stack): number[] =>
  Array.from({ length: Math.max(0, ...heights) }, (_, y) => heights.flatMap((height, i) => (height > y ? [i] : []))).flat();

/** A row along the length, one across and one up, from the corner at the back: what is filled when the question is asked. */
export function edgesOf({ long, wide, high }: Size): Stack {
  return { wide: long, deep: wide, heights: Array.from({ length: long * wide }, (_, i) => (i === 0 ? high : i < long || i % long === 0 ? 1 : 0)) };
}

/** What the number on the wheels stands for when containers are loaded: the lowest layer first, row by row. */
export const filled = ({ long, wide }: Size, count: number): Stack =>
  ({ wide: long, deep: wide, heights: Array.from({ length: long * wide }, (_, i) => Math.floor(count / (long * wide)) + (i < count % (long * wide) ? 1 : 0)) });

// Chance

const FACTORIAL = Array.from({ length: 30 }, (_, n) => { let all = 1; for (let i = 2; i <= n; i += 1) all *= i; return all; });
/** One who presses squares at random, the best number of times, gets one of these. `ways[n]` is the sum of 1 / (h₁! h₂! …) over those with n containers. */
const best = (ways: readonly number[]): number => Math.max(...ways.map((way, n) => (n === 0 ? 0 : (way * FACTORIAL[n]!) / 9 ** n)));

/** The numbers that can be set on the two wheels, but for 0. */
export const ON_WHEELS = 99;

/** How likely somebody who presses without thinking is right at the first try, in the best case. */
export function luck(task: Task): number {
  if (task.kind === 'cubes' || task.kind === 'volume') return 1 / ON_WHEELS;
  const most = SIDE * SIDE * HIGH;
  if (task.kind === 'build') {
    const ways = Array<number>(most + 1).fill(0);
    for (const { heights } of accepted(task.stack)) ways[heights.reduce((sum, h) => sum + h, 0)]! += 1 / heights.reduce((all, h) => all * FACTORIAL[h]!, 1);
    return best(ways);
  }
  const [front, right, above] = (['front', 'right', 'above'] as const).map((side) => (task.given.includes(side) ? seenFrom(task.stack, side) : null)) as [number[] | null, number[] | null, number[] | null];
  // Row by row. What must be remembered is which columns are as high as they should be already.
  let states = new Map<number, number[]>([[0, [1]]]);
  for (let z = 0; z < SIDE; z += 1) {
    const next = new Map<number, number[]>();
    const tallest = right?.[SIDE - 1 - z];
    for (let all = 0; all < 64; all += 1) {
      const row = [all & 3, (all >> 2) & 3, all >> 4];
      if (tallest !== undefined && Math.max(...row) !== tallest) continue;
      if (front && row.some((h, x) => h > front[x]!)) continue;
      if (above && row.some((h, x) => (h > 0 ? 1 : 0) !== above[z * SIDE + x])) continue;
      const reached = front ? row.reduce((bits, h, x) => (h === front[x] ? bits | (1 << x) : bits), 0) : 7;
      const [count, share] = [row[0]! + row[1]! + row[2]!, 1 / (FACTORIAL[row[0]!]! * FACTORIAL[row[1]!]! * FACTORIAL[row[2]!]!)];
      for (const [bits, ways] of states) {
        const key = bits | reached;
        let sum = next.get(key);
        if (!sum) next.set(key, sum = Array<number>(most + 1).fill(0));
        for (let n = 0; n < ways.length && n + count <= most; n += 1) sum[n + count]! += ways[n]! * share;
      }
    }
    states = next;
  }
  return best(states.get(7)!);
}

/** Every stack with the same drawing. They differ on squares that are out of sight, and can be reached by changing one at a time. */
export function accepted(stack: Stack): Stack[] {
  const drawing = draw(stack);
  const all = new Map([[key(stack), stack]]);
  for (const one of all.values()) {
    for (let square = 0; square < one.heights.length; square += 1) for (let h = 0; h <= HIGH; h += 1) {
      if (one.heights[square] === h) continue;
      const other = { ...one, heights: one.heights.map((height, i) => (i === square ? h : height)) };
      if (!all.has(key(other)) && sameDrawing(draw(other), drawing)) all.set(key(other), other);
    }
  }
  return [...all.values()];
}

// Making tasks

/** Small stacks as seen from above, one number for each square. They are turned, mirrored and moved, and come from small to large. */
const PATTERNS: Readonly<Record<string, readonly string[]>> = {
  row: ['111', '11/11', '111/111'],
  angle: ['11/10', '111/100', '111/010', '110/011'],
  tower: ['21', '21/10', '12/10'],
  apart: ['201', '102', '301'],
  stairs: ['12', '112', '122', '123', '12/12', '123/010'],
  corner: ['12/10', '121/100', '112/100', '211/100', '111/200', '311/100', '122/100'],
  peak: ['121', '111/020', '121/010', '131/010'],
  diagonal: ['20/01', '20/02', '100/002', '30/02'],
  wall: ['22', '221', '222', '22/10', '232'],
  tall: ['31', '131', '31/10', '13/10'],
  'two-deep': ['21/11', '22/11', '31/11', '21/12', '211/110', '22/21'],
  winding: ['210/011', '110/012', '120/011', '210/012', '100/111/001', '200/111/002'],
  bridge: ['202', '212', '202/111', '212/101'],
  'high-bridge': ['302', '302/100', '312', '203/001', '313', '302/101'],
  hidden: ['32/11', '22/22', '32/21', '311/110', '222/11', '33/11', '321/11'],
};

const key = ({ heights }: Stack): string => heights.join('');
export const keyOf = (task: Task): string =>
  task.kind === 'volume' ? `volume ${task.size.long} ${task.size.wide} ${task.size.high}`
  : task.kind === 'views' ? `views ${task.given.map((side) => `${side}${seenFrom(task.stack, side).join('')}`).join(' ')}`
  : `${task.kind} ${key(task.stack)}`;

const mirrored = (stack: Stack): Stack => ({ ...stack, heights: stack.heights.map((_, i) => stack.heights[Math.floor(i / SIDE) * SIDE + SIDE - 1 - (i % SIDE)]!) });

/** Every way a pattern can stand on the squares. */
function standing(pattern: string): Stack[] {
  const rows = pattern.split('/').map((row) => [...row].map(Number));
  const wide = Math.max(...rows.map((row) => row.length));
  const ways = new Map<string, Stack>();
  for (let dz = 0; dz + rows.length <= SIDE; dz += 1) for (let dx = 0; dx + wide <= SIDE; dx += 1) {
    const one: Stack = { ...EMPTY, heights: EMPTY.heights.map((_, i) => rows[Math.floor(i / SIDE) - dz]?.[(i % SIDE) - dx] ?? 0) };
    for (let quarters = 0; quarters < 4; quarters += 1) for (const way of [turned(one, quarters), mirrored(turned(one, quarters))]) ways.set(key(way), way);
  }
  return [...ways.values()];
}

/** Facts where a container may be out of sight, always below one that can be seen: nothing hangs in the air. */
const COVERED = ['two-deep', 'hidden'];

/** Every top can be seen, and so everything that stands there follows from the drawing. */
function isDrawable(stack: Stack, fact: string): boolean {
  const drawing = draw(stack);
  const seen = seenFromAbove(stack, drawing);
  const hidden = hiddenIn(stack, drawing) > 0;
  return stack.heights.every((height, i) => height === 0 || seen[i]! > 0) && (fact === 'hidden' ? hidden : !hidden || COVERED.includes(fact));
}

/** What `build` can ask for each fact: for each pattern every way it can stand and still be seen. */
export const BUILDS: Readonly<Record<string, readonly (readonly Stack[])[]>> = Object.fromEntries(Object.entries(PATTERNS).map(([fact, patterns]) =>
  [fact, patterns.map((pattern) => standing(pattern).filter((stack) => isDrawable(stack, fact))).filter((ways) => ways.length > 0)]));

/** From the picture alone there is only one answer: on every square the ground or the top can be seen. */
export const isCertain = (stack: Stack, drawing: Drawing = draw(stack)): boolean => seenFromAbove(stack, drawing).every((seen) => seen > 0);

/** How many containers, how many of them hidden, and how high. */
interface Range {
  count: readonly [number, number];
  hidden: readonly [number, number];
  high: readonly [number, number];
}
export const COUNTS: Readonly<Record<string, Range>> = {
  row: { count: [3, 6], hidden: [0, 0], high: [1, 2] },
  'one-hidden': { count: [5, 8], hidden: [1, 1], high: [2, 2] },
  'two-high': { count: [7, 12], hidden: [1, 2], high: [2, 2] },
  stairs: { count: [7, 11], hidden: [1, 2], high: [3, 3] },
  'two-hidden': { count: [8, 13], hidden: [2, 2], high: [2, 3] },
  'three-high': { count: [9, 14], hidden: [2, 4], high: [3, 3] },
  'many-hidden': { count: [12, 18], hidden: [4, 8], high: [3, 3] },
};

export const SIDES: Readonly<Record<string, readonly Side[]>> = {
  front: ['front'], above: ['above'], side: ['right'], 'front-above': ['front', 'above'], 'front-side': ['front', 'right'], 'all-three': ['front', 'right', 'above'],
};

const VOLUMES: Readonly<Record<string, { long: readonly [number, number]; wide: readonly [number, number]; high: readonly [number, number] }>> = {
  'one-layer': { long: [3, 5], wide: [2, 4], high: [1, 1] },
  'two-layers': { long: [3, 4], wide: [2, 3], high: [2, 2] },
  twos: { long: [3, 5], wide: [2, 2], high: [2, 3] },
  fives: { long: [5, 5], wide: [2, 4], high: [2, 3] },
  'three-layers': { long: [3, 4], wide: [2, 4], high: [3, 3] },
  any: { long: [3, 5], wide: [3, 4], high: [2, 3] },
};

/** Draws until one fits. Every rule above leaves plenty, and the tests try them all. */
function until<T>(make: () => T, fits: (made: T) => boolean): T {
  for (let i = 0; i < 20_000; i += 1) {
    const made = make();
    if (fits(made)) return made;
  }
  throw new Error('No task fits');
}

const without = (practice: Practice): string => practice.fact.slice(practice.fact.indexOf('/') + 1);
/** From `least` up to `most`, and not all the way at the first levels. */
const upTo = ([least, most]: readonly [number, number], level: number): number => least + Math.ceil((most - least) * Math.min(1, (level + 1) / GROWN));

/** Somewhat random, and lower towards the player, so that much can be seen. */
function heap(rng: Rng, high: number): Stack {
  const sloping = rng.chance(0.7);
  const heights: number[] = [];
  for (let i = 0; i < SIDE * SIDE; i += 1) {
    const most = sloping ? Math.min(i % SIDE > 0 ? heights[i - 1]! : high, i >= SIDE ? heights[i - SIDE]! : high) : high;
    heights.push(sloping && most > 0 && rng.chance(0.4) ? most : rng.int(0, most));
  }
  return { ...EMPTY, heights };
}

/** All of it hangs together along the sides, as one stack. */
function isWhole({ heights }: Stack): boolean {
  const first = heights.findIndex((height) => height > 0);
  const met = new Set([first]);
  for (const i of met) {
    for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const [nx, nz] = [(i % SIDE) + x, Math.floor(i / SIDE) + z];
      if (nx >= 0 && nx < SIDE && nz >= 0 && nz < SIDE && heights[nz * SIDE + nx]! > 0) met.add(nz * SIDE + nx);
    }
  }
  return met.size === heights.filter((height) => height > 0).length;
}

function make(practice: Practice, level: number, rng: Rng): Task {
  const fact = without(practice);
  switch (practice.skill) {
    case 'build': {
      const patterns = BUILDS[fact]!;
      return { kind: 'build', practice, stack: rng.pick(patterns[rng.int(0, upTo([1, patterns.length - 1], level))]!) };
    }
    case 'cubes': {
      const { count, hidden, high } = COUNTS[fact]!;
      const most = upTo(count, level);
      return { kind: 'cubes', practice, stack: until(() => heap(rng, rng.int(...high)), (stack) => {
        const all = countOf(stack);
        // 10 is too easy to hit on.
        if (all < count[0] || all > most || all === 10 || Math.max(...stack.heights) < high[0] || !isWhole(stack)) return false;
        const drawing = draw(stack);
        const out = hiddenIn(stack, drawing);
        return out >= hidden[0] && out <= hidden[1] && isCertain(stack, drawing);
      }) };
    }
    case 'views': {
      const given = SIDES[fact]!;
      const flat = fact === 'above';
      // More would only be more presses, not more to think about.
      const most = flat ? 6 : upTo([5, 7], level);
      return until(() => ({ kind: 'views', practice, given, stack: heap(rng, flat ? 1 : rng.int(2, HIGH)) }) as const, (task) => {
        const all = countOf(task.stack);
        // All the same height from a side tells nothing.
        const dull = task.given.some((side) => side !== 'above' && new Set(seenFrom(task.stack, side)).size === 1);
        return all >= 4 && all <= most && !dull && isWhole(task.stack) && luck(task) <= LUCKY;
      });
    }
    default: {
      const range = VOLUMES[fact]!;
      const size = until(() => ({ long: rng.int(...range.long), wide: rng.int(...range.wide), high: rng.int(...range.high) }), (one) => one.wide <= one.long && volumeOf(one) !== 10);
      return { kind: 'volume', practice, size };
    }
  }
}

export const SKILLS: readonly [SkillId, ...SkillId[]] = ['build', 'cubes', 'views', 'volume'];

/** The tasks of a level. None is like the one before it, nor like `before`, the last one of the level before. */
export function tasksFor(choosePractice: (count: number) => readonly Practice[], level: number, rng: Rng, before?: Task): Task[] {
  const tasks: Task[] = [];
  for (const practice of choosePractice(TASKS_PER_LEVEL)) {
    const last = tasks.at(-1) ?? before;
    tasks.push(until(() => make(practice, level, rng), (task) => !last || keyOf(task) !== keyOf(last)));
  }
  return tasks;
}

