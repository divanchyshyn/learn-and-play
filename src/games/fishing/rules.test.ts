import { describe, expect, it } from 'vitest';
import { createRng, hasEquations, problemOf, skillOf } from '../../maths';
import type { SkillId } from '../../maths';
import { waysIn } from '../offer';
import { afterMiss, deliver, ordersFor, ORDERS_PER_LEVEL, practisedIn, rightAnswer, SKILLS_USED, toOrder } from './rules';
import type { Catch, Order } from './rules';
import { luckOf } from './simulate';
import { lessonFor, WORDS } from './words';

const { task } = WORDS.nb;

/** Every set of fish that fills the order. */
function answers(order: Order): number[][] {
  if (order.kind === 'release') return Array.from({ length: order.has }, (_, i) => [i + 1]).filter((answer) => deliver(order, answer) === 'right');
  return Array.from({ length: 2 ** order.fish.length }, (_, set) => order.fish.map((_, i) => i).filter((i) => set & (1 << i))).filter((taken) => deliver(order, taken) === 'right');
}
const one = (skill: SkillId, level: number, seed: number | string): Order => {
  const rng = createRng(`${skill}-${seed}`);
  return ordersFor(() => [{ skill, fact: rng.pick([...skillOf(skill).facts.keys()]) }], level, rng, 1)[0]!;
};

const luck: number[] = [];
/** How often luck is right, for each kind: all of it, how many there were, and the most. */
const kinds = new Map<string, [number, number, number]>();
describe.each([1, 3, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes orders that can be filled, for 1,000 seeds', (skill) => {
    const max = hasEquations(skill) ? skillOf(skill).max : 20;
    for (let seed = 0; seed < 1000; seed += 1) {
      const order = one(skill, level, seed);
      const name = JSON.stringify(order);
      const right = answers(order);
      if (right.length === 0) throw new Error(name);
      const [first, second] = luckOf(order);
      const alone = order.kind !== 'release' && right.some((way) => way.length === 1);
      if (!(first <= (alone ? 1 / 6 : 1 / 8) + 1e-9) || !(second <= 1 / 3 + 1e-9)) throw new Error(`${first} ${second} ${name}`);
      luck.push(first);
      const [all, count, top] = kinds.get(order.kind) ?? [0, 0, 0];
      kinds.set(order.kind, [all + first, count + 1, Math.max(top, first)]);
      if (order.kind !== 'release') {
        const { fish } = order;
        if (fish.includes(10) || fish.length < 6 || fish.length > 8 || fish.some((n) => !Number.isInteger(n) || n < 1 || n > max)) throw new Error(name);
        if (deliver(order, order.way) !== 'right') throw new Error(name);
        // The last digit alone does not tell which are right.
        if (order.kind === 'cut') {
          const ends = new Set(order.way.map((i) => fish[i]! % 10));
          if (!fish.some((n) => n % order.each !== 0 && ends.has(n % 10))) throw new Error(name);
        } else {
          const goal = order.way.reduce((sum, i) => sum + fish[i]!, 0);
          const { alike } = waysIn(fish, goal);
          const fewest = Math.min(...right.map((way) => way.length));
          if (!(alike[fewest]! > (fewest === 1 ? 1 : 0) || alike[2]! > 0)) throw new Error(name);
        }
      }
      if (order.kind === 'off' && order.fish.reduce((sum, n) => sum + n, 0) !== order.has) throw new Error(name);
      for (const answer of right.slice(0, 3)) {
        const told = practisedIn(order, answer);
        if (told.length < 1 || told.length > 3) throw new Error(name);
      }
      // After any miss the help does not hold what is left to find, and what stays can be made right.
      if (seed % 10 === 0) {
        const miss = order.kind === 'release' ? [order.has] : [order.fish.findIndex((_, i) => !order.way.includes(i))];
        if (deliver(order, miss) === 'right') continue;
        const start = afterMiss(order, miss);
        if (deliver(order, start) === 'right') throw new Error(name);
        const all = rightAnswer(order, start);
        if (deliver(order, all) !== 'right' || (order.kind !== 'release' && !start.every((i) => all.includes(i)))) throw new Error(name);
        lessonFor(order, start, 'nb');
      }
    }
  });
});

