import type { Practice, Rng, SkillId } from '../../maths';

/** The flags. They are told apart by their shapes, and colours come on top: see `flags.ts`. */
export const SIGNS = ['stripe', 'cross', 'square', 'slash', 'dot'] as const;
export type Sign = (typeof SIGNS)[number];

export const SKILLS_USED = ['repeat', 'fault', 'skip2', 'skip5', 'skip10', 'grow'] as const satisfies readonly SkillId[];
export const LEVELS = 10;
export const TASKS_PER_LEVEL = 4;

/** Flags in one line of the mast, and in the longest line there is. */
export const ROW = 6;
export const MOST_FLAGS = 12;
/** The longest round of any pattern. */
export const LONGEST_ROUND = 4;
/** The largest number on a board: two wheels, tens and ones. */
export const MOST = 99;

/** Go on with the line: `gaps` are the places to hoist, `line` is how it all should be. */
export interface RepeatTask {
  kind: 'repeat';
  practice: Practice;
  /** How many flags one round has. */
  round: number;
  line: readonly Sign[];
  gaps: readonly number[];
  /** What is in the locker: the flags of the pattern, and one that does not belong. */
  locker: readonly Sign[];
}

/** One flag of the line is wrong: `shown` is what flies, and at `at` it should be `truth[at]`. */
export interface FaultTask {
  kind: 'fault';
  practice: Practice;
  round: number;
  truth: readonly Sign[];
  shown: readonly Sign[];
  at: number;
  locker: readonly Sign[];
}

/** A row of boards with numbers, of which two are dark. */
export interface NumberTask {
  kind: 'numbers';
  practice: Practice;
  values: readonly number[];
  hidden: readonly [number, number];
}

export type Task = RepeatTask | FaultTask | NumberTask;

const roundOf = (practice: Practice): string => practice.fact.slice(practice.fact.indexOf('/') + 1);

/** The shortest rounds first: a line with two whole rounds of `q` flags in sight goes on in that way. */
function fits(line: readonly (Sign | null)[], q: number): (Sign | null)[] | null {
  const round = new Array<Sign | null>(q).fill(null);
  for (let i = 0; i < line.length; i += 1) {
    const sign = line[i]!;
    if (sign === null) continue;
    const before = round[i % q]!;
    if (before === null) round[i % q] = sign;
    else if (before !== sign) return null;
  }
  return round;
}

/** The longest stretch of flags that is in sight without a break. */
export function inSight(line: readonly (Sign | null)[]): number {
  let [most, now] = [0, 0];
  for (const sign of line) {
    now = sign === null ? 0 : now + 1;
    most = Math.max(most, now);
  }
  return most;
}

/**
 * Every way the empty places (null) can be filled so that the line repeats. Only rounds of which two are in sight count, as
 * nobody can know a pattern from less. A place that no flag says anything about gives no way at all to be sure: then there
 * are two answers or more.
 */
export function waysToGoOn(line: readonly (Sign | null)[]): string[] {
  const ways = new Set<string>();
  const most = Math.min(LONGEST_ROUND, Math.floor(inSight(line) / 2));
  for (let q = 1; q <= most; q += 1) {
    const round = fits(line, q);
    if (!round) continue;
    ways.add(line.map((sign, i) => sign ?? round[i % q] ?? '?').join(' '));
  }
  return [...ways];
}

/**
 * Every change of one flag that makes the whole line repeat, with two whole rounds of it on one side of the change. As with
 * the empty places, nobody can know a pattern from less.
 */
export function repairs(shown: readonly Sign[]): { at: number; sign: Sign }[] {
  const found: { at: number; sign: Sign }[] = [];
  const line = [...shown];
  for (let at = 0; at < line.length; at += 1) {
    const was = line[at]!;
    const most = Math.min(LONGEST_ROUND, Math.floor(Math.max(at, line.length - 1 - at) / 2));
    for (const sign of SIGNS) {
      if (sign === was) continue;
      line[at] = sign;
      for (let q = 1; q <= most; q += 1) {
        if (!fits(line, q)) continue;
        found.push({ at, sign });
        break;
      }
    }
    line[at] = was;
  }
  return found;
}

