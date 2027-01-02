import { calculate, problemOf } from '../../maths';
import type { Problem, Rng, SkillId } from '../../maths';
import { isOpen } from '../open';
import type { Choose } from '../open';

/** Doors in each level. */
export const VAULTS_PER_LEVEL = 3;
/** Tries at each door. The lamps are part of the puzzle, so there are three. */
export const TRIES = 3;

const TABLES = ['table2', 'table5', 'table3', 'table4', 'table6', 'table8', 'table9', 'table7'] as const satisfies readonly SkillId[];
export const SKILLS_USED = ['plus20', 'minus20', 'doubles', 'plus100', 'minus100', ...TABLES, 'plus1000', 'minus1000'] as const satisfies readonly SkillId[];

/** A sum that is to be worked out in a clue. `double` has no `b`. */
export interface Sum {
  a: number;
  b: number;
  sign: 'plus' | 'minus' | 'double';
}

/** Dials are numbered from the left: 0 is A, 1 is B and 2 is C. "The number" is what all the dials show together. */
export type Clue =
  /** About the digits. */
  | { kind: 'sum'; of: readonly number[]; is: number }
  | { kind: 'difference'; from: number; take: number; is: number }
  | { kind: 'product'; of: readonly [number, number]; is: number }
  | { kind: 'double'; small: number; large: number }
  | { kind: 'even' | 'odd'; dial: number }
  | { kind: 'larger'; dial: number; than: number }
  /** About the number. */
  | { kind: 'parity'; even: boolean }
  | { kind: 'between'; low: number; high: number }
  | { kind: 'closer'; to: number; than: number }
  /** The tens and the ones: one of them is `by` more than the other. */
  | { kind: 'places'; more: 'tens' | 'ones'; by: number }
  | ({ kind: 'above' | 'below' } & Sum)
  /** The last two dials read as one number are the answer. */
  | ({ kind: 'answer'; of: readonly number[] } & Sum);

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
export const readAs = (dials: readonly number[], code: readonly number[]): number => {
  let number = 0;
  for (let i = 0; i < dials.length; i += 1) number = number * 10 + code[dials[i]!]!;
  return number;
};

export const valueOf = ({ a, b, sign }: Sum): number => (sign === 'double' ? 2 * a : calculate(sign, a, b));

const numberOf = (code: readonly number[]): number => {
  let number = 0;
  for (let i = 0; i < code.length; i += 1) number = number * 10 + code[i]!;
  return number;
};

export function isMet(clue: Clue, code: readonly number[]): boolean {
  switch (clue.kind) {
    case 'sum': {
      let total = 0;
      for (let i = 0; i < clue.of.length; i += 1) total += code[clue.of[i]!]!;
      return total === clue.is;
    }
    case 'difference': return code[clue.from]! - code[clue.take]! === clue.is;
    case 'product': return code[clue.of[0]]! * code[clue.of[1]]! === clue.is;
    case 'double': return code[clue.large] === 2 * code[clue.small]!;
    case 'even': return code[clue.dial]! % 2 === 0;
    case 'odd': return code[clue.dial]! % 2 === 1;
    case 'larger': return code[clue.dial]! > code[clue.than]!;
    case 'parity': return (code[code.length - 1]! % 2 === 0) === clue.even;
    case 'between': {
      const n = numberOf(code);
      return n > clue.low && n < clue.high;
    }
    case 'closer': {
      const n = numberOf(code);
      return Math.abs(n - clue.to) < Math.abs(n - clue.than);
    }
    case 'places': {
      const tens = code[code.length - 2]!;
      const ones = code[code.length - 1]!;
      return (clue.more === 'tens' ? tens - ones : ones - tens) === clue.by;
    }
    case 'above': return numberOf(code) > valueOf(clue);
    case 'below': return numberOf(code) < valueOf(clue);
    case 'answer': return readAs(clue.of, code) === valueOf(clue);
  }
}

const everyCode = (dials: number): readonly (readonly number[])[] =>
  Array.from({ length: 10 ** dials }, (_, n) => [...String(n).padStart(dials, '0')].map(Number));
/** Made once: they are gone through many times for every door. */
const CODES: Readonly<Record<number, readonly (readonly number[])[]>> = { 2: everyCode(2), 3: everyCode(3) };
export const allCodes = (dials: number): readonly (readonly number[])[] => CODES[dials]!;

const meeting = (codes: readonly (readonly number[])[], clue: Clue): (readonly number[])[] => {
  const left: (readonly number[])[] = [];
  for (let i = 0; i < codes.length; i += 1) if (isMet(clue, codes[i]!)) left.push(codes[i]!);
  return left;
};

/** Every code that meets all the clues. */
export const codesFor = (clues: readonly Clue[], dials: number): (readonly number[])[] =>
  clues.reduce<(readonly number[])[]>(meeting, [...allCodes(dials)]);

