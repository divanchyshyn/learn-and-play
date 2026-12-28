import type { Problem } from './problem';

/** A picture that helps without giving the answer. `src/ui/MathsHint.tsx` draws it. */
export type Hint =
  /** Steps on a number line. A missing number is shown as null. */
  | { kind: 'line'; min: number; max: number; from: number; to: number }
  /** Hundreds, tens and ones to put together, or to take away from. */
  | { kind: 'blocks'; numbers: readonly number[]; sign: '+' | '−' }
  /** Equal rows, for tables and division. */
  | { kind: 'rows'; rows: number; columns: number };

const down = (n: number, step: number): number => Math.floor(n / step) * step;
const up = (n: number, step: number): number => Math.ceil(n / step) * step;

export function hintFor(problem: Problem): Hint {
  const { operation, a, b, c } = problem;
  switch (operation) {
    case 'times':
      return { kind: 'rows', rows: a, columns: b };
    case 'divide':
      return { kind: 'rows', rows: b, columns: c };
    case 'double':
      return a <= 10 ? { kind: 'rows', rows: 2, columns: a } : { kind: 'blocks', numbers: [a, a], sign: '+' };
    case 'halve':
      return c <= 10 ? { kind: 'rows', rows: 2, columns: c } : { kind: 'blocks', numbers: [a], sign: '+' };
    case 'round':
      return { kind: 'line', min: down(a, b), max: up(a, b), from: a, to: a };
    default: {
      const minus = operation === 'minus' || operation === 'estimate-minus';
      const most = Math.max(a, c);
      if (most > 20 && problem.missing === 'c') return { kind: 'blocks', numbers: [a, b], sign: minus ? '−' : '+' };
      const step = most <= 20 ? 10 : most <= 100 ? 10 : 100;
      const low = most <= 20 ? 0 : down(Math.min(a, c), step);
      return { kind: 'line', min: low, max: Math.max(up(most, step), low + step), from: a, to: c };
    }
  }
}
