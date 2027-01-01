import { defineSimulation } from '../../test/simulation';
import { everySpot, FEWEST_FITS, fits, lastOf, tasksFor } from './rules';
import type { Kind, Task } from './rules';

/** Reading, finding the place, and 5 seconds for the boat, the sonar and a look at what it found. */
const SECONDS: Readonly<Record<Kind, number>> = { grid: 13, steps: 19, distance: 30, axes: 17 };

/** Where one would press who only follows what the help has lit, without reading. */
function lit(task: Task): number {
  const { kind, size, pings } = task;
  if (kind === 'distance') return Math.max(FEWEST_FITS, fits(size, pings.slice(0, 1)).length);
  // A column, or the line that goes on from the first leg.
  return lastOf(task) + 1;
}

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice],
    seconds: SECONDS[task.kind],
    offered: [],
    blind: [1 / everySpot(task).length, 1 / lit(task)],
  })),
});
