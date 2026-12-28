import { norwegianNumber } from './norwegian';
import type { SkillId } from './skills';

export type Operation = 'plus' | 'minus' | 'times' | 'divide' | 'double' | 'halve' | 'round' | 'estimate-plus' | 'estimate-minus';

export type Place = 'a' | 'b' | 'c';

/**
 * One equation, `a (operation) b = c`, with one number missing.
 *
 * - `double`: a is doubled, b is 2. `halve`: a is halved, b is 2.
 * - `round`: a is rounded to the nearest b (10 or 100).
 * - `estimate-…`: c is the exact result, and any answer within `tolerance` is right.
 */
export interface Problem {
  skill: SkillId;
  /** What the memory remembers, such as `7x8` or `plus100/carry`. */
  fact: string;
  operation: Operation;
  a: number;
  b: number;
  c: number;
  missing: Place;
  answer: number;
  /** How far from the answer still counts as right. 0 except when estimating. */
  tolerance: number;
  unit: 'kr' | null;
}

export type Equation = Pick<Problem, 'operation' | 'a' | 'b' | 'c'> & Partial<Pick<Problem, 'missing' | 'tolerance' | 'unit'>>;

export function toProblem(skill: SkillId, fact: string, equation: Equation): Problem {
  const { missing = 'c', tolerance = 0, unit = null, ...numbers } = equation;
  return { skill, fact, ...numbers, missing, answer: numbers[missing], tolerance, unit };
}

export function isRight(problem: Problem, given: number): boolean {
  return Math.abs(miss(problem, given)) <= problem.tolerance;
}

/** How far off an answer is: −8 means 8 too little. Use it to show the result of a mistake. */
export function miss(problem: Problem, given: number): number {
  return given - problem.answer;
}

/** The result of an operation on two numbers. */
export function calculate(operation: Operation, a: number, b: number): number {
  switch (operation) {
    case 'plus':
    case 'estimate-plus':
      return a + b;
    case 'minus':
    case 'estimate-minus':
      return a - b;
    case 'times':
    case 'double':
      return a * b;
    case 'divide':
    case 'halve':
      return a / b;
    case 'round':
      return Math.floor(a / b + 0.5) * b;
  }
}

const SIGNS: Partial<Record<Operation, string>> = {
  plus: '+', minus: '−', times: '×', divide: ':', halve: ':', 'estimate-plus': '+', 'estimate-minus': '−',
};

/** The equation as it is written, with `gap` where the number is missing: `7 × 8 = ?`. */
export function problemText(problem: Problem, gap = '?'): string {
  const show = (place: Place): string => (place === problem.missing ? gap : String(problem[place]));
  const unit = problem.unit ? ` ${problem.unit}` : '';
  switch (problem.operation) {
    case 'double':
      return `${show('a')} + ${show('a')} = ${show('c')}`;
    case 'round':
    case 'estimate-plus':
    case 'estimate-minus': {
      const left = problem.operation === 'round' ? show('a') : `${show('a')} ${SIGNS[problem.operation]} ${show('b')}`;
      return `${left} ≈ ${show('c')}${unit}`;
    }
    default:
      return `${show('a')} ${SIGNS[problem.operation]} ${show('b')} = ${show('c')}${unit}`;
  }
}

const SPOKEN_SIGNS: Partial<Record<Operation, string>> = {
  plus: 'pluss', minus: 'minus', times: 'ganger', divide: 'delt på', 'estimate-plus': 'pluss', 'estimate-minus': 'minus',
};

/** The question in Norwegian words, for the read-aloud button. */
export function problemSpeech(problem: Problem): string {
  const say = (place: Place): string => (place === problem.missing ? 'hva' : norwegianNumber(problem[place]));
  const unit = problem.unit ? ' kroner' : '';
  switch (problem.operation) {
    case 'double':
      return `Hva er det dobbelte av ${say('a')}?`;
    case 'halve':
      return `Hva er halvparten av ${say('a')}?`;
    case 'round':
      return `Rund av ${say('a')} til nærmeste ${problem.b === 10 ? 'tier' : 'hundrer'}.`;
    case 'estimate-plus':
    case 'estimate-minus':
      return `Omtrent hvor mye er ${say('a')} ${SPOKEN_SIGNS[problem.operation]} ${say('b')}${unit}?`;
    default:
      if (problem.missing === 'c') return `Hva er ${say('a')} ${SPOKEN_SIGNS[problem.operation]} ${say('b')}${unit}?`;
      return `${say('a')} ${SPOKEN_SIGNS[problem.operation]} ${say('b')} er ${say('c')}${unit}?`.replace(/^./, (first) => first.toUpperCase());
  }
}
