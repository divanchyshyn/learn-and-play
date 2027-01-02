import { describe, expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice } from '../../maths';
import { fillings, isFilled, laid, snap } from './filling';
import type { Put } from './filling';
import { areaOf, boundsOf, edgesOf, quartersIn, sizeOf } from './flat';
import { flipOver, formOf, isHanded, PIECES, turnOn, waysOf, weightOf } from './pieces';
import { isGiven, isRight, keyOf, luck, LUCKY, mirroredCover, NOTHING, paintedOf, PARTS, platesOf, SKILLS, tasksFor, wantedOf } from './rules';
import type { Made, Task } from './rules';
import { isFit, sharesOf, sidesOf } from './sorting';

const LEVELS = 12;
const SEEDS = 1000;
const facts = SKILLS.flatMap((skill) => [...skillOf(skill).facts.keys()].map((fact): Practice => ({ skill, fact })));

/** What a player who knows everything makes. */
function solved(task: Task): Made {
  switch (task.kind) {
    case 'sort': return { ...NOTHING, chosen: wantedOf(task) };
    case 'compose': return { ...NOTHING, puts: fillings(task.hole, task.plates)[0]! };
    case 'mirror': return { ...NOTHING, built: task.wanted.cells };
    case 'parts': return { ...NOTHING, chosen: paintedOf(task).flatMap((count, plate) => Array.from({ length: count }, (_, i) => plate * PARTS + i)) };
    case 'squares': return { ...NOTHING, number: sizeOf(task.hole) };
    case 'make': return { ...NOTHING, plate: platesOf(task)[0]! };
  }
}

describe('tasks', () => {
  it.each(Array.from({ length: LEVELS }, (_, i) => i + 1))('can all be solved, and never by luck, at level %i', (level) => {
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const rng = createRng(seed);
      const some = [rng.pick(facts), rng.pick(facts)];
      const tasks = tasksFor(() => some, level, rng);
      for (const task of tasks) {
        expect(isRight(task, solved(task)), keyOf(task)).toBe(true);
        expect(isRight(task, NOTHING)).toBe(false);
        expect(luck(task)).toBeLessThanOrEqual(LUCKY + 1e-9);
        if (task.kind === 'squares') expect(sizeOf(task.hole)).not.toBe(10);
        if (task.kind === 'make') expect(task.count).not.toBe(10);
      }
      expect(keyOf(tasks[0]!)).not.toBe(keyOf(tasks[1]!));
    }
  }, 60_000);

  it('are made of every fact', () => {
    for (const fact of facts) for (let seed = 0; seed < 60; seed += 1) {
      const [task] = tasksFor(() => [fact], 1 + (seed % LEVELS), createRng(seed));
      expect(task!.practice).toBe(fact);
    }
  });
});

const made = <K extends Task['kind']>(kind: K, fact: string, count = 200): Extract<Task, { kind: K }>[] =>
  Array.from({ length: count }, (_, seed) => tasksFor(() => [facts.find((one) => one.fact === fact)!], 1 + (seed % LEVELS), createRng(seed))[0]!)
    .filter((task): task is Extract<Task, { kind: K }> => task.kind === kind);