it('says how likely a blind try is', () => {
  const middle = luck.reduce((sum, n) => sum + n, 0) / luck.length;
  console.log(`Tallfiske: a blind first try is right ${(100 * middle).toFixed(1)} % of the time, at most ${(100 * Math.max(...luck)).toFixed(1)} %. ${[...kinds].map(([kind, [all, count, top]]) => `${kind} ${(100 * all / count).toFixed(1)} % (at most ${(100 * top).toFixed(1)} %)`).join(', ')}`);
  expect(middle).toBeLessThan(0.1);
});

it('gives a new player a full level of different orders, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(String(seed));
    const orders = ordersFor((count) => Array.from({ length: count }, () => {
      const skill = rng.pick(['bonds20', 'plus20', 'minus20'] as const);
      return { skill, fact: rng.pick([...skillOf(skill).facts.keys()]) };
    }), 1, rng);
    expect(orders).toHaveLength(ORDERS_PER_LEVEL);
    expect(orders.some((order, i) => i > 0 && task(order) === task(orders[i - 1]!))).toBe(false);
  }
  expect(ordersFor(() => [], 1, createRng('none'))).toHaveLength(ORDERS_PER_LEVEL);
});

it('asks for a sum, and tells the one the player makes', () => {
  const order: Catch = { kind: 'catch', goal: 13, crate: 0, boxes: null, problem: null, most: 1, fish: [8, 5, 6, 4, 9], way: [0, 1] };
  expect(task(order)).toBe('Havna vil ha akkurat 13 kg.');
  expect(deliver(order, [0, 2])).toBe('much');
  expect(deliver(order, [0])).toBe('little');
  expect(practisedIn(order, [1, 0])).toEqual([problemOf('plus', 5, 8)]);
  // What was right stays. When nothing was, one that is right is there.
  expect(afterMiss(order, [2, 0])).toEqual([0]);
  expect(afterMiss(order, [3, 2])).toEqual([3]);
  expect(rightAnswer(order, [3, 2])).toEqual([3, 4]);
  expect(afterMiss(order, [2])).toEqual([0]);
  expect(afterMiss(order, [0, 1, 2])).toEqual([0]);
  expect(lessonFor(order, [0], 'nb').help.says).toBe('13 i alt. 8 er på plass. Hva mangler?');
});

it('hangs a crate on the scale when something is missing, and it is not among the fish', () => {
  const order = toOrder(problemOf('plus', 7, 8, 'b'), 1, createRng('crate')) as Catch;
  expect(order).toMatchObject({ kind: 'catch', crate: 7, goal: 15 });
  expect(task(order)).toBe('Kassa veier 7 kg. Havna vil ha 15 kg i alt.');
  expect(practisedIn(order, order.way)).toEqual([problemOf('plus', 7, 8, 'b')]);
});

it('only lets go when too much hangs there', () => {
  const small = toOrder(problemOf('minus', 17, 12), 1, createRng('off'))!;
  expect(small).toMatchObject({ kind: 'release', has: 17, goal: 12 });
  expect([4, 5, 6].map((n) => deliver(small, [n]))).toEqual(['much', 'right', 'little']);
  const large = toOrder(problemOf('minus', 82, 47), 1, createRng('off'))!;
  expect(large).toMatchObject({ kind: 'off', has: 82, goal: 47 });
  expect(deliver(large, [])).toBe('much');
});

it('makes both sides the same', () => {
  const order: Order = { kind: 'balance', known: 8, against: [5, 6], practice: { skill: 'balance20', fact: 'balance20/any' }, fish: [11, 3, 19, 4], way: [1] };
  expect([0, 1, 3].map((i) => deliver(order, [i]))).toEqual(['much', 'right', 'much']);
  expect(practisedIn(order, [1])).toEqual([order.practice]);
});

it('tells a fish that does not divide from one that is missing', () => {
  const order: Order = { kind: 'cut', each: 4, as: 'divide', fish: [12, 18, 28], way: [0, 2] };
  expect(deliver(order, [0, 1])).toBe('left');
  expect(deliver(order, [0])).toBe('more');
  expect(deliver(order, [0, 2])).toBe('right');
  expect(afterMiss(order, [0, 1])).toEqual([0]);
  expect(practisedIn(order, [0, 2])).toEqual([problemOf('divide', 12, 4), problemOf('divide', 28, 4)]);
});
