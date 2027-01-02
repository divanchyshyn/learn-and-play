import { createRng } from '../../maths';
import { defineSimulation } from '../../test/simulation';
import { blindOn, openNumbers, playMatch, problemsIn, showsAt } from './rules';

export default defineSimulation({
  // Two crates are weighed against the ladders, the flag is placed, the crawler drives, and then it is the other one's turn.
  tasks: ({ chooseProblems }, level, rng) => {
    const open = openNumbers(chooseProblems);
    const { moves } = playMatch(open, { looks: 0.7, alone: 0.85, helped: 0.7 }, createRng(rng.next()), showsAt(level));
    return moves.map((way) => ({ problems: problemsIn(way), seconds: 33, offered: [], blind: blindOn(open, way.from) }));
  },
});
