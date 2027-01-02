import { blindly, defineSimulation, someOf, sumsTake, sumTakes, TAKES } from '../../test/simulation';
import type { Task } from '../../test/simulation';
import { afterMiss, bridgesFor, build, chosenBeams, MOST_EQUAL, nothing, practisedIn, rightChoice } from './rules';
import type { Bridge, Choice } from './rules';

/** Everything one could choose who knows how many beams it takes, but not which. */
export function choices(bridge: Bridge): Choice[] {
  if (bridge.kind === 'cut') return Array.from({ length: bridge.beam - 1 }, (_, i) => ({ off: i + 1 }));
  if (bridge.kind !== 'mixed') {
    const lengths = bridge.kind === 'carry' ? [bridge.each] : bridge.stock;
    return lengths.flatMap((length) => Array.from({ length: MOST_EQUAL }, (_, i) => ({ length, count: i + 1 })));
  }
  return someOf(bridge.stock.length).filter((beams) => beams.length > 0).map((beams) => ({ beams }));
}

/** The chance that one who knows nothing, but takes the best number of beams, is right at the first and at the second try. */
export function luckOf(bridge: Bridge): Task['blind'] {
  const all = choices(bridge);
  const isRight = (choice: Choice): boolean => build(bridge, choice) === 'right';
  if (bridge.kind === 'cut' || bridge.kind === 'carry') return blindly(1, all.length);
  // After a miss the length is a right one.
  if (bridge.kind === 'equal') return [all.filter(isRight).length / all.length, 1 / MOST_EQUAL];
  const sizes = all as { beams: readonly number[] }[];
  const best = (some: typeof sizes): number => Math.max(...bridge.stock.map((_, size) => {
    const same = some.filter(({ beams }) => beams.length === size + 1);
    return same.length === 0 ? 0 : same.filter(isRight).length / same.length;
  }));
  const wrong = { beams: bridge.stock.map((_, i) => i).filter((i) => !bridge.way.includes(i)).slice(0, 1) };
  const { beams: start } = afterMiss(bridge, wrong) as { beams: readonly number[] };
  return [best(sizes), best(sizes.filter(({ beams }) => beams.length > start.length && start.every((i) => beams.includes(i)) && !(start.length === 0 && beams.length === 1 && beams[0] === wrong.beams[0])))];
}

/** Beams are looked through, worked out and lifted, and a lorry drives over. */
function secondsFor(bridge: Bridge, right: Choice): number {
  const around = TAKES.question + TAKES.press + TAKES.picture;
  if (bridge.kind === 'mixed') {
    const beams = [...(bridge.laid > 0 ? [bridge.laid] : []), ...chosenBeams(bridge, right)];
    const sum = { a: bridge.gap, b: 0, c: 0 };
    // One sum for each beam after the first, and when there are several of them, one that did not fit.
    const sums = Math.max(1, beams.length - 1) + ('beams' in right && right.beams.length > 1 ? 1 : 0);
    return around + TAKES.look * bridge.stock.length + sums * sumTakes(sum) + TAKES.place * ('beams' in right ? right.beams.length : 1);
  }
  // A length and how many, or how much to cut off.
  const choices = bridge.kind === 'equal' ? TAKES.look * bridge.stock.length + TAKES.place : 0;
  return around + sumsTake([bridge.problem]) + choices + TAKES.place;
}

export default defineSimulation({
  tasks: ({ chooseProblems }, level, rng) => bridgesFor((count) => chooseProblems(count), level, rng).map((bridge) => {
    const right = rightChoice(bridge, nothing(bridge));
    const problems = practisedIn(bridge, right);
    const offered = bridge.kind === 'mixed' || bridge.kind === 'equal' ? bridge.stock : [];
    return { problems, seconds: secondsFor(bridge, right), offered, blind: luckOf(bridge) };
  }),
});
