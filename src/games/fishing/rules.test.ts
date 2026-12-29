import { describe, expect, it } from 'vitest';
import { createRng, makeProblem, problemOf, skillOf } from '../../maths';
import { deliver, ordersFor, ORDERS_PER_LEVEL, problemsIn, SKILLS_USED, toOrder } from './rules';
import type { Order } from './rules';
import { scaleText, WORDS } from './words';

const { result, task } = WORDS.nb;

/** Every set of fish that fills the order. */
function answers(order: Order): number[][] {
  const found: number[][] = [];
  for (let set = 1; set < 2 ** order.fish.length; set += 1) {
    const caught = order.fish.map((_, i) => i).filter((i) => set & (1 << i));
    if (deliver(order, caught).kind === 'right') found.push(caught);
  }
  return found;
}

describe.each([1, 3, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes orders that can be filled, for 1,000 seeds', (skill) => {
    const { max } = skillOf(skill);
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`${skill}-${seed}`);
      const order = toOrder(makeProblem(skill, rng), level, rng);
      if (!order) continue;
      made += 1;
      expect(order.fish.length).toBeGreaterThanOrEqual(5);
      expect(order.fish.length).toBeLessThanOrEqual(8);
      expect(order.fish.every((n) => Number.isInteger(n) && n >= 1 && n <= max)).toBe(true);
      expect(deliver(order, order.aboard).kind).not.toBe('right');
      if (order.kind === 'exact') {
        expect(order.goal).toBeLessThanOrEqual(max);
        expect(order.scale).toBeLessThanOrEqual(max);
        // One fish alone is never the answer.
        expect(order.fish).not.toContain(order.goal);
      }
      const right = answers(order);
      expect(right.length).toBeGreaterThan(0);
      for (const caught of right.slice(0, 3)) {
        const problems = problemsIn(order, caught);
        expect(problems.length).toBeGreaterThan(0);
        expect(problems.length).toBeLessThanOrEqual(3);
        expect(problems.every(({ a, b, c }) => Math.max(a, b, c) <= max)).toBe(true);
      }
    }
    expect(made).toBeGreaterThan(400);
  });
});

it('gives a new player a full level, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(String(seed));
    const orders = ordersFor((count) => Array.from({ length: count }, () => makeProblem(rng.pick(['bonds20', 'plus20', 'minus20'] as const), rng)), 1, rng);
    expect(orders).toHaveLength(ORDERS_PER_LEVEL);
  }
  expect(ordersFor(() => [], 1, createRng('none'))).toHaveLength(ORDERS_PER_LEVEL);
});

const rng = createRng('fixed');

it('asks for a sum, and pays for the one the player makes', () => {
  const order = { ...toOrder(problemOf('plus', 8, 5), 1, rng)!, fish: [8, 5, 6, 4], aboard: [] } as Order;
  expect(task(order)).toBe('Havna vil ha akkurat 13 kg.');
  expect(result(order, [0, 2], deliver(order, [0, 2]))).toBe('Fangsten veier 14 kg. 1 kg for mye.');
  expect(result(order, [0, 1, 2, 3], deliver(order, [0, 1, 2, 3]))).toBe('Fangsten veier over 20 kg. Det er for mye.');
  expect(result(order, [1, 0], deliver(order, [1, 0]))).toBe('Akkurat! 5 + 8 = 13');
  expect(problemsIn(order, [1, 0])).toEqual([problemOf('plus', 5, 8)]);
  // When something is missing, that is what is practised.
  expect(problemsIn({ ...order, missing: true } as Order, [1, 0])).toEqual([problemOf('plus', 5, 8, 'b')]);
});

it('hangs what is known on the scale, and too much when something has to go back', () => {
  const missing = toOrder(problemOf('plus', 7, 3, 'b'), 1, rng)!;
  expect(missing.aboard.map((i) => missing.fish[i])).toEqual([7]);
  expect(task(missing)).toBe('Havna vil ha akkurat 10 kg. 7 kg henger på vekta.');
  const back = toOrder(problemOf('minus', 17, 5), 1, rng)!;
  expect(task(back)).toBe('Havna vil ha akkurat 12 kg. 17 kg henger på vekta.');
  expect(scaleText(back, back.aboard, null)).toBe('17 kg');
  const five = back.aboard.find((i) => back.fish[i] === 5)!;
  const kept = back.aboard.filter((i) => i !== five);
  expect(scaleText(back, kept, null)).toBe('? kg');
  expect(deliver(back, kept).kind).toBe('right');
  expect(problemsIn(back, kept)).toEqual([problemOf('minus', 17, 5)]);
});

it('says what is left of a fish that does not divide, and when there are more', () => {
  const order: Order = { kind: 'cut', each: 4, as: 'divide', fish: [12, 18, 28], aboard: [] };
  expect(result(order, [0, 1], deliver(order, [0, 1]))).toBe('Fisken på 18 kg gir 2 kg til overs.');
  expect(deliver(order, [0])).toEqual({ kind: 'more' });
  expect(deliver(order, [0, 2]).kind).toBe('right');
  expect(problemsIn(order, [0, 2])).toEqual([problemOf('divide', 12, 4), problemOf('divide', 28, 4)]);
});