/** What the player works out for a clue, or null when there is nothing to calculate. */
export function problemIn(clue: Clue, code: readonly number[]): Problem | null {
  switch (clue.kind) {
    case 'sum': {
      const last = code[clue.of.at(-1)!]!;
      return problemOf('plus', clue.is - last, last);
    }
    case 'difference': return problemOf('minus', code[clue.from]!, code[clue.take]!);
    case 'double': return problemOf('double', code[clue.small]!, 2);
    case 'product': return problemOf('times', code[clue.of[0]]!, code[clue.of[1]]!);
    case 'above':
    case 'below':
    case 'answer':
      return clue.sign === 'double' ? problemOf('double', clue.a, 2) : problemOf(clue.sign, clue.a, clue.b);
    default: return null;
  }
}

/** Clues that can be drawn as what they leave over, without working out a sum. */
export const isDrawable = (clue: Clue): boolean =>
  clue.kind !== 'above' && clue.kind !== 'below' && clue.kind !== 'answer' && !(clue.kind === 'sum' && clue.of.length > 2);

/** The first levels have two dials and few, plain clues. */
const stepOf = (level: number): 'first' | 'middle' | 'late' => (level <= 3 ? 'first' : level <= 9 ? 'middle' : 'late');

/** Two dials hold numbers to 100. Larger ones need three, and so do the late levels. */
export const dialsFor = (problem: Problem, level: number): number =>
  stepOf(level) === 'late' || Math.max(problem.a, problem.b, problem.c) > 100 ? 3 : 2;

const sumClue = (kind: 'above' | 'below', a: number, b: number, sign: Sum['sign']): Clue => ({ kind, a, b, sign });

/** The first clue, from a problem that suits the player, and a code it is true for. Null when it does not fit. */
function fromProblem({ operation, a, b, c }: Problem, dials: number, rng: Rng): { code: number[]; clue: Clue } | null {
  const any = (): number[] => Array.from({ length: dials }, () => rng.int(0, 9));
  const onDials = (p: number, q: number, clue: (x: number, y: number) => Clue): { code: number[]; clue: Clue } | null => {
    if (p > 9 || q > 9 || p < 0 || q < 0) return null;
    const [x, y] = rng.shuffle(Array.from({ length: dials }, (_, i) => i)) as [number, number];
    const code = any();
    code[x] = p;
    code[y] = q;
    return { code, clue: clue(x, y) };
  };
  const inOrder = (x: number, y: number): [number, number] => (x < y ? [x, y] : [y, x]);
  /** A code just above or below what the sum gives. */
  const beside = (sum: Sum): { code: number[]; clue: Clue } | null => {
    const value = valueOf(sum);
    if (dials === 3 && value < 100 && value >= 10) {
      // On three dials the last two can be the answer itself.
      const code = [rng.int(1, 9), Math.floor(value / 10), value % 10];
      return { code, clue: { kind: 'answer', of: [1, 2], ...sum } };
    }
    const [least, most] = dials === 2 ? [10, 99] : [100, 999];
    const reach = dials === 2 ? 15 : 60;
    const above = rng.chance(0.5);
    const low = Math.max(least, above ? value + 1 : value - reach);
    const high = Math.min(most, above ? value + reach : value - 1);
    if (low > high) return null;
    return { code: [...String(rng.int(low, high))].map(Number), clue: sumClue(above ? 'above' : 'below', sum.a, sum.b, sum.sign) };
  };
  switch (operation) {
    case 'plus':
      if (c <= 18 && a <= 9 && b <= 9 && a >= 1 && b >= 1) return onDials(a, b, (x, y) => ({ kind: 'sum', of: inOrder(x, y), is: c }));
      return beside({ a, b, sign: 'plus' });
    case 'minus':
      // 9 − 4 = 5 is a difference on the dials. 14 − 6 = 8 is the sum of the two dials that is known.
      if (a <= 9) return onDials(a, b, (x, y) => ({ kind: 'difference', from: x, take: y, is: c }));
      if (a <= 20 && b >= 1 && b <= 9 && c >= 1 && c <= 9) return onDials(b, c, (x, y) => ({ kind: 'sum', of: inOrder(x, y), is: a }));
      return beside({ a, b, sign: 'minus' });
    case 'times':
      if (a < 2 || b < 2) return null;
      return onDials(a, b, (x, y) => ({ kind: 'product', of: inOrder(x, y), is: c }));
    case 'double':
      if (c <= 9) return onDials(a, c, (x, y) => ({ kind: 'double', small: x, large: y }));
      return beside({ a, b: 2, sign: 'double' });
    default: return null;
  }
}

