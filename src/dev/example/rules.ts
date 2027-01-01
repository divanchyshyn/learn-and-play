import { miss, problemOf } from '../../maths';
import type { Problem } from '../../maths';

/** Pipes to lay in each level. */
export const PIPES_PER_LEVEL = 3;

/** Seconds it takes to read the task and type an answer. A wrong answer that is quicker was not thought about. */
export const READING = 3;

export interface Pipe {
  /** Metres from end to end, metres that are laid already, and the problem of finding the rest. */
  gap: number;
  laid: number;
  problem: Problem;
}

/** Turns any missing-number problem into a pipe: the known part is laid, the rest is the task. */
export function toPipe(problem: Problem): Pipe {
  const gap = Math.max(problem.a, problem.b, problem.c);
  const laid = [problem.a, problem.b, problem.c].find((n) => n + problem.answer === gap) ?? gap - problem.answer;
  return problem.answer === gap
    // "? − 4 = 9" asks for the whole. Here the whole is given, so ask for a part of it.
    ? { gap, laid: problem.b, problem: problemOf('plus', problem.b, gap - problem.b, 'b') }
    : { gap, laid, problem };
}

/** How far the new piece ends from the edge: −2 is 2 m short, 3 is 3 m too long. */
export const offBy = (pipe: Pipe, piece: number): number => miss(pipe.problem, piece);
