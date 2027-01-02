import { defineSimulation } from '../../test/simulation';
import { everySpot, helpFor, lastOf, tasksFor } from './rules';
import type { Kind, Task } from './rules';

/** Reading, finding the place, and 5 seconds for the boat, the sonar and a look at what it found. */
const SECONDS: Readonly<Record<Kind, number>> = { grid: 13, steps: 19, distance: 30, axes: 17 };

/** Where one would press who only follows what the help has lit, without reading. */
function lit(task: Task): number {
  const squares = helpFor(task, task.target).filter(({ mark }) => mark === 'square').length;
  if (squares > 0) return squares;
  // A whole column, or the line across the end of the first leg, but not that end.
  return task.kind === 'steps' ? lastOf(task) : lastOf(task) + 1;
}

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice],
    seconds: SECONDS[task.kind],
    offered: [],
    blind: [1 / everySpot(task).length, 1 / lit(task)],
  })),
});
