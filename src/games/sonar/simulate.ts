import { blindly, defineSimulation, TAKES } from '../../test/simulation';
import { everySpot, helpFor, same, tasksFor } from './rules';
import type { Task } from './rules';

/** Reading, finding the place, and the boat, the sonar and a look at what it found. */
function secondsFor(task: Task): number {
  const around = TAKES.question + TAKES.place + TAKES.press + TAKES.picture;
  switch (task.kind) {
    // A letter and a number are found on the edges, or counted on two lines without names.
    case 'grid': return around + 3 * TAKES.look;
    case 'axes': return around + 6 * TAKES.look;
    // Each square is counted, and a way that is told backwards is turned round first.
    case 'steps': return around + TAKES.look * task.legs.reduce((sum, { count }) => sum + 1 + count / 2, 0) + (task.back ? TAKES.small : 0);
    // Where could it be from the first buoy? Then every other buoy is counted from there.
    case 'distance': return around + TAKES.small * task.pings.length + TAKES.small;
  }
}

/** One who only clicks presses any place on the chart. After a miss only the places that the help lights are left, if it lights some. */
export function luckOf(task: Task): readonly [first: number, second: number] {
  const all = everySpot(task);
  const [first, otherwise] = blindly(1, all.length);
  const wrong = all.find((spot) => !same(spot, task.target) && spot.x !== spot.y)!;
  const marks = helpFor(task, wrong);
  const lit = marks.filter(({ mark }) => mark === 'square').length;
  if (lit > 0) return [first, 1 / lit];
  // A whole column is lit, or the line above a point.
  return [first, marks.some(({ mark }) => mark === 'column') ? 1 / Math.sqrt(all.length) : otherwise];
}

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => tasksFor(choosePractice, level, rng).map((task) => ({
    problems: [task.practice],
    seconds: secondsFor(task),
    offered: [],
    blind: luckOf(task),
  })),
});