/** A sum with numbers to 100 that gives `value`. */
function sumFor(value: number, rng: Rng): Sum {
  if (value >= 30 && rng.chance(0.5)) {
    const a = rng.int(11, value - 11);
    return { a, b: value - a, sign: 'plus' };
  }
  const b = rng.int(11, Math.max(11, 100 - value));
  return { a: value + b, b, sign: 'minus' };
}

/** Clues about the number that are true for this one. */
function numberClues(code: readonly number[], step: ReturnType<typeof stepOf>, rng: Rng): Clue[] {
  const n = numberOf(code);
  const unit = code.length === 2 ? 10 : 100;
  const most = unit * 10;
  const clues: Clue[] = [{ kind: 'parity', even: n % 2 === 0 }];
  if (n % unit !== 0) {
    const low = n - (n % unit);
    clues.push({ kind: 'between', low, high: low + unit });
    const wide = rng.int(1, 2) * unit;
    const from = Math.max(0, low - wide);
    clues.push({ kind: 'between', low: from, high: Math.min(most, low + unit + (low - wide < 0 ? wide : 0)) });
  }
  const tens = code[code.length - 2]!;
  const ones = code[code.length - 1]!;
  if (tens !== ones && Math.abs(tens - ones) <= 4) clues.push({ kind: 'places', more: tens > ones ? 'tens' : 'ones', by: Math.abs(tens - ones) });
  if (step === 'first') return clues;
  for (let i = 0; i < 3; i += 1) {
    const to = rng.int(0, 10) * unit;
    const than = rng.int(0, 10) * unit;
    if (Math.abs(to - than) >= 2 * unit && Math.abs(n - to) < Math.abs(n - than)) clues.push({ kind: 'closer', to, than });
  }
  return clues;
}

/** Everything that is true about the digits and can be said with these numbers. */
function digitClues(code: readonly number[], step: ReturnType<typeof stepOf>, { tables }: Open): Clue[] {
  const clues: Clue[] = [];
  code.forEach((a, i) => {
    if (step !== 'first') clues.push({ kind: a % 2 ? 'odd' : 'even', dial: i });
    code.forEach((b, j) => {
      if (i === j) return;
      if (a > b && b > 0) {
        clues.push({ kind: 'difference', from: i, take: j, is: a - b });
        if (step !== 'first') {
          clues.push({ kind: 'larger', dial: i, than: j });
          if (a === 2 * b) clues.push({ kind: 'double', small: j, large: i });
        }
      }
      if (i > j) return;
      if (a > 0 && b > 0) clues.push({ kind: 'sum', of: [i, j], is: a + b });
      if (step !== 'first' && a > 1 && b > 1 && (tables.includes(a) || tables.includes(b))) clues.push({ kind: 'product', of: [i, j], is: a * b });
    });
  });
  const total = code.reduce((sum, digit) => sum + digit, 0);
  if (code.length === 3 && code[2]! > 0 && total > code[2]! && total <= 20) clues.push({ kind: 'sum', of: [0, 1, 2], is: total });
  return clues;
}

/** Larger or smaller than a sum, where numbers to 100 are open. */
function sumClues(code: readonly number[], rng: Rng): Clue[] {
  const n = numberOf(code);
  if (code.length !== 2 || n < 10) return [];
  const below = rng.int(20, 80);
  if (below === n) return [];
  const sum = sumFor(below, rng);
  return [sumClue(n > below ? 'above' : 'below', sum.a, sum.b, sum.sign)];
}

const MOST_CLUES: Readonly<Record<ReturnType<typeof stepOf>, number>> = { first: 3, middle: 3, late: 4 };
/** The game shows the way through the clues with a list of what is left, which must fit on the board. */
export const MOST_LISTED = 40;

