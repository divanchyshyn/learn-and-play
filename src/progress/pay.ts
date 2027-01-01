import { skillOf } from '../maths';
import type { How, SkillId, Solved, Stage, TopicId } from '../maths';

/**
 * Kroner for one problem that was solved alone. Topics that go from the first stage to the last pay by the stage,
 * so that no game pays a new player more than the others do.
 */
export const PAY: Readonly<Record<TopicId, number | Readonly<Record<Stage, number>>>> = {
  to20: 5,
  line: { 1: 5, 2: 10, 3: 10, 4: 15 },
  to100: 10,
  doubling: 10,
  balance: 10,
  tables: 10,
  division: 10,
  money: 10,
  to1000: 15,
  estimating: 10,
  map: { 1: 5, 2: 10, 3: 10, 4: 15 },
  shapes: { 1: 5, 2: 10, 3: 10, 4: 15 },
  building: { 1: 5, 2: 10, 3: 10, 4: 15 },
  patterns: { 1: 5, 2: 10, 3: 10, 4: 15 },
  time: { 1: 5, 2: 10, 3: 10, 4: 15 },
};

/** What one problem in a skill pays when it is solved alone. */
export function worthOf(id: SkillId): number {
  const { topic, stage } = skillOf(id);
  const pay = PAY[topic];
  return typeof pay === 'number' ? pay : pay[stage];
}

/** The share that is paid for how it was solved. Time changes nothing. */
const SHARE: Readonly<Record<How, number>> = { alone: 1, helped: 0.5, shown: 0, clicked: 0 };

/** What a new player has: enough for the first part, so that the point of kroner is clear at once. */
export const START_KRONER = 20;

/** Fuel is counted in millilitres. So much fits in the tank of a vehicle: five minutes at full speed. */
export const TANK = 30_000;
/** What is in it when it is launched: half a tank, so that it can be tried at once. */
export const FIRST_TANK = TANK / 2;

/**
 * A task pays for so many of its problems. Some tasks have one and some have
 * nine, but they do not take nine times as long. See `src/games/pay.test.ts`.
 */
export const PAID_PER_TASK = 3;

/** Whole kroner for a task: the dearest problems in it, so that their order does not matter. */
export function payFor(solved: readonly Solved[], paid = PAID_PER_TASK): number {
  const kroner = solved.map(({ problem, how }) => worthOf(problem.skill) * SHARE[how]).sort((a, b) => b - a);
  return Math.ceil(kroner.slice(0, paid).reduce((sum, pay) => sum + pay, 0));
}
