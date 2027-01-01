import { blindly, defineSimulation, someOf } from '../../test/simulation';
import { deliver, ordersFor, problemsIn } from './rules';

export default defineSimulation({
  endless: true,
  // The fish are looked through, caught and hoisted.
  tasks: ({ chooseProblems }, level, rng) => ordersFor((count) => chooseProblems(count), level, rng).map((order) => {
    const all = someOf(order.fish.length);
    const right = all.filter((caught) => deliver(order, caught).kind === 'right');
    const problems = problemsIn(order, rng.pick(right));
    // One who only clicks takes as many fish as the smallest right catch has, at best.
    const fewest = Math.min(...right.map((caught) => caught.length));
    const tried = all.filter((caught) => caught.length === fewest);
    return { problems, seconds: 14 + 6 * problems.length, offered: order.fish, blind: blindly(right.filter((caught) => caught.length === fewest).length, tried.length) };
  }),
});