/** The flags of the pattern, in a line so long. */
function hoisted(unit: string, signs: readonly Sign[], length: number): Sign[] {
  return Array.from({ length }, (_, i) => signs[unit.charCodeAt(i % unit.length) - 97]!);
}

/** Signs for the letters of the pattern, and one more that does not belong, in the locker in any order. */
function dress(unit: string, rng: Rng): { signs: Sign[]; locker: Sign[] } {
  const signs = rng.shuffle(SIGNS).slice(0, new Set(unit).size + 1);
  return { signs, locker: rng.shuffle(signs) };
}

/** A fact such as `abb-gap` has the hole in the middle of the line, and not at its end. */
const GAP = '-gap';

function repeatTask(practice: Practice, level: number, rng: Rng): RepeatTask {
  const sort = roundOf(practice);
  const middle = sort.endsWith(GAP);
  const unit = middle ? sort.slice(0, -GAP.length) : sort;
  const round = unit.length;
  const { signs, locker } = dress(unit, rng);
  const count = new Set(unit).size === 2 || level >= 5 ? 4 : 3;
  // Two whole rounds at least. Later it may stop in the middle of a round.
  const longest = Math.min(MOST_FLAGS - count, 3 * round - 1);
  const shown = level < 3 ? (round === 2 && rng.chance(0.5) ? 6 : 2 * round) : rng.int(2 * round, Math.max(2 * round, longest));
  if (!middle) {
    const line = hoisted(unit, signs, shown + count);
    return { kind: 'repeat', practice, round, line, gaps: Array.from({ length: count }, (_, i) => shown + i), locker };
  }
  // Flags fly on both sides of the hole: two whole rounds on one of them, and two flags at least on the other.
  const shortest = 2 * round + count + 2;
  const total = Math.max(shortest, Math.min(MOST_FLAGS, shown + count));
  for (let length = total; length <= MOST_FLAGS; length += 1) {
    const line = hoisted(unit, signs, length);
    const places: number[][] = [];
    for (let from = 2; from + count <= length - 2; from += 1) {
      const holed = line.map((sign, i) => (i >= from && i < from + count ? null : sign));
      const ways = waysToGoOn(holed);
      if (ways.length === 1 && ways[0] === line.join(' ')) places.push(Array.from({ length: count }, (_, i) => from + i));
    }
    if (places.length > 0) return { kind: 'repeat', practice, round, line, gaps: rng.pick(places), locker };
  }
  throw new Error(`No hole in ${practice.fact} has only one answer`);
}

function faultTask(practice: Practice, level: number, rng: Rng): FaultTask {
  const unit = roundOf(practice);
  const round = unit.length;
  const { signs, locker } = dress(unit, rng);
  const shortest = Math.max(8, 3 * round);
  const length = level < 3 ? shortest : rng.int(shortest, Math.min(MOST_FLAGS, shortest + 2));
  const truth = hoisted(unit, signs, length);
  for (let tries = 0; tries < 200; tries += 1) {
    const at = rng.int(0, length - 1);
    // Two whole rounds on one side of the fault at least.
    if (Math.max(at, length - 1 - at) < 2 * round) continue;
    const shown = [...truth];
    shown[at] = rng.pick(signs.filter((sign) => sign !== truth[at]));
    const ways = repairs(shown);
    if (ways.length === 1 && ways[0]!.at === at) return { kind: 'fault', practice, round, truth, shown, at, locker };
  }
  throw new Error(`No fault in ${practice.fact} has only one answer`);
}

interface Row {
  values: number[];
  hidden: [number, number];
}

const steps = (start: number, step: number, length: number): number[] => Array.from({ length }, (_, i) => start + step * i);

