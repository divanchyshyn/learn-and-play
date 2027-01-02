import { blindly, defineSimulation } from '../../test/simulation';
import { allPaths, drive, yardsFor } from './rules';

export default defineSimulation({
  // Every tile is worked out, and more than one way is followed. The one who only clicks picks one of all the ways.
  tasks: ({ chooseProblems }, level, rng) => yardsFor(chooseProblems, level, rng).map((yard) => {
    const all = allPaths(yard).map((path) => drive(yard, path));
    const right = all.filter(({ arrived, off }) => arrived && off === 0);
    const { problems } = rng.pick(right);
    return { problems, seconds: 10 + 6 * problems.length, offered: [], blind: blindly(right.length, all.length) };
  }),
});
