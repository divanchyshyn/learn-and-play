import { blindly, defineSimulation } from '../../test/simulation';
import type { Task } from '../../test/simulation';
import { landsAt, makeBoard, openNumbers, opponentUse, problemsIn, roll, wayOf } from './rules';

export default defineSimulation({
  endless: true,
  // Two dice are weighed against the ladders, the crawler drives, and then it is the other one's turn.
  tasks: ({ chooseProblems }, _level, rng) => {
    const board = makeBoard(openNumbers(chooseProblems), rng);
    const turns: Task[] = [];
    for (let at = 1; at !== board.size;) {
      const dice = roll(board, rng);
      const way = wayOf(board, at, dice, opponentUse(board, at, dice, 0.7, rng))!;
      turns.push({ problems: problemsIn(way), seconds: 20, offered: dice, blind: blindly(1, board.size) });
      at = landsAt(board, way.stops.at(-1)!);
    }
    return turns;
  },
});
