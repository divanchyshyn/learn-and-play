import { createRng } from '../../maths';
import { defineSimulation, sumsTake, sumTakes, TAKES } from '../../test/simulation';
import { blindOn, openNumbers, playMatch, problemsIn, showsAt } from './rules';
import type { Way } from './rules';

/** The computer thinks, drives, and may climb or slide. */
const OTHER = 4;

/** Plus or minus is weighed for two crates, which is one sum more than the two that are made. Then the flag is put, and both drive. */
const secondsFor = (way: Way): number => {
  const sums = problemsIn(way);
  return TAKES.question + sumsTake(sums) + sumTakes(sums.at(-1)!) + 2 * TAKES.press + TAKES.place + TAKES.press + TAKES.picture + OTHER;
};

export default defineSimulation({
  tasks: ({ chooseProblems }, level, rng) => {
    const open = openNumbers(chooseProblems);
    const { moves } = playMatch(open, { looks: 0.7, alone: 0.85, helped: 0.7 }, createRng(rng.next()), showsAt(level));
    return moves.map((way) => ({ problems: problemsIn(way), seconds: secondsFor(way), offered: [], blind: blindOn(open, way.from) }));
  },
});
