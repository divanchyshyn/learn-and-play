import { blindly, defineSimulation } from '../../test/simulation';
import { vaultsFor } from './rules';

export default defineSimulation({
  endless: true,
  // Clues are read together, and a door with three dials takes much longer.
  tasks: ({ chooseProblems }, level, rng) => vaultsFor(chooseProblems, level, rng).map(({ code, clues, problems }) => ({
    problems, seconds: clues.length === 1 ? 25 : code.length === 2 ? 30 : 50, offered: [], blind: blindly(1, 10 ** code.length),
  })),
});
