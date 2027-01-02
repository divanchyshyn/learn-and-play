import { createRng } from '../../maths';
import { defineSimulation } from '../../test/simulation';
import { blindOn, openNumbers, playMatch, problemsIn } from './rules';

export default defineSimulation({
  // The crate is weighed against the ladders, the flag is placed, the crawler drives, and then it is the other one's turn.
  tasks: ({ chooseProblems }, _level, rng) => {
    const open = openNumbers(chooseProblems);
    const { moves } = playMatch(open, { looks: 0.7, alone: 0.85, helped: 0.7 }, createRng(rng.next()));
    return moves.map((way) => ({ problems: problemsIn(way), seconds: way.load.times ? 30 : 25, offered: [], blind: blindOn(open, way.from) }));
  },
});