describe('sorting', () => {
  const all = facts.filter(({ fact }) => fact.startsWith('shapes/') || fact.includes('/equal-')).flatMap(({ fact }) => made('sort', fact));

  it('knows a plate by its corners, sides and pieces, and nothing is nearly right', () => {
    for (const { rule, plates } of all) for (const plate of plates) {
      expect(isFit(rule, plate)).toBe(plate.fits);
      if (plate.fits) continue;
      const sides = sidesOf(plate);
      if (['square', 'equal-four'].includes(rule) && plate.corners.length === 4) expect(Math.max(...sides) / Math.min(...sides) > 1.25 || rule === 'square').toBe(true);
      if (rule === 'halves' || rule === 'quarters') expect(Math.max(...sharesOf(plate)) / Math.min(...sharesOf(plate))).toBeGreaterThan(1.35);
    }
  });

  it('has 6 to 8 plates, of which 2 to 4 fit, and a square is never said not to be a rectangle', () => {
    for (const task of all) {
      expect(task.plates.length).toBeGreaterThanOrEqual(6);
      expect(task.plates.length).toBeLessThanOrEqual(8);
      expect(wantedOf(task).length).toBeGreaterThanOrEqual(2);
      expect(wantedOf(task).length).toBeLessThanOrEqual(4);
      if (task.rule === 'rectangle') for (const plate of task.plates) expect(isFit('square', plate)).toBe(false);
      for (const { points } of task.plates) for (const [x, y] of points) expect(Math.hypot(x, y)).toBeLessThanOrEqual(1.001);
    }
  });

  it('asks for all of them, and for no other', () => {
    for (const task of all.slice(0, 400)) {
      const right = wantedOf(task);
      expect(isRight(task, { ...NOTHING, chosen: right.slice(1) })).toBe(false);
      expect(isRight(task, { ...NOTHING, chosen: [...right, task.plates.findIndex(({ fits }) => !fits)] })).toBe(false);
    }
  });
});

describe('plates on the grid', () => {
  it('cover what they are, however they lie', () => {
    for (const id of PIECES) for (const way of waysOf(id)) {
      const { points, cells } = formOf(id, way);
      expect(areaOf(points)).toBeCloseTo(weightOf(id));
      expect(cells.reduce((sum, [, , mask]) => sum + quartersIn(mask), 0) / 4).toBe(weightOf(id));
    }
    expect(PIECES.filter(isHanded)).toEqual(['slant', 'ramp']);
    expect(waysOf('square')).toHaveLength(1);
    expect(waysOf('corner')).toHaveLength(4);
    expect(waysOf('ramp')).toHaveLength(8);
  });

  it('turn clockwise and flip as they are seen', () => {
    const way = { turn: 1, flip: false };
    expect(formOf('corner', way).points).toContainEqual([0, 1]);
    // Flipped twice, and turned four times, they are as before.
    for (const id of PIECES) for (const one of waysOf(id)) {
      expect(formOf(id, flipOver(flipOver(one))).key).toBe(formOf(id, one).key);
      expect(formOf(id, turnOn(turnOn(turnOn(turnOn(one))))).key).toBe(formOf(id, one).key);
      const { wide, cells } = formOf(id, one);
      const mirrored = formOf(id, flipOver(one));
      expect(mirrored.cells.map(([x]) => wide - 1 - x).sort()).toEqual(cells.map(([x]) => x).sort());
    }
  });

  it('accepts every way that fills the hole, and no plate lies over another', () => {
    for (const fact of ['compose/three-mixed', 'compose/four', 'compose/five']) for (const task of made('compose', fact, 60)) {
      const edges = edgesOf(task.hole)!;
      expect(edges).toHaveLength(1);
      expect(areaOf(edges[0]!)).toBeCloseTo(sizeOf(task.hole));
      const [, , wide, high] = boundsOf(edges[0]!);
      expect([wide, high]).toEqual([task.hole.wide, task.hole.high]);
      for (const puts of fillings(task.hole, task.plates)) {
        expect(isFilled(task.hole, task.plates, puts)).toBe(true);
        expect(puts.reduce((sum, { plate }) => sum + weightOf(task.plates[plate]!.id), 0)).toBeCloseTo(sizeOf(task.hole));
        expect(isRight(task, { ...NOTHING, puts: puts.slice(1) })).toBe(false);
      }
    }
  });

  it('goes where it is pressed, and into the hole when it can', () => {
    for (const task of made('compose', 'compose/four', 100)) {
      const [puts] = fillings(task.hole, task.plates);
      // Every plate of the answer gets there by pressing one of its own squares.
      let lies: Put[] = [];
      for (const { plate, x, y, ...way } of puts!) {
        const { cells } = formOf(task.plates[plate]!.id, way);
        const found = cells.map(([cx, cy]) => snap(task.hole, task.plates, lies, plate, way, [x + cx, y + cy])).find((put) => put?.x === x && put.y === y);
        expect(found).toBeDefined();
        lies = [...lies, found!];
      }
      expect(isFilled(task.hole, task.plates, lies)).toBe(true);
      const { taken } = laid(task.hole, task.plates, lies);
      expect(taken.reduce((sum, mask) => sum + quartersIn(mask), 0) / 4).toBe(sizeOf(task.hole));
    }
  });
});

