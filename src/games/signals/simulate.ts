import { defineSimulation, blindly } from '../../test/simulation';
import { MOST, tasksFor } from './rules';
import type { Task } from './rules';

/** How long each takes one who thinks: looking along the line, and for a pattern that grows also working out the step. */
const seconds = (task: Task): number => (task.kind === 'numbers' ? (task.practice.skill === 'grow' ? 35 : 22) : 18);

/**
 * One who only clicks hoists any flags of the locker, changes any flag of the line to any other in the locker, or sets the
 * wheels to any two numbers from 1 to 99.
 */
const ways = (task: Task): number => {
  if (task.kind === 'repeat') return task.locker.length ** task.gaps.length;
  return task.kind === 'fault' ? task.shown.length * (task.locker.length - 1) : MOST ** 2;
};

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], seconds: seconds(task), offered: [], blind: blindly(1, ways(task)),
  })),
});
