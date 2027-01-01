import type { Language, Words } from '../language';
import { englishNumber } from './english';
import { norwegianNumber } from './norwegian';
import type { SkillId } from './skill';

export type Operation = 'plus' | 'minus' | 'times' | 'divide' | 'double' | 'halve' | 'round' | 'estimate-plus' | 'estimate-minus';

export type Place = 'a' | 'b' | 'c';

/** What is practised: a skill, and the fact in it that the memory keeps, such as `7x8`, `plus100/two-two` or `grid/corner`. */
export interface Practice {
  skill: SkillId;
  fact: string;
}

/**
 * One equation, `a (operation) b = c`, with one number missing.
 *
 * - `double`: a is doubled, b is 2. `halve`: a is halved, b is 2.
 * - `round`: a is rounded to the nearest b (10 or 100).
 * - `estimate-…`: c is the exact result, and any answer within `tolerance` is right.
 */
export interface Problem extends Practice {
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

interface Speech {
  say: (number: number) => string;
  what: string;
  signs: Partial<Record<Operation, string>>;
  is: string;
  whatIs: (sum: string) => string;
  double: (number: string) => string;
  half: (number: string) => string;
  round: (number: string, to: number) => string;
  about: (sum: string) => string;
}

const SPEECH: Words<Speech> = {
  nb: {
    say: norwegianNumber,
    what: 'hva',
    signs: { plus: 'pluss', minus: 'minus', times: 'ganger', divide: 'delt på', 'estimate-plus': 'pluss', 'estimate-minus': 'minus' },
    is: 'er',
    whatIs: (sum) => `Hva er ${sum}?`,
    double: (number) => `Hva er det dobbelte av ${number}?`,
    half: (number) => `Hva er halvparten av ${number}?`,
    round: (number, to) => `Rund av ${number} til nærmeste ${to === 10 ? 'tier' : 'hundrer'}.`,
    about: (sum) => `Omtrent hvor mye er ${sum}?`,
  },
  en: {
    say: englishNumber,
    what: 'what',
    signs: { plus: 'plus', minus: 'minus', times: 'times', divide: 'divided by', 'estimate-plus': 'plus', 'estimate-minus': 'minus' },
    is: 'is',
    whatIs: (sum) => `What is ${sum}?`,
    double: (number) => `What is double ${number}?`,
    half: (number) => `What is half of ${number}?`,
    round: (number, to) => `Round ${number} to the nearest ${to === 10 ? 'ten' : 'hundred'}.`,
    about: (sum) => `About how much is ${sum}?`,
  },
};

/** The question in words, for the read-aloud button. */
export function problemSpeech(problem: Problem, language: Language): string {
  const words = SPEECH[language];
  const say = (place: Place): string => (place === problem.missing ? words.what : words.say(problem[place]));
  const unit = problem.unit ? ' kroner' : '';
  const sum = `${say('a')} ${words.signs[problem.operation]} ${say('b')}`;
  switch (problem.operation) {
    case 'double':
      return words.double(say('a'));
    case 'halve':
      return words.half(say('a'));
    case 'round':
      return words.round(say('a'), problem.b);
    case 'estimate-plus':
    case 'estimate-minus':
      return words.about(sum + unit);
    default:
      if (problem.missing === 'c') return words.whatIs(sum + unit);
      return `${sum} ${words.is} ${say('c')}${unit}?`.replace(/^./, (first) => first.toUpperCase());
  }
}
