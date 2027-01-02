import { blindly, defineSimulation, sumsTake, TAKES } from '../../test/simulation';
import { allPaths, drive, yardsFor } from './rules';

export default defineSimulation({
  // Two ways are worked out, which begin in the same place, and the last one is pressed tile by tile. The one who only clicks picks
  // one of all the ways.
  tasks: ({ chooseProblems }, level, rng) => yardsFor(chooseProblems, level, rng).map((yard) => {
    const all = allPaths(yard).map((path) => drive(yard, path));
    const right = all.filter(({ arrived, off }) => arrived && off === 0);
    const { problems } = rng.pick(right);
    return { problems, seconds: TAKES.question + sumsTake(problems) + sumsTake(problems.slice(1)) + TAKES.press * (problems.length + 1) + TAKES.picture, offered: [], blind: blindly(right.length, all.length) };
  }),
});
