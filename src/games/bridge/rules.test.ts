import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf } from '../../maths';
import { waysIn } from '../offer';
import { afterMiss, BRIDGES_PER_LEVEL, bridgesFor, build, practisedIn, rightChoice, SKILLS_USED, toBridge } from './rules';
import type { Mixed } from './rules';
import { choices, luckOf } from './simulate';
import { lessonFor, WORDS } from './words';

const { task } = WORDS.nb;

const luck: number[] = [];
/** How often luck is right, for each kind: all of it, how many there were, and the most. */
const kinds = new Map<string, [number, number, number]>();
describe.each([1, 3, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes bridges that can be built, for 1,000 seeds', (skill) => {
    const max = skill.endsWith('20') ? 20 : 100;
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`${skill} ${seed}`);
      const bridge = toBridge(makeProblem(skill, rng), level, rng);
      if (!bridge) continue;
      made += 1;
      const name = JSON.stringify(bridge);
      const ways = choices(bridge).filter((choice) => build(bridge, choice) === 'right');
      if (ways.length === 0) throw new Error(name);
      const [first, second] = luckOf(bridge);
      const alone = bridge.kind === 'mixed' && ways.some((way) => 'beams' in way && way.beams.length === 1);
      if (!(first <= (alone ? 1 / 6 : 1 / 8) + 1e-9) || !(second <= 1 / 3 + 1e-9)) throw new Error(`${first} ${second} ${name}`);
      luck.push(first);
      const [all, count, top] = kinds.get(bridge.kind) ?? [0, 0, 0];
      kinds.set(bridge.kind, [all + first, count + 1, Math.max(top, first)]);
      if (bridge.kind === 'mixed') {
        const { stock } = bridge;
        if (stock.includes(10) || stock.length < 6 || stock.some((n) => n < 1 || n > max)) throw new Error(name);
        const { right, alike } = waysIn(stock, bridge.gap - bridge.laid);
        const fewest = right.findIndex((count) => count > 0);
        if (!(alike[fewest]! > (fewest === 1 ? 1 : 0) || alike[2]! > 0)) throw new Error(name);
      }
      if (bridge.kind === 'equal' && (bridge.stock.includes(10) || bridge.stock.length !== 4 || new Set(bridge.stock).size !== 4)) throw new Error(name);
      if (bridge.kind === 'cut' && (bridge.gap < 3 || bridge.gap * 4 < bridge.beam || bridge.problem.answer !== bridge.beam - bridge.gap)) throw new Error(name);
      for (const way of ways.slice(0, 3)) {
        const told = practisedIn(bridge, way);
        if (told.length < 1 || told.length > 3) throw new Error(name);
      }
      if (seed % 10 === 0) {
        const miss = choices(bridge).find((choice) => build(bridge, choice) !== 'right')!;
        const start = afterMiss(bridge, miss);
        if (build(bridge, start) === 'right' || build(bridge, rightChoice(bridge, start)) !== 'right') throw new Error(name);
        lessonFor(bridge, start, 'nb');
      }
    }
    expect(made).toBeGreaterThan(500);
  });
});

it('says how likely a blind try is', () => {
  const middle = luck.reduce((sum, n) => sum + n, 0) / luck.length;
  console.log(`Brua: a blind first try is right ${(100 * middle).toFixed(1)} % of the time, at most ${(100 * Math.max(...luck)).toFixed(1)} %. ${[...kinds].map(([kind, [all, count, top]]) => `${kind} ${(100 * all / count).toFixed(1)} % (at most ${(100 * top).toFixed(1)} %)`).join(', ')}`);
  expect(middle).toBeLessThan(0.1);
});

it('gives a new player a full level of different bridges inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const bridges = bridgesFor((count) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng }), 1, rng);
    expect(bridges).toHaveLength(BRIDGES_PER_LEVEL);
    expect(bridges.every((bridge) => (bridge.kind === 'mixed' || bridge.kind === 'cut') && bridge.gap <= 20), String(seed)).toBe(true);
    expect(bridges.some((bridge, i) => i > 0 && task(bridge) === task(bridges[i - 1]!))).toBe(false);
  }
  expect(bridgesFor(() => [], 1, createRng('none'))).toHaveLength(BRIDGES_PER_LEVEL);
});

it('fills an opening, and keeps the beams that were right', () => {
  const bridge: Mixed = { kind: 'mixed', gap: 15, laid: 0, stock: [8, 7, 5, 9], way: [0, 1], problem: null, most: 1 };
  expect(build(bridge, { beams: [0, 2] })).toBe('short');
  expect(build(bridge, { beams: [0, 3] })).toBe('long');
  expect(build(bridge, { beams: [1, 0] })).toBe('right');
  expect(practisedIn(bridge, { beams: [1, 0] })).toEqual([problemOf('plus', 7, 8)]);
  expect(afterMiss(bridge, { beams: [3, 1] })).toEqual({ beams: [1] });
  expect(lessonFor(bridge, { beams: [1] }, 'nb').help.says).toBe('15 i alt. 7 er på plass. Hva mangler?');
});

it('has a beam there already when something is missing', () => {
  const bridge = toBridge(problemOf('plus', 8, 7, 'b'), 1, createRng('laid')) as Mixed;
  expect(bridge).toMatchObject({ kind: 'mixed', gap: 15, laid: 8 });
  expect(task(bridge)).toBe('Åpningen er 15 m. 8 m er bygd. Hvilken bjelke passer?');
  expect(practisedIn(bridge, { beams: bridge.way })).toEqual([problemOf('plus', 8, 7, 'b')]);
});

it('takes equal beams of any length that goes up', () => {
  const problem = problemOf('times', 7, 8);
  const bridge = toBridge(problem, 1, createRng('equal'))!;
  expect(bridge).toMatchObject({ kind: 'equal', gap: 56, length: 8 });
  expect(build(bridge, { length: 8, count: 7 })).toBe('right');
  expect(build(bridge, { length: 7, count: 8 })).toBe('right');
  expect(build(bridge, { length: 5, count: 11 })).toBe('short');
  expect(practisedIn(bridge, { length: 8, count: 7 })).toEqual([problem]);
  expect(practisedIn(bridge, { length: 7, count: 8 })).toEqual([problemOf('times', 8, 7)]);
  expect(afterMiss(bridge, { length: 7, count: 3 })).toEqual({ length: 7, count: 3 });
  expect(afterMiss(bridge, { length: 9, count: 3 })).toEqual({ length: 8, count: 0 });
});

it('carries as much as the beams do together', () => {
  const problem = problemOf('divide', 28, 4);
  expect([6, 7, 8].map((count) => build({ kind: 'carry', weight: 28, each: 4, problem }, { length: 4, count }))).toEqual(['few', 'right', 'many']);
});

it('cuts a beam that is too long', () => {
  const problem = problemOf('minus', 13, 8);
  const bridge = { kind: 'cut', gap: 8, beam: 13, problem } as const;
  expect([6, 5, 4].map((off) => build(bridge, { off }))).toEqual(['short', 'right', 'long']);
  expect(practisedIn(bridge, { off: 5 })).toEqual([problem]);
});
