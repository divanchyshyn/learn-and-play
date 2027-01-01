import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf } from '../../maths';
import { BRIDGES_PER_LEVEL, bridgesFor, build, MOST_EQUAL, problemsIn, SKILLS_USED, toBridge } from './rules';
import type { Bridge, Choice } from './rules';

/** Every way to fill it that a patient player could find. */
function solutions(bridge: Bridge): Choice[] {
  if (bridge.kind === 'carry') return Array.from({ length: MOST_EQUAL }, (_, i) => ({ length: bridge.each, count: i + 1 })).filter((choice) => build(bridge, choice).off === 0);
  if (bridge.kind === 'equal') {
    return bridge.stock.flatMap((length) => Array.from({ length: MOST_EQUAL }, (_, i) => ({ length, count: i + 1 }))).filter((choice) => build(bridge, choice).off === 0);
  }
  return Array.from({ length: 2 ** bridge.stock.length }, (_, set) => ({ beams: bridge.stock.map((_, i) => i).filter((i) => set & (1 << i)) }))
    .filter((choice) => build(bridge, choice).off === 0);
}

describe.each([1, 3, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes bridges that can be built, for 1,000 seeds', (skill) => {
    const most = skill.endsWith('20') ? 20 : 100;
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`${skill} ${seed}`);
      const bridge = toBridge(makeProblem(skill, rng), level, rng);
      if (!bridge) continue;
      made += 1;
      const name = `${skill} ${seed} ${JSON.stringify(bridge)}`;
      const ways = solutions(bridge);
      expect(ways.length, name).toBeGreaterThan(0);
      if (bridge.kind === 'mixed') {
        expect(bridge.gap <= most && bridge.stock.every((n) => n >= 1 && n < bridge.gap - bridge.laid), name).toBe(true);
        expect(bridge.stock.length, name).toBeGreaterThanOrEqual(3);
        // One beam alone is never the answer: that would be picking, not adding.
        expect(ways.every((way) => 'beams' in way && way.beams.length >= 2), name).toBe(true);
        const right = ways.length / 2 ** bridge.stock.length;
        expect(right, name).toBeLessThan(0.3);
      }
      for (const way of ways) {
        const problems = problemsIn(bridge, way);
        expect(problems.length >= 1 && problems.length <= 2, name).toBe(true);
      }
    }
    expect(made).toBeGreaterThan(500);
  });
});

it('gives a new player a full level inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const bridges = bridgesFor((count) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng }), 1, rng);
    expect(bridges).toHaveLength(BRIDGES_PER_LEVEL);
    expect(bridges.every((bridge) => bridge.kind === 'mixed' && bridge.gap <= 20), String(seed)).toBe(true);
  }
});

it('says how much is missing, or too much', () => {
  const bridge: Bridge = { kind: 'mixed', gap: 15, laid: 0, stock: [8, 7, 5, 9], most: 1, as: 'missing' };
  expect(build(bridge, { beams: [0, 2] })).toEqual({ total: 13, off: -2 });
  expect(build(bridge, { beams: [0, 3] })).toEqual({ total: 17, off: 2 });
  expect(build(bridge, { beams: [1, 0] })).toEqual({ total: 15, off: 0 });
  expect(problemsIn(bridge, { beams: [1, 0] })).toEqual([problemOf('plus', 7, 8, 'b')]);
  // The same beams, practised as the problem the bridge was made from.
  expect(problemsIn({ ...bridge, as: 'plus' }, { beams: [1, 0] })).toEqual([problemOf('plus', 7, 8)]);
  expect(problemsIn({ ...bridge, as: 'minus' }, { beams: [1, 0] })).toEqual([problemOf('minus', 15, 7)]);
});

it('counts what is laid already', () => {
  const bridge: Bridge = { kind: 'mixed', gap: 40, laid: 12, stock: [20, 8, 9, 18], most: 2, as: 'missing' };
  expect(build(bridge, { beams: [0, 1] }).off).toBe(0);
  expect(problemsIn(bridge, { beams: [0, 1] })).toEqual([problemOf('plus', 12, 20), problemOf('plus', 32, 8, 'b')]);
});

it('accepts equal beams of any length that fits', () => {
  const bridge: Bridge = { kind: 'equal', gap: 56, laid: 0, stock: [5, 7, 8], as: 'times' };
  expect(build(bridge, { length: 8, count: 7 }).off).toBe(0);
  expect(build(bridge, { length: 7, count: 8 }).off).toBe(0);
  expect(build(bridge, { length: 5, count: 11 }).off).toBe(-1);
});

it('carries as many tonnes as the beams do together', () => {
  expect(build({ kind: 'carry', weight: 28, each: 4 }, { length: 4, count: 6 })).toEqual({ total: 24, off: -4 });
});
