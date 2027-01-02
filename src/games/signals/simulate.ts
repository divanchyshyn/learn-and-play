import { defineSimulation, blindly } from '../../test/simulation';
import { MOST, secondTry, tasksFor } from './rules';
import type { Task } from './rules';

/** How long each takes one who thinks: looking along the line, and for a pattern that grows also working out the step. */
const seconds = (task: Task): number => (task.kind === 'numbers' ? (task.practice.skill === 'grow' ? 35 : 22) : 18);

/**
 * One who only clicks hoists any flags of the locker, changes any flag of the line to any other in the locker, or sets the
 * wheels to any two numbers from 1 to 99. The second time, flags and numbers that were right stay, so the luck is better than
 * with a task that begins afresh. A changed flag that was wrong only rules out that one change.
 */
const blind = (task: Task): readonly [number, number] => {
  if (task.kind === 'fault') return blindly(1, task.shown.length * (task.locker.length - 1));
  const [choices, places] = task.kind === 'repeat' ? [task.locker.length, task.gaps.length] : [MOST, task.hidden.length];
  return [(1 / choices) ** places, secondTry(choices, places)];
};

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], seconds: seconds(task), offered: [], blind: blind(task),
  })),
});