function tryVault(problem: Problem, level: number, rng: Rng, open: Open): Vault | null {
  const dials = dialsFor(problem, level);
  const step = stepOf(level);
  const start = fromProblem(problem, dials, rng);
  if (!start) return null;
  const { code } = start;
  // The number on the dials does not begin with a nought.
  if (code[0] === 0) return null;

  // Clues are added while they rule something out, until one code is left.
  const clues: Clue[] = [start.clue];
  let left = meeting(allCodes(dials), start.clue);
  const sums = open.hundred && step !== 'first' ? sumClues(code, rng) : [];
  const about = numberClues(code, step, rng);
  const digits = digitClues(code, step, open);
  // Where larger numbers are open, sums within 20 come only when the others are not enough.
  const large = open.hundred || open.tables.length > 0;
  const small = (clue: Clue): boolean => clue.kind === 'sum' || clue.kind === 'difference';
  // A door has something to work out beside its task, when there is such a clue.
  const workedOut = [...sums, ...digits.filter((clue) => clue.kind === 'product' || (!large && small(clue)))];
  const first = workedOut.length > 0 ? [rng.pick(workedOut)] : [];
  const pool = [
    ...first,
    ...(large
      ? [...rng.shuffle([...about, ...sums, ...digits.filter((clue) => !small(clue))]), ...rng.shuffle(digits.filter(small))]
      : rng.shuffle([...about, ...digits])),
  ];
  for (const clue of pool) {
    if (left.length === 1) break;
    const fewer = meeting(left, clue);
    if (fewer.length === left.length) continue;
    clues.push(clue);
    left = fewer;
  }
  if (left.length !== 1) return null;
  // Then those that turned out not to be needed go out again. The first one stays: it is the task.
  for (let i = clues.length - 1; i > 0; i -= 1) {
    const without = clues.filter((_, j) => j !== i);
    if (codesFor(without, dials).length === 1) clues.splice(i, 1);
  }
  if (clues.length < 2 || clues.length > MOST_CLUES[step] || !clues.some(isDrawable)) return null;
  // No clue says it all by itself: every one of them leaves something to find.
  if (clues.some((clue) => meeting(allCodes(dials), clue).length < 2)) return null;
  // Two of the clues together leave few enough to be listed.
  if (dials === 3 && !walk({ code, clues, problems: [] }).some(({ left: rest }, i) => i === 1 && rest.length <= MOST_LISTED)) return null;
  const others = clues.slice(1).map((clue) => problemIn(clue, code)).filter((made) => made !== null);
  return { code, clues: rng.shuffle(clues), problems: [problem, ...others] };
}

/** A door for a problem. Exactly one code opens it. */
export function vaultFor(problem: Problem, level: number, rng: Rng, open = NOTHING): Vault | null {
  if (!fromProblem(problem, dialsFor(problem, level), createProbe(rng))) return null;
  const step = stepOf(level);
  let spare: Vault | null = null;
  for (let tries = 0; tries < 80; tries += 1) {
    const vault = tryVault(problem, level, rng, open);
    if (!vault) continue;
    // The very first doors have two clues, when there are such.
    if (step !== 'first' || vault.clues.length === 2) return vault;
    spare ??= vault;
    if (tries > 40) break;
  }
  return spare;
}

/** The same chances without using them up, to see whether a problem fits at all. */
const createProbe = (rng: Rng): Rng => ({ ...rng, next: () => 0.5, int: (min) => min, chance: () => true, shuffle: (items) => [...items] });

/** The doors of a level. `choose` gives problems that suit the player. `last` is the code of the door before. */
export function vaultsFor(choose: Choose, level: number, rng: Rng, count = VAULTS_PER_LEVEL, last = ''): Vault[] {
  const vaults: Vault[] = [];
  const open: Open = { hundred: isOpen(choose, 'minus100'), tables: TABLES.filter((id) => isOpen(choose, id)).map((id) => Number(id.slice('table'.length))) };
  const seen = new Set<string>([last]);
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

export interface Crossed {
  /** The clue that is used now. */
  clue: number;
  /** What is still possible after it. */
  left: readonly (readonly number[])[];
}

/** The way through the clues, one by one, until one code is left. The one that crosses out the most comes first. */
export function walk({ code, clues }: Vault): Crossed[] {
  let left: readonly (readonly number[])[] = allCodes(code.length);
  const rest = clues.map((_, i) => i);
  const steps: Crossed[] = [];
  while (left.length > 1 && rest.length > 0) {
    let best = 0;
    let fewest: (readonly number[])[] | null = null;
    for (let i = 0; i < rest.length; i += 1) {
      const after = meeting(left, clues[rest[i]!]!);
      if (!fewest || after.length < fewest.length) {
        fewest = after;
        best = i;
      }
    }
    left = fewest!;
    steps.push({ clue: rest[best]!, left });
    rest.splice(best, 1);
  }
  return steps;
}

/** The dials a clue says something about, on a board where it can be seen. Null when it is about the whole number. */
export function dialsOf(clue: Clue, dials: number): readonly number[] | null {
  switch (clue.kind) {
    case 'sum': return clue.of;
    case 'difference': return [clue.from, clue.take];
    case 'product': return clue.of;
    case 'double': return [clue.small, clue.large];
    case 'even':
    case 'odd': return [clue.dial];
    case 'larger': return [clue.dial, clue.than];
    case 'parity': return [dials - 1];
    case 'places': return [dials - 2, dials - 1];
    default: return null;
  }
}

/**
 * The clue the help draws: one that the last try did not meet, if there is such, and of those the one that leaves the fewest over
 * without leaving only one.
 */
export function helpClue({ code, clues }: Vault, tried: readonly number[]): number {
  let best = -1;
  let score = Infinity;
  clues.forEach((clue, i) => {
    if (!isDrawable(clue)) return;
    const now = meeting(allCodes(code.length), clue).length + (isMet(clue, tried) ? 10_000 : 0);
    if (now < score) {
      score = now;
      best = i;
    }
  });
  return best;
}
