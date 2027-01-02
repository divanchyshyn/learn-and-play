import { defineSimulation } from '../../test/simulation';
import { vaultsFor } from './rules';

export default defineSimulation({
  // Clues are read together, and a door with three dials takes much longer.
  // Who only clicks dials a code at random: one of 100 or 1,000. Of the two tries after a miss, each is another code.
  tasks: ({ chooseProblems }, level, rng) => vaultsFor(chooseProblems, level, rng).map(({ code, problems }) => {
    const codes = 10 ** code.length;
    return { problems, seconds: code.length === 2 ? 25 : 45, offered: [], blind: [1 / codes, 2 / (codes - 1)] };
  }),
});