/** Three boards or four that are lit, and then the two dark ones. */
function goOn(start: number, step: number, rng: Rng, shown = rng.chance(0.25) ? 4 : 3): Row {
  return { values: steps(start, step, shown + 2), hidden: [shown, shown + 1] };
}

/** One dark board in the middle and one at the end. */
function holes(start: number, step: number, rng: Rng): Row {
  return { values: steps(start, step, 5), hidden: [rng.pick([1, 2]), 4] };
}

/** Counting in 2s, 5s or 10s. The names of the facts say how far it goes. */
function skip(step: 2 | 5 | 10, sort: string, level: number, rng: Rng): Row {
  if (sort === 'from-0') return goOn(rng.pick([0, step]), step, rng);
  /** Later it begins anywhere, as at 13, and not only where one usually begins. */
  const off = level >= 3 && rng.chance(0.5) ? rng.int(1, step - 1) : 0;
  if (step === 2) {
    if (sort === 'to-10') return goOn(rng.int(1, 4), 2, rng, 3);
    if (sort === 'to-20') return goOn(rng.int(5, 12), 2, rng, 3);
    if (sort === 'over-20') return goOn(rng.int(13, 52), 2, rng);
    if (sort === 'gap') return holes(rng.int(2, 40), 2, rng);
    return goOn(rng.int(12, 40), -2, rng);
  }
  if (step === 5) {
    if (sort === 'to-20') return goOn(5 * rng.int(1, 2), 5, rng, 3);
    if (sort === 'to-50') return goOn(5 * rng.int(3, 6), 5, rng, 3);
    if (sort === 'over-50') return goOn(5 * rng.int(7, 15) + off, 5, rng, 3);
    if (sort === 'gap') return holes(5 * rng.int(1, 12) + off, 5, rng);
    return goOn(5 * rng.int(8, 18) + off, -5, rng);
  }
  if (sort === 'to-50') return goOn(10 * rng.int(1, 2), 10, rng, 3);
  if (sort === 'to-100') return goOn(10 * rng.int(3, 5), 10, rng, 3);
  if (sort === 'gap') return holes(10 * rng.int(0, 5), 10, rng);
  if (sort === 'from-any') return goOn(10 * rng.int(0, 5) + rng.int(1, 9), 10, rng, 3);
  return goOn(10 * rng.int(6, 9) + off, -10, rng, 3);
}

/** Patterns where the step has to be found. */
function grow(sort: string, level: number, rng: Rng): Row {
  if (sort === 'by-3') return goOn(rng.int(1, 30), 3, rng, 3);
  if (sort === 'by-4') return goOn(rng.int(1, 30), 4, rng, 3);
  if (sort === 'down') return goOn(rng.int(30, 99), -rng.int(3, 6), rng, 3);
  if (sort === 'gap') return holes(rng.int(1, 30), rng.int(3, 9), rng);
  if (sort === 'step-grows') {
    // 1, 2, 4, 7: the step is one more each time, later two more.
    const [first, more] = [rng.int(1, 4), level >= 6 && rng.chance(0.5) ? 2 : 1];
    const values = [rng.int(1, 20)];
    for (let i = 0; i < 5; i += 1) values.push(values[i]! + first + more * i);
    return { values, hidden: [4, 5] };
  }
  if (sort === 'doubles') {
    // Doubled each time, or halved on the way down.
    if (rng.chance(0.25)) return { values: [96, 48, 24, 12, 6, 3], hidden: [4, 5] };
    const start = rng.int(1, 3);
    return { values: Array.from({ length: 6 }, (_, i) => start * 2 ** i), hidden: rng.chance(0.6) ? [4, 5] : [3, 5] };
  }
  // Two steps that take turns, as 2, 3, 6, 7, 10.
  const one = rng.int(1, 5);
  const other = 1 + ((one - 1 + rng.int(1, 4)) % 5);
  const values = [rng.int(1, 20)];
  for (let i = 0; i < 6; i += 1) values.push(values[i]! + (i % 2 === 0 ? one : other));
  return { values, hidden: [5, 6] };
}

