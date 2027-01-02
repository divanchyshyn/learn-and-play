import { expect, it } from 'vitest';
import { createRng, hasEquations, makeProblem, skillOf } from '../maths';
import type { Practice, Problem, SkillId } from '../maths';
import * as bridge from './bridge/rules';
import * as fishing from './fishing/rules';
import { nearestWay, offer, staysOf, sumOf, TOO_EASY, waysIn } from './offer';

const LEVELS = [1, 2, 3, 4, 5, 6, 10, 20];
/** What can be pressed in every task of a game, over 1,000 seeds for each level. */
function offeredIn(skills: readonly SkillId[], deal: (practice: Practice, level: number, seed: string) => readonly (readonly number[])[]): { tasks: number; tens: string[] } {
  let tasks = 0;
  const tens: string[] = [];
  for (const level of LEVELS) for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(`offer ${level} ${seed}`);
    const skill = rng.pick(skills);
    for (const choices of deal({ skill, fact: rng.pick([...skillOf(skill).facts.keys()]) }, level, `${level} ${seed}`)) {
      tasks += 1;
      if (choices.includes(TOO_EASY)) tens.push(`${skill} ${level} ${seed}: ${choices.join(', ')}`);
    }
  }
  return { tasks, tens };
}

it('never offers 10 as a fish', () => {
  const { tasks, tens } = offeredIn(fishing.SKILLS_USED, (practice, level, seed) =>
    fishing.ordersFor(() => [practice], level, createRng(seed)).flatMap((order) => (order.kind === 'release' ? [] : [order.fish])));
  expect(tasks).toBeGreaterThan(8000);
  expect(tens).toEqual([]);
});

it('never offers 10 as a beam', () => {
  const problem = ({ skill, fact }: Practice, seed: string): Problem[] => (hasEquations(skill) ? [makeProblem(skill, createRng(seed), fact)] : []);
  const { tasks, tens } = offeredIn(bridge.SKILLS_USED, (practice, level, seed) =>
    bridge.bridgesFor(() => problem(practice, seed), level, createRng(seed)).flatMap((one) => ('stock' in one ? [one.stock] : [])));
  expect(tasks).toBeGreaterThan(8000);
  expect(tens).toEqual([]);
});

it('offers what makes the sum among others, and refuses a 10', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const { offered, at } = offer(createRng(seed), { needed: [8, 7], size: 6, most: 20 })!;
    expect(at.map((i) => offered[i])).toEqual([8, 7]);
    expect(offered).toHaveLength(6);
    const { right, all } = waysIn(offered, 15);
    expect(right[2]! / all[2]!).toBeLessThanOrEqual(1 / 8);
  }
  expect(offer(createRng(1), { needed: [10, 5], size: 6, most: 20 })).toBeNull();
});

it('keeps what was right, and always leaves something to find', () => {
  const offered = [8, 7, 9, 6, 3, 17];
  expect(nearestWay(offered, 15, [2, 4], [0, 1])).toEqual([2, 3]);
  expect(nearestWay(offered, 15, [5], [0, 1])).toEqual([0, 1]);
  for (let set = 0; set < 64; set += 1) {
    const taken = offered.map((_, i) => i).filter((i) => set & (1 << i));
    const way = nearestWay(offered, 15, taken, [0, 1]);
    expect(sumOf(way.map((i) => offered[i]!))).toBe(15);
    expect(staysOf(offered, way, taken).length).toBeLessThan(way.length);
  }
});
