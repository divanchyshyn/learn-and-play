import { isRight } from '../maths';
import type { Problem } from '../maths';

/**
 * A picture of how a task is thought out, as plain data: every stroke and every number that is written. So a test can go
 * through all of them and prove that the help never holds the answer.
 *
 * All pictures have the same size, `WIDE` × `HIGH`, so that the controls stand still when one comes.
 */
export const WIDE = 340;
export const HIGH = 100;

/** Blue is what the task gives, brown what comes to it or goes from it. `ink` is the print itself. */
export type Tone = 'first' | 'second' | 'ink';
/**
 * `full`: is there. `open`: a place for what is still to come. `gone`: has been taken away. `marked`: is there, and is to be
 * taken away next. So nothing is told by colour alone.
 */
export type Look = 'full' | 'open' | 'gone' | 'marked';

export type Mark =
  | { kind: 'dot'; x: number; y: number; r: number; tone: Tone; look: Look }
  | { kind: 'box'; x: number; y: number; w: number; h: number; tone: Tone; look: Look }
  | { kind: 'line'; x: number; y: number; toX: number; toY: number; heavy?: boolean }
  | { kind: 'jump'; x: number; toX: number; y: number; high: number; look: 'full' | 'open' }
  | { kind: 'text'; x: number; y: number; text: string; tone: Tone; side?: 'start' | 'middle' | 'end' };

/** One moment of the picture. A step of `show` adds to what the steps before it have drawn. */
export interface Step {
  marks: readonly Mark[];
  /** What is written under the picture, such as `8 + 2 = 10`. */
  line: string;
}

export interface Lesson {
  /** What is known already, and the last step left to the player. `says` is the same for the voice and for a screen reader. */
  help: Step & { says: string };
  /** All of it, step by step. The last line is the whole equation. */
  show: { steps: readonly Step[]; says: string };
}

export const dot = (x: number, y: number, r: number, tone: Tone, look: Look = 'full'): Mark => ({ kind: 'dot', x, y, r, tone, look });
export const box = (x: number, y: number, w: number, h: number, tone: Tone, look: Look = 'full'): Mark => ({ kind: 'box', x, y, w, h, tone, look });
export const line = (x: number, y: number, toX: number, toY: number, heavy = false): Mark => ({ kind: 'line', x, y, toX, toY, heavy });
export const text = (x: number, y: number, words: string | number, tone: Tone = 'ink', side: 'start' | 'middle' | 'end' = 'middle'): Mark =>
  ({ kind: 'text', x, y, text: String(words), tone, side });

export const range = (from: number, to: number): number[] => Array.from({ length: Math.max(0, to - from) }, (_, i) => from + i);

const numbersIn = (words: string): number[] => (words.match(/\d+/g) ?? []).map(Number);

/** The numbers the player has been given already. */
function given(problem: Problem): number[] {
  const shown = (['a', 'b', 'c'] as const).filter((place) => place !== problem.missing);
  // These two are not written with their second number: 6 + 6, and 47 ≈ ?.
  return shown.filter((place) => place !== 'b' || (problem.operation !== 'double' && problem.operation !== 'round')).map((place) => problem[place]);
}

/** True when a text holds a number that would be taken as the answer, and that is not in the question itself. */
export function tells(problem: Problem, words: string): boolean {
  const known = given(problem);
  return numbersIn(words).some((n) => isRight(problem, n) && !known.includes(n));
}

/** True when a text holds one of these numbers. */
export const holds = (secret: readonly number[], words: string): boolean => numbersIn(words).some((n) => secret.includes(n));
