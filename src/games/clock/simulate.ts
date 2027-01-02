import { defineSimulation, TAKES } from '../../test/simulation';
import { luck, secondLuck, tasksFor } from './rules';
import type { Task } from './rules';

/** Reading the question, working out where the two hands go, setting them, and a look at the ferry that leaves. */
function secondsFor(task: Task): number {
  const sets = TAKES.question + 2 * TAKES.place + TAKES.press + TAKES.picture;
  switch (task.kind) {
    // Which hour it is, and which minute when it is not a whole one.
    case 'words': return sets + TAKES.look + (task.moved || task.target % 60 > 0 ? TAKES.small : 0);
    // From 24 hours to 12, and from minutes to the dial.
    case 'digital': return sets + 2 * TAKES.small;
    // Hours and minutes are added, over the whole hour when it comes in between.
    case 'arrives': case 'until': return sets + TAKES.small + (task.lasts % 60 > 0 ? TAKES.large : 0);
  }
}

export default defineSimulation({
  // The second try is in `rules.ts`: the help shows a part of the face, and then there is less to guess among.
  tasks: ({ choosePractice }, _, rng) => tasksFor(choosePractice, rng).map((task) => ({
    problems: [task.practice], seconds: secondsFor(task), offered: [], blind: [luck(task), secondLuck(task)],
  })),
});
