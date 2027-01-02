import { describe, expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice } from '../../maths';
import { away, cameBy, everySpot, FEWEST_FITS, fits, helpFor, isFound, isSwapped, lastOf, placeOf, same, showFor, sizeOf, spotAt, tasksFor, walk, WRECKS_PER_LEVEL } from './rules';
import type { Kind, Mark, Spot, Task } from './rules';
import { pointName, squareName, WORDS } from './words';

const KINDS = ['grid', 'steps', 'distance', 'axes'] as const;
const SEEDS = 1000;
const ALL: Practice[] = KINDS.flatMap((skill) => [...skillOf(skill).facts.keys()].map((fact) => ({ skill, fact })));
const factOf = ({ practice }: Task): string => practice.fact.split('/')[1]!;

/** Levels as a player meets them, with every fact in turn. */
function levels(level: number, seeds: number): Task[][] {
  return Array.from({ length: seeds }, (_, seed) => {
    const rng = createRng(`${level} ${seed}`);
    const mixed = rng.shuffle(ALL);
    return tasksFor((count) => mixed.slice(0, count), level, rng);
  });
}
/** Where a mark leaves only one place, it gives the answer away. */
const ends = (marks: readonly Mark[]): Spot[] => marks.flatMap((mark) => (mark.mark === 'way' && !mark.own ? [mark.to] : mark.mark === 'count' ? [mark.at] : []));

describe.each([1, 3, 5, 7, 20])('level %i', (level) => {
  const all = levels(level, SEEDS);
  const tasks = all.flat();

  it('can always be solved, in exactly one place', () => {
    const wrong = tasks.filter((task) => {
      const { kind, target, boat, legs, pings, size } = task;
      const right = everySpot(task).filter((spot) => isFound(task, spot));
      const solution = kind === 'steps' ? legs.reduce(walk, spotAt(task, boat)!) : kind === 'distance' ? fits(size, pings)[0]! : target;
      return right.length !== 1 || !same(right[0]!, target) || !same(solution, target) || (kind === 'distance' && fits(size, pings).length !== 1);
    });
    expect(wrong).toEqual([]);
    expect(new Set(tasks.map(({ practice }) => practice.fact)).size).toBe(ALL.length);
  });

  it('stays on the chart all the way', () => {
    const size = sizeOf(level);
    const inside = ({ x, y }: Spot): boolean => x >= 0 && y >= 0 && x <= size && y <= size;
    expect(tasks.filter((task) => task.size !== size || !showFor(task).every(({ boat }) => inside(boat)) || !task.pings.every(({ at }) => inside(at)))).toEqual([]);
  });

  it('is found blind less than 1 time in 20, and after the help at most 1 in 4', () => {
    for (const kind of KINDS) expect(1 / everySpot({ kind, size: sizeOf(level) }).length).toBeLessThan(1 / 20);
    // Also for one who does not read, and only follows the squares that are lit. A whole column has at least five.
    const lit = tasks.map((task) => helpFor(task, task.target).filter(({ mark }) => mark === 'square').length).filter((count) => count > 0);
    expect(Math.min(...lit)).toBeGreaterThanOrEqual(FEWEST_FITS);
  });

  it('repeats nothing on one chart, and puts no wreck where the boat is', () => {
    const repeated = all.filter((chart) => {
      const places = chart.map(({ kind, target }) => JSON.stringify(placeOf(kind, target)));
      return new Set(places).size < WRECKS_PER_LEVEL || new Set(chart.map(({ wreck }) => wreck)).size < WRECKS_PER_LEVEL
        || chart.some(({ kind, target, boat }) => same(placeOf(kind, target), boat));
    });
    expect(repeated).toEqual([]);
  });

  it('needs every buoy, and the first is counted on the chart', () => {
    for (const { pings, size } of tasks.filter(({ kind }) => kind === 'distance')) {
      expect(pings[0]!.away).toBeLessThanOrEqual(3);
      expect(pings.length).toBeGreaterThanOrEqual(2);
      for (const ping of pings) expect(fits(size, pings.filter((other) => other !== ping)).length).toBeGreaterThan(1);
    }
  });

  it('never gives the answer in the help, and always shows it in the end', () => {
    for (const task of tasks) {
      const { kind, target, boat } = task;
      const there = placeOf(kind, target);
      const swapped = { x: target.y, y: target.x };
      for (const given of [spotAt(task, boat) ?? { x: 0, y: 0 }, ...(isSwapped(task, swapped) ? [swapped] : [])]) {
        const marks = helpFor(task, given);
        expect(ends(marks).some((at) => same(at, there))).toBe(false);
        expect(marks.some(({ mark }) => mark === 'row' || mark === 'count')).toBe(false);
        expect(marks.filter(({ mark }) => mark === 'square').length).not.toBe(1);
      }
      const shown = showFor(task);
      expect(shown.at(-1)!.boat).toEqual(there);
      expect(shown.length).toBeLessThanOrEqual(18);
    }
  });
});

