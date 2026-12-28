import { calculate, problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';

/** Doors in each level. */
export const VAULTS_PER_LEVEL = 3;

export const SKILLS_USED = [
  'plus20', 'minus20', 'doubles', 'plus100', 'minus100',
  'table2', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7',
] as const satisfies readonly SkillId[];

/** Dials are numbered from the left: 0 is A, 1 is B and 2 is C. */
export type Clue =
  | { kind: 'sum'; of: readonly number[]; is: number }
  | { kind: 'difference'; from: number; take: number; is: number }
  | { kind: 'product'; of: readonly [number, number]; is: number }
  | { kind: 'double'; small: number; large: number }
  | { kind: 'even' | 'odd'; dial: number }
  | { kind: 'larger'; dial: number; than: number }
  /** The first two dials read as one number. */
  | { kind: 'number'; a: number; b: number; sign: 'plus' | 'minus' };

export interface Vault {
  code: readonly number[];
  clues: readonly Clue[];
  /** What is practised by finding the code. */
  problems: readonly Problem[];
}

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
    case 'number': return at(0) * 10 + at(1) === calculate(clue.sign, clue.a, clue.b);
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
  switch (operation) {
    case 'plus':
      if (c > 20) return dials === 3 && c <= 99 ? { digits: [Math.floor(c / 10), c % 10], clue: { kind: 'number', a, b, sign: 'plus' } } : null;
      return put(a, b, { kind: 'sum', of: inOrder, is: c });
    case 'minus':
      if (a > 20) return dials === 3 && c >= 10 && c <= 99 ? { digits: [Math.floor(c / 10), c % 10], clue: { kind: 'number', a, b, sign: 'minus' } } : null;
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

/** What the player works out for a clue, or null when there is nothing to calculate. */
function problemIn(clue: Clue, code: readonly number[]): Problem | null {
  const at = (dial: number): number => code[dial]!;
  switch (clue.kind) {
    case 'sum': {
      const last = at(clue.of.at(-1)!);
      return problemOf('plus', clue.is - last, last);
    }
    case 'difference': return problemOf('minus', at(clue.from), at(clue.take));
    case 'double': return problemOf('plus', at(clue.small), at(clue.small));
    default: return null;
  }
}

function tryVault(problem: Problem, level: number, rng: Rng): Vault | null {
  const dials = level <= 3 ? 2 : 3;
  const start = fromProblem(problem, dials, rng);
  if (!start) return null;
  const code = Array.from({ length: dials }, (_, i) => start.digits[i] ?? rng.int(1, 9));
  const most = Math.max(problem.a, problem.b, problem.c) > 20 || problem.operation === 'times' ? 27 : 20;

  // Clues are added while they rule something out, until one code is left.
  const clues: Clue[] = [start.clue];
  let left = codesFor(clues, dials);
  for (const clue of rng.shuffle(trueClues(code, level, most))) {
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
export function vaultFor(problem: Problem, level: number, rng: Rng): Vault | null {
  if (!fromProblem(problem, level <= 3 ? 2 : 3, rng)) return null;
  for (let tries = 0; tries < 60; tries += 1) {
    const vault = tryVault(problem, level, rng);
    if (vault) return vault;
  }
  return null;
}

/** The doors of a level. `choose` gives problems that suit the player. */
export function vaultsFor(choose: (count: number) => readonly Problem[], level: number, rng: Rng, count = VAULTS_PER_LEVEL): Vault[] {
  const vaults: Vault[] = [];
  const seen = new Set<string>();
  const add = (problem: Problem) => {
    const vault = vaults.length < count ? vaultFor(problem, level, rng) : null;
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
