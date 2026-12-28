import { skillOf } from '../maths';
import type { Problem, TopicId } from '../maths';

/** Kroner for one solved problem. Mistakes, hints and time change nothing. */
export const PAY: Readonly<Record<TopicId, number>> = {
  to20: 5,
  to100: 10,
  doubling: 5,
  tables: 10,
  division: 10,
  money: 10,
  to1000: 15,
  estimating: 10,
};

export function payFor(problems: readonly Problem[]): number {
  return problems.reduce((sum, problem) => sum + PAY[skillOf(problem.skill).topic], 0);
}
