import { defineSimulation } from '../../test/simulation';
import { countOf, luck, ON_WHEELS, tasksFor } from './rules';
import type { Task } from './rules';

/** Looking at where the next container goes, and a press. The crane does not have to be waited for. */
const PUTS = 1.5;
/** Setting two wheels, and a press. */
const SETS = 4;
/** From the answer until the next task, with a look at the picture. */
const GOES_ON = 2;

/** Looking and thinking, the presses, and the picture that follows (`LOADS` and `FILLS` in `Scene.tsx`). */
function secondsFor(task: Task): number {
  switch (task.kind) {
    case 'build': return 4 + PUTS * countOf(task.stack) + 1 + GOES_ON;
    case 'cubes': return 4 + 0.7 * countOf(task.stack) + SETS + 3 + GOES_ON;
    // Each drawing is held against the stack.
    case 'views': return 5 + 4 * task.given.length + PUTS * countOf(task.stack) + 1 + GOES_ON;
    // Two sides are read and multiplied, then the third.
    case 'volume': return 12 + SETS + 2 + GOES_ON;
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
