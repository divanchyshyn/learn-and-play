import { blindly, defineSimulation } from '../../test/simulation';
import { allPaths, drive, yardsFor } from './rules';

export default defineSimulation({
  endless: true,
  // Every tile is worked out, and more than one way is tried.
  tasks: ({ chooseProblems }, level, rng) => yardsFor(chooseProblems, level, rng).map((yard) => {
    const all = allPaths(yard).map((path) => drive(yard, path));
    const right = all.filter(({ arrived, off }) => arrived && off === 0);
    const { problems } = rng.pick(right);
    return { problems, seconds: 15 + 7 * problems.length, offered: [], blind: blindly(right.length, all.length) };
  }),
});
