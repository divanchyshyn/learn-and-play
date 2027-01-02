import { defineSimulation } from '../../test/simulation';
import { nearestFilling } from './filling';
import { sizeOf } from './flat';
import { luck, paintedOf, tasksFor, wantedOf } from './rules';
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

/** As blind as the first, but the same answer is not given twice. Where one plate is put in place, one fewer is to be found. */
function second(task: Task): number {
  const first = luck(task);
  if (task.kind === 'compose') return Math.min(1, (first * task.plates.length) / nearestFilling(task.hole, task.plates, []).length);
  return first / (1 - first);
}

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice], seconds: secondsFor(task), offered: [], blind: [luck(task), second(task)],
  })),
});
