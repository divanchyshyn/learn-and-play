import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, skillOf } from '../../maths';
import { allPaths, drive, extend, SKILLS_USED, yardFor, yardsFor, YARDS_PER_LEVEL } from './rules';
import type { Yard } from './rules';

/** 1,000 seeds for every skill, spread over the sizes of yard. */
describe.each([1, 3, 6, 10])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes yards that can be solved, but not by the shortest way alone', (skill) => {
    let made = 0;
    for (let seed = level; seed < 1000; seed += 4) {
      const rng = createRng(`${skill} ${seed}`);
      const problem = makeProblem(skill, rng);
      const yard = yardFor(problem, level, rng);
      if (!yard) continue;
      made += 1;
      const name = `${skill} ${seed}`;
      const most = skillOf(skill).max;
      expect(yard.full <= most && yard.charge <= yard.full && yard.goal >= 1 && yard.goal <= yard.full, name).toBe(true);
      const paths = allPaths(yard);
      const right = paths.filter((path) => {
        const { arrived, off } = drive(yard, path);
        return arrived && off === 0;
      });
      expect(right.length, name).toBeGreaterThan(0);
      expect(right.length / paths.length, name).toBeLessThanOrEqual(0.3);
      const shortest = Math.min(...paths.map((path) => path.length));
      expect(right.filter((path) => path.length === shortest).length, name).toBeLessThan(paths.filter((path) => path.length === shortest).length / 2);
      const wrong = paths.filter((path) => {
        const { arrived, off, problems, charges } = drive(yard, path);
        return arrived && off !== 0 && problems.length === path.length - 2 && charges.every(Number.isInteger);
      });
      expect(wrong.length, name).toBeGreaterThanOrEqual(2);
      // At least one way practises the chosen problem, and only numbers that are open.
      expect(right.some((path) => {
        const { problems } = drive(yard, path);
        return problems.length === path.length - 2 && problems[0]!.answer === problem.answer && problems.every(({ a, c }) => a <= yard.full && c <= yard.full);
      }), name).toBe(true);
    }
    expect(made).toBeGreaterThan(220);
  }, 20_000);
});

it('gives a new player a full level inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const yards = yardsFor((count) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng }), 1, rng);
    expect(yards).toHaveLength(YARDS_PER_LEVEL);
    expect(yards.every((yard) => yard.full === 20 && yard.tiles.every((tile) => !tile || tile === 'wall' || 'by' in tile)), String(seed)).toBe(true);
  }
});

describe('driving', () => {
  // S is tile 2, the station is tile 1.
  const yard: Yard = { wide: 2, high: 2, tiles: [{ by: -3 }, null, null, { times: 2 }], start: 2, station: 1, charge: 7, goal: 4, full: 20 };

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

it('has large yards when an adult has opened only the largest numbers', () => {
  const choose: Parameters<typeof yardsFor>[0] = (count, skills = SKILLS_USED) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED), switches: { plus1000: true, minus1000: true } }, skills, count, rng: createRng('large') });
  const fulls = Array.from({ length: 50 }, (_, seed) => yardsFor(choose, 5, createRng(seed))).flat().map(({ full }) => full);
  expect(fulls).toContain(1000);
});
