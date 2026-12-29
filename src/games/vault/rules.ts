import { calculate, problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';
import { isOpen } from '../open';
import type { Choose } from '../open';

/** Doors in each level. */
export const VAULTS_PER_LEVEL = 3;

const TABLES = ['table2', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7'] as const satisfies readonly SkillId[];
export const SKILLS_USED = ['plus20', 'minus20', 'doubles', 'plus100', 'minus100', ...TABLES, 'plus1000', 'minus1000'] as const satisfies readonly SkillId[];

/** Dials are numbered from the left: 0 is A, 1 is B and 2 is C. */
export type Clue =
  | { kind: 'sum'; of: readonly number[]; is: number }
  | { kind: 'difference'; from: number; take: number; is: number }
  | { kind: 'product'; of: readonly [number, number]; is: number }
  | { kind: 'double'; small: number; large: number }
  | { kind: 'even' | 'odd'; dial: number }
  | { kind: 'larger'; dial: number; than: number }
  /** Dials beside each other, read as one number. */
  | { kind: 'number'; of: readonly number[]; a: number; b: number; sign: 'plus' | 'minus' };

/** What the player has open, for the clues that are filled in. */
export interface Open {
  hundred: boolean;
  tables: readonly number[];
}
const NOTHING: Open = { hundred: false, tables: [] };

export interface Vault {
  code: readonly number[];
  clues: readonly Clue[];
  /** What is practised by finding the code. */
  problems: readonly Problem[];
}

/** The number that some dials show together. */
export const readAs = (dials: readonly number[], code: readonly number[]): number => dials.reduce((number, dial) => number * 10 + code[dial]!, 0);

export function isMet(clue: Clue, code: readonly number[]): boolean {
  const at = (dial: number): number => code[dial]!;
  switch (clue.kind) {
    case 'sum': return clue.of.reduce((total, dial) => total + at(dial), 0) === clue.is;
    case 'difference': return at(clue.from) - at(clue.take) === clue.is;
    case 'product': return at(clue.of[0]) * at(clue.of[1]) === clue.is;
    case 'double': return at(clue.large) === 2 * at(clue.small);
    case 'even': return at(clue.dial) % 2 === 0;
    case 'odd': return at(clue.dial) % 2 === 1;
    case 'larger': return at(clue.dial) > at(clue.than);
    case 'number': return readAs(clue.of, code) === calculate(clue.sign, clue.a, clue.b);
  }
}

const everyCode = (dials: number): readonly (readonly number[])[] =>
  Array.from({ length: 10 ** dials }, (_, n) => [...String(n).padStart(dials, '0')].map(Number));
/** Made once: they are gone through many times for every door. */
const CODES: Readonly<Record<number, readonly (readonly number[])[]>> = { 2: everyCode(2), 3: everyCode(3) };

/** Every code that meets all the clues. */
export const codesFor = (clues: readonly Clue[], dials: number): (readonly number[])[] =>
  CODES[dials]!.filter((code) => clues.every((clue) => isMet(clue, code)));

const isSum = (clue: Clue): boolean => clue.kind !== 'even' && clue.kind !== 'odd' && clue.kind !== 'larger';

/** The first clue and the digits it needs, from a problem that suits the player. Null when it does not fit on the dials. */
function fromProblem({ operation, a, b, c }: Problem, dials: number, rng: Rng): { digits: number[]; clue: Clue } | null {
  const [x, y] = rng.shuffle(Array.from({ length: dials }, (_, i) => i)) as [number, number];
  const put = (p: number, q: number, clue: Clue) => {
    if (p > 9 || q > 9) return null;
    const digits: number[] = [];
    digits[x] = p;
    digits[y] = q;
    return { digits, clue };
  };
  const inOrder: [number, number] = x < y ? [x, y] : [y, x];
  const read = (sign: 'plus' | 'minus') => {
    if (dials < 3 || c < 10 || c > 999) return null;
    const of = c > 99 ? [0, 1, 2] : [0, 1];
    return { digits: [...String(c)].map(Number), clue: { kind: 'number', of, a, b, sign } as const };
  };
  switch (operation) {
    case 'plus':
      if (c > 20) return read('plus');
      return put(a, b, { kind: 'sum', of: inOrder, is: c });
    case 'minus':
      if (a > 20) return read('minus');
      // 9 − 4 = 5 is a difference on the dials. 14 − 6 = 8 is the sum of the two dials that is known.
      return a <= 9 ? put(a, b, { kind: 'difference', from: x, take: y, is: c }) : put(b, c, { kind: 'sum', of: inOrder, is: a });
    case 'times': return put(a, b, { kind: 'product', of: inOrder, is: c });
    case 'double': return put(a, c, { kind: 'double', small: x, large: y });
    default: return null;
  }
}

/** Everything that is true about a code and can be said with these numbers. */
function trueClues(code: readonly number[], level: number, most: number): Clue[] {
  const clues: Clue[] = [];
  code.forEach((digit, i) => {
    clues.push({ kind: digit % 2 ? 'odd' : 'even', dial: i });
    code.forEach((other, j) => {
      if (i === j) return;
      if (digit > other) {
        clues.push({ kind: 'larger', dial: i, than: j }, { kind: 'difference', from: i, take: j, is: digit - other });
        if (level >= 2 && other > 0 && digit === 2 * other) clues.push({ kind: 'double', small: j, large: i });
      }
      if (i < j) clues.push({ kind: 'sum', of: [i, j], is: digit + other });
    });
  });
  const total = code.reduce((sum, digit) => sum + digit, 0);
  if (code.length === 3 && total <= most) clues.push({ kind: 'sum', of: [0, 1, 2], is: total });
  return clues;
}

/** The last two dials as a sum with numbers to 100. */
function numberClue(code: readonly number[], rng: Rng): Clue {
  const of = [1, 2];
  const is = readAs(of, code);
  if (is >= 30 && rng.chance(0.5)) {
    const a = rng.int(11, is - 11);
    return { kind: 'number', of, a, b: is - a, sign: 'plus' };
  }
  const b = rng.int(1, 100 - is);
  return { kind: 'number', of, a: is + b, b, sign: 'minus' };
}

/** Clues at the level of a player who has larger numbers or tables open. */
function largerClues(code: readonly number[], { hundred, tables }: Open, rng: Rng): Clue[] {
  const clues: Clue[] = hundred && code.length === 3 ? [numberClue(code, rng)] : [];
  code.forEach((a, i) => code.forEach((b, j) => {
    if (i < j && a > 1 && b > 1 && (tables.includes(a) || tables.includes(b))) clues.push({ kind: 'product', of: [i, j], is: a * b });
  }));
  return clues;
}

/**
 * What helps with a clue, from what the dials show now: how far it is from one
 * digit to the sum, or equal groups. Null when there is nothing to calculate.
 */
export function helpWith(clue: Clue, code: readonly number[]): Problem | null {
  const at = (dial: number): number => code[dial]!;
  switch (clue.kind) {
    case 'sum': {
      const first = Math.min(clue.is, at(clue.of[0]!));
      return problemOf('plus', first, clue.is - first, 'b');
    }
    case 'difference': {
      const small = Math.min(9 - clue.is, at(clue.take));
      return problemOf('plus', small, clue.is);
    }
    case 'double': return problemOf('plus', Math.max(1, Math.min(4, at(clue.small))), Math.max(1, Math.min(4, at(clue.small))));
    case 'product': {
      // Rows as long as a digit that goes up, the one on the dial if it does.
      const long = [at(clue.of[0]), 2, 3, 4, 5, 6, 7, 8, 9, 1].find((n) => n > 0 && clue.is % n === 0 && clue.is / n <= 9)!;
      return problemOf('times', clue.is / long, long);
    }
    case 'number': return problemOf(clue.sign, clue.a, clue.b);
    default: return null;
  }
}

/** What the player works out for a clue, or null when there is nothing to calculate. */
function problemIn(clue: Clue, code: readonly number[]): Problem | null {
  const at = (dial: number): number => code[dial]!;
  switch (clue.kind) {
    case 'sum': {
      const last = at(clue.of.at(-1)!);
      return problemOf('plus', clue.is - last, last);
    }
    case 'difference': return problemOf('minus', at(clue.from), at(clue.take));
    case 'double': return problemOf('double', at(clue.small), 2);
    case 'product': return problemOf('times', at(clue.of[0]), at(clue.of[1]));
    case 'number': return problemOf(clue.sign, clue.a, clue.b);
    default: return null;
  }
}

/** Two dials to begin with, but there is no room for large numbers on them. */
const dialsFor = (problem: Problem, level: number): number => (level <= 3 && Math.max(problem.a, problem.c) <= 20 ? 2 : problem.operation === 'times' && level <= 3 ? 2 : 3);

function tryVault(problem: Problem, level: number, rng: Rng, open: Open): Vault | null {
  const dials = dialsFor(problem, level);
  const start = fromProblem(problem, dials, rng);
  if (!start) return null;
  // Three dials that are one number: that is the whole door.
  if (start.clue.kind === 'number' && start.clue.of.length === dials) return { code: start.digits, clues: [start.clue], problems: [problem] };
  const code = Array.from({ length: dials }, (_, i) => start.digits[i] ?? rng.int(1, 9));
  const most = Math.max(problem.a, problem.b, problem.c) > 20 || problem.operation === 'times' ? 27 : 20;

  // Clues are added while they rule something out, until one code is left.
  const clues: Clue[] = [start.clue];
  let left = codesFor(clues, dials);
  const larger = largerClues(code, open, rng);
  const small = trueClues(code, level, most);
  // Where larger numbers are open, sums within 20 come only when the others are not enough.
  const inTurn = larger.length === 0 ? rng.shuffle(small) : [...rng.shuffle([...larger, ...small.filter((clue) => !isSum(clue))]), ...rng.shuffle(small.filter(isSum))];
  for (const clue of inTurn) {
    if (left.length === 1) break;
    const fewer = left.filter((other) => isMet(clue, other));
    if (fewer.length === left.length) continue;
    clues.push(clue);
    left = fewer;
  }
  if (left.length !== 1) return null;
  // Then those that turned out not to be needed go out again. The first one stays: it is the task.
  for (const clue of clues.slice(1)) {
    const without = clues.filter((other) => other !== clue);
    if (codesFor(without, dials).length === 1) clues.splice(clues.indexOf(clue), 1);
  }
  const sums = clues.filter(isSum).length;
  if (clues.length < 2 || clues.length > dials + 1 || sums > dials || sums < dials - 1) return null;
  const others = clues.slice(1).map((clue) => problemIn(clue, code)).filter((made) => made !== null);
  return { code, clues: rng.shuffle(clues), problems: [problem, ...others] };
}

/** A door for a problem. Exactly one code opens it. */
export function vaultFor(problem: Problem, level: number, rng: Rng, open = NOTHING): Vault | null {
  if (!fromProblem(problem, dialsFor(problem, level), rng)) return null;
  for (let tries = 0; tries < 60; tries += 1) {
    const vault = tryVault(problem, level, rng, open);
    if (vault) return vault;
  }
  return null;
}

/** The doors of a level. `choose` gives problems that suit the player. */
export function vaultsFor(choose: Choose, level: number, rng: Rng, count = VAULTS_PER_LEVEL): Vault[] {
  const vaults: Vault[] = [];
  const open: Open = { hundred: isOpen(choose, 'minus100'), tables: TABLES.filter((id) => isOpen(choose, id)).map((id) => Number(id.slice('table'.length))) };
  const seen = new Set<string>();
  const add = (problem: Problem) => {
    const vault = vaults.length < count ? vaultFor(problem, level, rng, open) : null;
    if (!vault || seen.has(vault.code.join())) return;
    seen.add(vault.code.join());
    vaults.push(vault);
  };
  for (let tries = 0; tries < 10 && vaults.length < count; tries += 1) choose(count).forEach(add);
  while (vaults.length < count) add(problemOf('plus', rng.int(2, 9), rng.int(2, 9)));
  return vaults;
}

/** Which clues a try meets. The door opens when it is all of them. */
export const check = ({ clues }: Vault, code: readonly number[]): boolean[] => clues.map((clue) => isMet(clue, code));
