import { defineSimulation } from '../../test/simulation';
import type { Task } from '../../test/simulation';
import { luckIn, waysIn } from '../offer';
import { afterMiss, deliver, ordersFor, practisedIn, rightAnswer } from './rules';
import type { Order } from './rules';

/** The chance that one who knows nothing, but takes the best number of fish, is right at the first and at the second try. */
export function luckOf(order: Order): Task['blind'] {
  if (order.kind === 'release') return [1 / order.has, 1 / (order.has - 1)];
  const sets = Array.from({ length: 2 ** order.fish.length }, (_, set) => order.fish.map((_, i) => i).filter((i) => set & (1 << i)));
  const best = (some: readonly (readonly number[])[]): number => Math.max(...order.fish.map((_, size) => {
    const same = some.filter((set) => set.length === size + 1);
    return same.length === 0 ? 0 : same.filter((set) => deliver(order, set) === 'right').length / same.length;
  }));
  // The most likely wrong try has nothing right in it. Then one that is right hangs there at the next.
  const wrong = order.fish.map((_, i) => i).filter((i) => !order.way.includes(i)).slice(0, 1);
  const start = afterMiss(order, wrong);
  const first = order.kind === 'cut' ? best(sets) : luckIn(waysIn(order.fish, sets.filter((set) => deliver(order, set) === 'right').map((set) => set.reduce((sum, i) => sum + order.fish[i]!, 0))[0]!));
  return [first, best(sets.filter((set) => set.length > start.length && start.every((i) => set.includes(i)) && !(start.length === 0 && set.length === 1 && set[0] === wrong[0])))];
}

export default defineSimulation({
  // The fish are looked through, caught and hoisted.
  tasks: ({ choosePractice }, level, rng) => ordersFor((count) => choosePractice(count), level, rng).map((order) => {
    const problems = practisedIn(order, rightAnswer(order));
    return { problems, seconds: 14 + 6 * Math.max(1, order.kind === 'release' ? 1 : order.way.length - 1), offered: order.kind === 'release' ? [] : order.fish, blind: luckOf(order) };
  }),
});
