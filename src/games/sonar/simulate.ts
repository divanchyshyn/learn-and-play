import { blindly, defineSimulation } from '../../test/simulation';
import { everySpot, tasksFor } from './rules';
import type { Kind } from './rules';

/** Reading, finding the place, and 5 seconds for the boat, the sonar and a look at what it found. */
const SECONDS: Readonly<Record<Kind, number>> = { grid: 13, steps: 19, distance: 30, axes: 17 };

export default defineSimulation({
  // Who only clicks presses any place on the chart, and then another. Who follows what the help lights is in `rules.test.ts`.
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice],
    seconds: SECONDS[task.kind],
    offered: [],
    blind: blindly(1, everySpot(task).length),
  })),
});
