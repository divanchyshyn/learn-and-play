import { defineSimulation } from '../../test/simulation';
import { luck, secondLuck, tasksFor } from './rules';
import type { Kind } from './rules';

/** Reading the question, working out where the hands go, setting them, and a look at the ferry that leaves. */
const SECONDS: Readonly<Record<Kind, number>> = { words: 17, digital: 22, arrives: 32, until: 30 };

export default defineSimulation({
  // The second try is in `rules.ts`: the help shows a part of the face, and then there is less to guess among.
  tasks: ({ choosePractice }, _, rng) => tasksFor(choosePractice, rng).map((task) => ({
    problems: [task.practice], seconds: SECONDS[task.kind], offered: [], blind: [luck(task), secondLuck(task)],
  })),
});
