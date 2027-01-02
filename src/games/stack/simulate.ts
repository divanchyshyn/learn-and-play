import { defineSimulation, TAKES } from '../../test/simulation';
import { countOf, luck, ON_WHEELS, tasksFor } from './rules';
import type { Task } from './rules';

/** Looking and thinking, the presses, and the picture that follows. */
function secondsFor(task: Task): number {
  const around = TAKES.question + TAKES.press + TAKES.picture;
  switch (task.kind) {
    case 'build': return around + TAKES.place * countOf(task.stack);
    // Each is counted, with a sum for what is hidden, and two wheels are set.
    case 'cubes': return around + TAKES.look * countOf(task.stack) + TAKES.small + 2 * TAKES.press;
    // Each drawing is held against the stack.
    case 'views': return around + 2 * TAKES.look * task.given.length + TAKES.place * countOf(task.stack);
    // Two sides are read and multiplied, then the third.
    case 'volume': return around + 3 * TAKES.look + TAKES.small + TAKES.large + 2 * TAKES.press;
  }
}

/** The second blind try is as blind as the first, but the same answer cannot be given twice. */
const blind = (task: Task): readonly [number, number] => {
  const first = luck(task);
  return [first, task.kind === 'cubes' || task.kind === 'volume' ? 1 / (ON_WHEELS - 1) : first];
};

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], seconds: secondsFor(task), offered: [], blind: blind(task),
  })),
});
