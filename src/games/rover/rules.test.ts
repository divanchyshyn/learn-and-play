import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, skillOf } from '../../maths';
import { allPaths, chainOf, drive, extend, isRightWay, knownOf, MOST_BLIND, sizeFor, SKILLS_USED, yardFor, yardsFor, YARDS_PER_LEVEL } from './rules';
import type { Yard } from './rules';

/** 1,000 seeds for every size of yard, spread over the skills. */
describe.each([1, 5, 10, 15])('level %i', (level) => {
  it('makes yards that can be solved, and not by picking a way at random', () => {
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const skill = SKILLS_USED[seed % SKILLS_USED.length]!;
      const rng = createRng(`${skill} ${seed}`);
      const problem = makeProblem(skill, rng);
      const yard = yardFor(problem, level, rng);
      if (!yard) continue;
      made += 1;
      const name = `${skill} ${seed}`;
      expect([yard.wide, yard.high], name).toEqual(sizeFor(level).slice(0, 2));
      expect(yard.full <= skillOf(skill).max && yard.charge <= yard.full && yard.goal >= 1 && yard.goal <= yard.full && yard.goal !== 10, name).toBe(true);
      for (const tile of yard.tiles) if (tile && tile !== 'wall' && 'by' in tile) expect(Math.abs(tile.by), name).not.toBe(10);
      const paths = allPaths(yard);
      const right = paths.filter((path) => isRightWay(yard, path));
      expect(paths.length, name).toBeGreaterThanOrEqual(10);
      expect(right.length, name).toBeGreaterThan(0);
      expect(right.length / paths.length, name).toBeLessThanOrEqual(MOST_BLIND);
      const shortest = Math.min(...paths.map((path) => path.length));
      const short = paths.filter((path) => path.length === shortest);
      expect(right.filter((path) => path.length === shortest).length / short.length, name).toBeLessThanOrEqual(0.2);
      // Every way that counts is right by the rules: one that is not accepted does not exist.
      expect(isRightWay(yard, yard.way), name).toBe(true);
      // The last digit alone does not decide.
      expect(paths.some((path) => {
        const { arrived, off, charges } = drive(yard, path);
        return arrived && off !== 0 && charges.at(-1)! % 10 === yard.goal % 10;
      }), name).toBe(true);
      const { problems } = drive(yard, yard.way);
      expect(problems.length === yard.way.length - 2 && problems[0]!.answer === problem.answer, name).toBe(true);
      expect(problems.every(({ a, c }) => a <= yard.full && c <= yard.full), name).toBe(true);
    }
    expect(made).toBeGreaterThan(800);
  }, 30_000);
});

it('grows: the first yards are small, with twelve ways, and the sum is short', () => {
  expect(sizeFor(1)).toEqual([3, 3, 0]);
  for (let seed = 0; seed < 100; seed += 1) {
    const rng = createRng(seed);
    const yard = yardFor(makeProblem('plus20', rng), 1, rng);
    if (!yard) continue;
    expect(allPaths(yard)).toHaveLength(12);
    expect(yard.way.length - 2).toBeLessThanOrEqual(5);
  }
});

const fresh = (seed: number | string) => (count: number) =>
  chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng: createRng(seed) });

it('gives a new player a full level inside 20, for 1,000 seeds, never the same yard twice in a row', () => {
  let before = '';
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const yards = yardsFor(fresh(seed), 1, rng);
    expect(yards).toHaveLength(YARDS_PER_LEVEL);
    expect(yards.every((yard) => yard.full === 20 && yard.tiles.every((tile) => !tile || tile === 'wall' || 'by' in tile)), String(seed)).toBe(true);
    for (const yard of yards) {
      const now = JSON.stringify([yard.tiles, yard.charge, yard.goal]);
      expect(now, String(seed)).not.toBe(before);
      before = now;
    }
  }
}, 30_000);

describe('driving', () => {
  // S is tile 2, the station is tile 1.
  const yard: Yard = { wide: 2, high: 2, tiles: [{ by: -3 }, null, null, { times: 2 }], start: 2, station: 1, charge: 7, goal: 4, full: 20, way: [2, 0, 1] };

  it('counts along the path', () => {
    expect(drive(yard, [2, 0, 1])).toMatchObject({ charges: [7, 4, 4], arrived: true, off: 0 });
    expect(drive(yard, [2, 3, 1])).toMatchObject({ charges: [7, 14, 14], arrived: true, off: 10 });
    expect(drive(yard, [2, 3, 1]).problems[0]).toMatchObject({ skill: 'doubles', fact: 'double:7', answer: 14 });
  });

  it('stops where the battery is empty', () => {
    expect(drive({ ...yard, charge: 2 }, [2, 0, 1])).toEqual({ charges: [2, 0], arrived: false, off: -4, problems: [] });
  });

  it('plans one tile at a time, and goes back', () => {
    expect(extend(yard, [2], 1)).toEqual([2]);
    expect(extend(yard, [2], 0)).toEqual([2, 0]);
    expect(extend(yard, [2, 0, 1], 2)).toEqual([2]);
    expect(extend(yard, [2, 0, 1], 3)).toEqual([2, 0, 1]);
  });
});

it('works out the first half of a way for the help, never all of it, and stops where the sum stops', () => {
  const yard: Yard = { wide: 5, high: 1, tiles: [null, { by: 3 }, { by: -4 }, { by: 5 }, null], start: 0, station: 4, charge: 2, goal: 6, full: 20, way: [0, 1, 2, 3, 4] };
  const chain = chainOf(yard, yard.way);
  expect(chain.map(({ after }) => after)).toEqual([5, 1, 6]);
  expect(knownOf(chain)).toBe(2);
  expect(knownOf(chainOf({ ...yard, tiles: [null, { by: -3 }, { by: 4 }, { by: 5 }, null] }, yard.way))).toBe(0);
  expect(knownOf(chainOf({ ...yard, charge: 19 }, yard.way))).toBe(0);
  expect(knownOf(chain.slice(0, 1))).toBe(0);
});

it('has large yards when an adult has opened only the largest numbers', () => {
  let asked = 0;
  const choose: Parameters<typeof yardsFor>[0] = (count, skills = SKILLS_USED) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED), switches: { plus1000: true, minus1000: true } }, skills, count, rng: createRng(`large ${asked++}`) });
  const fulls = Array.from({ length: 50 }, (_, seed) => yardsFor(choose, 5, createRng(seed))).flat().map(({ full }) => full);
  expect(fulls).toContain(1000);
});