/** The first two boards side by side that are both lit: the jump between them is written in the help. */
export function firstJump({ values, hidden }: Pick<NumberTask, 'values' | 'hidden'>): number {
  let from = 0;
  while (from + 1 < values.length && (hidden.includes(from) || hidden.includes(from + 1))) from += 1;
  return from;
}

/** Boards show whole numbers from 0, a dark board is never 0, and the jump in the help is not one of the answers. */
function usable(row: Row): boolean {
  const from = firstJump(row);
  const jump = Math.abs(row.values[from + 1]! - row.values[from]!);
  return row.values.every((n) => Number.isInteger(n) && n >= 0 && n <= MOST) && row.hidden.every((i) => row.values[i]! > 0 && row.values[i] !== jump);
}

const STEPS: Readonly<Partial<Record<SkillId, 2 | 5 | 10>>> = { skip2: 2, skip5: 5, skip10: 10 };

function numberTask(practice: Practice, level: number, rng: Rng): NumberTask {
  const sort = roundOf(practice);
  const step = STEPS[practice.skill];
  for (let tries = 0; tries < 200; tries += 1) {
    const row = step ? skip(step, sort, level, rng) : grow(sort, level, rng);
    if (usable(row)) return { kind: 'numbers', practice, ...row };
  }
  throw new Error(`No numbers fit ${practice.fact}`);
}

export function taskOf(practice: Practice, level: number, rng: Rng): Task {
  if (practice.skill === 'repeat') return repeatTask(practice, level, rng);
  return practice.skill === 'fault' ? faultTask(practice, level, rng) : numberTask(practice, level, rng);
}

/** What is seen of a task, to tell two of them apart. */
export function lookOf(task: Task): string {
  if (task.kind === 'numbers') return task.values.map((n, i) => (task.hidden.includes(i) ? '?' : n)).join(' ');
  return task.kind === 'fault' ? task.shown.join(' ') : task.line.map((sign, i) => (task.gaps.includes(i) ? '?' : sign)).join(' ');
}

/** The tasks of one level, of what suits the player now. None looks like the one before it, nor like `last`. */
export function tasksFor(
  choosePractice: (count: number, skills?: readonly SkillId[]) => Practice[],
  level: number,
  rng: Rng,
  count = TASKS_PER_LEVEL,
  last = '',
): Task[] {
  const tasks: Task[] = [];
  let before = last;
  for (const practice of choosePractice(count, SKILLS_USED)) {
    let task = taskOf(practice, level, rng);
    for (let tries = 0; tries < 20 && lookOf(task) === before; tries += 1) task = taskOf(practice, level, rng);
    before = lookOf(task);
    tasks.push(task);
  }
  return tasks;
}

/**
 * The chance that who only clicks is right at the second try, when the first was wrong, with `places` to fill and `choices`
 * for each. What was right stays, and what was wrong is seen, so there is one choice less for it. Each place is then right
 * after two tries 2 times in `choices`.
 */
export function secondTry(choices: number, places: number): number {
  const first = (1 / choices) ** places;
  return ((2 / choices) ** places - first) / (1 - first);
}

/** A window of one whole round that is in one line of the mast, in sight and right: the help puts a bracket round it. */
export function helpRound(task: RepeatTask | FaultTask): [from: number, to: number] {
  const size = task.kind === 'fault' ? task.shown.length : task.line.length;
  const clean = (from: number): boolean => {
    if (Math.floor(from / ROW) !== Math.floor((from + task.round - 1) / ROW)) return false;
    for (let i = from; i < from + task.round; i += 1) if (task.kind === 'fault' ? i === task.at : task.gaps.includes(i)) return false;
    return true;
  };
  // Where a round begins is best. Any so many flags side by side are one round too.
  for (let from = 0; from + task.round <= size; from += task.round) if (clean(from)) return [from, from + task.round - 1];
  let from = 0;
  while (from + task.round < size && !clean(from)) from += 1;
  return [from, from + task.round - 1];
}