describe('the mirror', () => {
  const all = ['upright', 'lying', 'one-step', 'two-steps', 'slanted', 'slanted-steps'].flatMap((fact) => made('mirror', `mirror/${fact}`));

  it('is the same on both sides, and not the same as moving it across', () => {
    for (const task of all) {
      const { given, wanted, upright } = task;
      expect(mirroredCover(given, upright).cells).toEqual(wanted.cells);
      const [x, y] = upright ? [given.wide / 2, 0] : [0, given.high / 2];
      const moved = given.cells.map((_, i) => given.cells[((Math.floor(i / given.wide) + y) % given.high) * given.wide + (((i % given.wide) + x) % given.wide)]!);
      expect(moved).not.toEqual(wanted.cells);
      given.cells.forEach((mask, i) => {
        if (mask > 0) expect(isGiven(task, i)).toBe(true);
        if (wanted.cells[i]! > 0) expect(isGiven(task, i)).toBe(false);
      });
    }
  });

  it('stands as far from the line as the fact says', () => {
    const near = (task: (typeof all)[number]): number => {
      const { wide, high, cells } = task.wanted;
      const distance = (i: number) => (task.upright ? Math.abs((i % wide) + 0.5 - wide / 2) : Math.abs(Math.floor(i / wide) + 0.5 - high / 2)) - 0.5;
      const rows = Array.from({ length: task.upright ? high : wide }, (_, row) => Math.min(...cells.flatMap((mask, i) => (mask && (task.upright ? Math.floor(i / wide) : i % wide) === row ? [distance(i)] : []))));
      return Math.max(...rows);
    };
    for (const task of all) expect(near(task)).toBe(({ 'one-step': 1, 'two-steps': 2, 'slanted-steps': 1 } as Record<string, number>)[task.practice.fact.slice(7)] ?? 0);
    expect(made('mirror', 'mirror/upright').every(({ upright }) => upright)).toBe(true);
    expect(made('mirror', 'mirror/lying').some(({ upright }) => upright)).toBe(false);
  });
});

describe('parts', () => {
  it('are equally large, and as many as asked for hang together in the order they have', () => {
    for (const fact of ['half-square', 'half-rectangle', 'half-circle', 'quarter-square', 'quarter-circle', 'thirds', 'three-quarters']) for (const task of made('parts', `parts/${fact}`, 60)) {
      for (const { points, parts } of task.plates) {
        for (const part of parts) expect(Math.abs(areaOf(part))).toBeCloseTo(Math.abs(areaOf(points)) / parts.length, 5);
        expect(parts.length % task.share.of).toBe(0);
        expect(parts.length).toBeLessThanOrEqual(PARTS);
      }
      // The same number of parts on each plate is never right, and the parts need not be beside each other.
      expect(new Set(paintedOf(task)).size).toBeGreaterThan(1);
      const last = { ...NOTHING, chosen: paintedOf(task).flatMap((count, plate) => Array.from({ length: count }, (_, i) => plate * PARTS + task.plates[plate]!.parts.length - 1 - i)) };
      expect(isRight(task, last)).toBe(true);
    }
  });
});

describe('area', () => {
  it('accepts every plate with so many squares, and only as high as it is said', () => {
    const [task] = made('make', 'area/make').filter(({ count }) => count === 12);
    expect(platesOf(task!)).toEqual([[6, 2], [4, 3], [3, 4]]);
    expect(platesOf({ ...task!, high: 3 })).toEqual([[4, 3]]);
    expect(isRight({ ...task!, high: 3 }, { ...NOTHING, plate: [3, 4] })).toBe(false);
  });

  it('has holes that hang together, with all their rows at one side', () => {
    for (const fact of ['corner-off', 'two-rectangles', 'large']) for (const { hole } of made('squares', `area/${fact}`)) expect(edgesOf(hole)).toHaveLength(1);
  });
});
