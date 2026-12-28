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

/** What a new player has: enough for the first part, so that the point of kroner is clear at once. */
export const START_KRONER = 20;

export function payFor(problems: readonly Problem[]): number {
  return problems.reduce((sum, problem) => sum + PAY[skillOf(problem.skill).topic], 0);
}