it('goes on from the last chart without asking for the same place', () => {
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const rng = createRng(seed);
    const deal = (level: number, before?: Task) => tasksFor((count) => rng.shuffle(ALL).slice(0, count), level, rng, before);
    const before = deal(2).at(-1)!;
    const [first] = deal(3, before);
    expect(placeOf(first!.kind, first!.target)).not.toEqual(placeOf(before.kind, before.target));
  }
});

it('makes a whole chart of any fact, also four times the same', () => {
  for (const practice of ALL) for (let seed = 0; seed < 20; seed += 1) {
    expect(tasksFor((count) => Array<Practice>(count).fill(practice), 1 + seed, createRng(seed))).toHaveLength(WRECKS_PER_LEVEL);
  }
});

it('grows from 5 to 8 squares', () => {
  expect([1, 2, 3, 5, 7, 8, 20].map(sizeOf)).toEqual([5, 5, 6, 7, 8, 8, 8]);
});

it('reads a place on the chart as a square, or as the nearest crossing', () => {
  expect(spotAt({ kind: 'grid', size: 5 }, { x: 2.9, y: 0.1 })).toEqual({ x: 2, y: 0 });
  expect(spotAt({ kind: 'axes', size: 5 }, { x: 2.9, y: -0.3 })).toEqual({ x: 3, y: 0 });
  expect(spotAt({ kind: 'grid', size: 5 }, { x: 5.2, y: 1 })).toBeNull();
  expect(lastOf({ kind: 'axes', size: 5 })).toBe(5);
});

const taskOf = (skill: Kind, fact: string, seed = 1, level = 1): Task => tasksFor((count) => Array<Practice>(count).fill({ skill, fact: `${skill}/${fact}` }), level, createRng(seed))[0]!;

it('shows how the own answer was read when it was the wrong way round', () => {
  for (const [kind, fact] of [['grid', 'apart'], ['axes', 'x-larger']] as const) {
    const task = taskOf(kind, fact);
    const swapped = { x: task.target.y, y: task.target.x };
    expect(isSwapped(task, swapped)).toBe(true);
    const own = helpFor(task, swapped).filter((mark) => mark.mark === 'way' && mark.own);
    expect(own.at(-1)).toMatchObject({ to: placeOf(kind, swapped) });
    expect(helpFor(task, { x: 1, y: 1 }).some((mark) => mark.mark === 'way' && mark.own)).toBe(false);
  }
});

it('turns the way back round', () => {
  const task = taskOf('steps', 'way-back');
  const start = cameBy(task.legs).reduce(walk, task.target);
  expect(placeOf('steps', start)).toEqual(task.boat);
  expect(factOf(task)).toBe('way-back');
});

it('never says the answer in the words of the help, nor how far off it was', () => {
  for (const words of [WORDS.nb, WORDS.en]) for (const practice of ALL) for (let seed = 0; seed < 50; seed += 1) {
    const task = taskOf(practice.skill as Kind, practice.fact.split('/')[1]!, seed, 1 + (seed % 8));
    const swapped = { x: task.target.y, y: task.target.x };
    const line = words.help(task, isSwapped(task, swapped) ? swapped : null);
    expect(line).not.toContain(squareName(task.target));
    expect(line).not.toContain(pointName(task.target));
    // Every number in it is in the question too, but for the name of what was chosen.
    const known = words.task(task).match(/\d+/g) ?? [];
    for (const number of line.replace(/^[^.]*(valgte|chose)[^.]*\./, '').match(/\d+/g) ?? []) expect(known).toContain(number);
  }
});

it('counts squares along the grid', () => {
  expect(away({ x: 1, y: 1 }, { x: 3, y: 4 })).toBe(5);
});
