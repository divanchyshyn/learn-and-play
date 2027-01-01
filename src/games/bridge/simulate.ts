import { blindly, defineSimulation, someOf } from '../../test/simulation';
import { bridgesFor, build, MOST_EQUAL, problemsIn } from './rules';
import type { Bridge, Choice } from './rules';

/** Every choice with as many beams as the shortest right one: the best that one who only clicks can hope for. */
function choices(bridge: Bridge): Choice[] {
  if (bridge.kind !== 'mixed') {
    const lengths = bridge.kind === 'carry' ? [bridge.each] : bridge.stock;
    return lengths.flatMap((length) => Array.from({ length: MOST_EQUAL }, (_, i) => ({ length, count: i + 1 })));
  }
  const all = someOf(bridge.stock.length);
  const most = Math.min(...all.filter((beams) => build(bridge, { beams }).off === 0).map((beams) => beams.length));
  return all.filter((beams) => beams.length === most).map((beams) => ({ beams }));
}

export default defineSimulation({
  endless: true,
  // Beams are looked through and lifted, and a lorry drives over.
  tasks: ({ chooseProblems }, level, rng) => bridgesFor((count) => chooseProblems(count), level, rng).map((bridge) => {
    const all = choices(bridge);
    const right = all.filter((choice) => build(bridge, choice).off === 0);
    const problems = problemsIn(bridge, right[0]!);
    return { problems, seconds: 14 + 6 * problems.length, offered: bridge.kind === 'carry' ? [] : bridge.stock, blind: blindly(right.length, all.length) };
  }),
});
