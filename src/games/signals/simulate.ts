import { blindly, defineSimulation, TAKES } from '../../test/simulation';
import { MOST, secondTry, tasksFor } from './rules';
import type { Task } from './rules';

/** Looking along the line, and for numbers finding the step and working out each of the two that are dark. */
function secondsFor(task: Task): number {
  const around = TAKES.question + TAKES.press + TAKES.picture;
  switch (task.kind) {
    case 'repeat': return around + TAKES.look * (task.line.length - task.gaps.length) + TAKES.place * task.gaps.length;
    case 'fault': return around + TAKES.look * task.shown.length + TAKES.place;
    // Counting in equal steps is as quick as a small sum. Where the step is to be found, two or three pairs are compared.
    case 'numbers': return around + task.hidden.length * (TAKES.small + TAKES.place) + (task.practice.skill === 'grow' ? 3 : 1) * TAKES.small;
  }
}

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
    problems: [task.practice], seconds: secondsFor(task), offered: [], blind: blind(task),
  })),
});
