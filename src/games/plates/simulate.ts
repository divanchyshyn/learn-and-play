import { defineSimulation, TAKES } from '../../test/simulation';
import { nearestFilling } from './filling';
import { sizeOf } from './flat';
import { luck, paintedOf, REACH, TABLE, tasksFor, wantedOf } from './rules';
import type { Task } from './rules';

/** Looking and thinking, and the presses. */
function secondsFor(task: Task): number {
  const around = TAKES.question + TAKES.press + TAKES.picture;
  switch (task.kind) {
    // Every plate is looked at, and its corners or sides are counted.
    case 'sort': return around + 2 * TAKES.look * task.plates.length + TAKES.press * wantedOf(task).length;
    // Each plate that goes in is tried in thought, chosen, often turned, and put in place.
    case 'compose': return around + TAKES.look * task.plates.length + 2 * TAKES.place * nearestFilling(task.hole, task.plates, []).length;
    case 'mirror': return around + TAKES.place * task.wanted.cells.filter((mask) => mask > 0).length + (task.slanted ? 2 * TAKES.place : 0);
    case 'parts': return around + paintedOf(task).reduce((sum, count) => sum + TAKES.place + TAKES.press * count, 0);
    // The rows are counted and added, and two wheels are set.
    case 'squares': return around + (sizeOf(task.hole) > 20 ? TAKES.large : TAKES.small) + 4 * TAKES.look + 2 * TAKES.press;
    case 'make': return around + TAKES.large + 2 * TAKES.place;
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
