import { defineSimulation } from '../../test/simulation';
import { nearestFilling } from './filling';
import { sizeOf } from './flat';
import { luck, paintedOf, REACH, TABLE, tasksFor, wantedOf } from './rules';
import type { Task } from './rules';

/** From the answer until the next task, with a look at what it did. */
const GOES_ON = 3;
/** Reading the question, and the press that gives the answer. */
const READS = 4;

/** Looking and thinking, and the presses. */
function secondsFor(task: Task): number {
  switch (task.kind) {
    // Every plate is looked at, and its corners or sides are counted.
    case 'sort': return READS + 1.5 * task.plates.length + 1 * wantedOf(task).length + GOES_ON;
    // Each plate that goes in is tried in thought, chosen, often turned, and put in place.
    case 'compose': return READS + 5 * nearestFilling(task.hole, task.plates, []).length + GOES_ON;
    case 'mirror': return READS + 2 * task.wanted.cells.filter((mask) => mask > 0).length + (task.slanted ? 5 : 0) + GOES_ON;
    case 'parts': return READS + paintedOf(task).reduce((sum, count) => sum + 2.5 + 0.8 * count, 0) + GOES_ON;
    // The rows are counted and added, and two wheels are set.
    case 'squares': return READS + (sizeOf(task.hole) > 12 ? 10 : 7) + 4 + 1.5 + GOES_ON;
    case 'make': return READS + 9 + GOES_ON;
  }
}

/** The second try, when what was made is still there and the help has narrowed it down. Never less than the first. */
function second(task: Task): number {
  const first = luck(task);
  const again = Math.min(1, first / (1 - first));
  switch (task.kind) {
    // The corners are marked, but not which plates are right.
    case 'sort': case 'squares': return again;
    // One plate is in place, and is no longer to be found.
    case 'compose': return Math.min(1, (first * task.plates.length) / nearestFilling(task.hole, task.plates, []).length);
    // The arrows say how far one row goes.
    case 'mirror': {
      const count = task.wanted.cells.filter((mask) => mask > 0).length;
      return Math.max(again, 1 / ways(task.wanted.cells.length / 2 - REACH, count - 1));
    }
    // The plates have come apart in their shares: one who paints whole shares chooses how many of them.
    case 'parts': return Math.max(again, 1 / (task.share.of - 1));
    // A row, or how high the plate is, is given. The other side is still to be found.
    case 'make': return Math.max(again, 1 / (task.high === null ? TABLE.high : TABLE.long));
  }
}
const ways = (n: number, k: number): number => {
  let all = 1;
  for (let i = 1; i <= k; i += 1) all = (all * (n - k + i)) / i;
  return Math.max(1, all);
};

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], seconds: secondsFor(task), offered: [], blind: [luck(task), second(task)],
  })),
});
