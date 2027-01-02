import { defineSimulation, sumTakes, TAKES } from '../../test/simulation';
import { problemIn, vaultsFor } from './rules';
import type { Vault } from './rules';

/** Every clue is read and worked out, and then held against what the others leave, one dial after the other. */
function secondsFor({ code, clues }: Vault): number {
  const each = clues.reduce((sum, clue) => {
    const problem = problemIn(clue, code);
    return sum + 2 * TAKES.look + (problem ? sumTakes(problem) : 0);
  }, 0);
  return TAKES.question + each + code.length * (TAKES.small + TAKES.press) + TAKES.press + TAKES.picture;
}

export default defineSimulation({
  // Who only clicks dials a code at random: one of 100 or 1,000. Of the two tries after a miss, each is another code.
  tasks: ({ chooseProblems }, level, rng) => vaultsFor(chooseProblems, level, rng).map((vault) => {
    const { code, problems } = vault;
    const codes = 10 ** code.length;
    return { problems, seconds: secondsFor(vault), offered: [], blind: [1 / codes, 2 / (codes - 1)] };
  }),
});
