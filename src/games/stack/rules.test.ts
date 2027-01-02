import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice } from '../../maths';
import { framing } from '../../three/framing';
import { differing, draw, hiddenIn, linesOf, sameDrawing } from './drawing';
import type { Stack } from './drawing';
import {
  accepted, answerOf, BUILDS, countOf, edgesOf, EMPTY, filled, isRightStack, keyOf, layersOf, luck, orderOf, put, seenFrom, SIDE, SKILLS, take, tasksFor, TASKS_PER_LEVEL, turned, turnedSquares, unlike, volumeOf,
} from './rules';
import type { Task } from './rules';
import { FACES, viewOf } from './view';

const LEVELS = [1, 2, 3, 4, 5, 6, 7, 12];
const SEEDS = 1000;
const facts = SKILLS.flatMap((skill) => [...skillOf(skill).facts.keys()].map((fact): Practice => ({ skill, fact })));
const stack = (...rows: string[]): Stack => ({ wide: SIDE, deep: SIDE, heights: rows.flatMap((row) => [...row].map(Number)) });

/** Every level over many seeds, with facts of all four skills. */
const played: { level: number; tasks: Task[] }[] = LEVELS.flatMap((level) =>
  Array.from({ length: SEEDS }, (_, seed) => {
    const rng = createRng(`${level} ${seed}`);
    return { level, tasks: tasksFor((count) => Array.from({ length: count }, () => rng.pick(facts)), level, rng) };
  }));
const all = played.flatMap(({ tasks }) => tasks);
const of = <K extends Task['kind']>(kind: K) => all.filter((task): task is Extract<Task, { kind: K }> => task.kind === kind);
const different = <T extends Task>(tasks: readonly T[]): T[] => [...new Map(tasks.map((task) => [keyOf(task), task])).values()];

/** Every stack there can be, by its drawing. */
const byDrawing = new Map<string, { count: number; heights: number[] }>();
for (let n = 0; n < 4 ** 9; n += 1) {
  const heights = Array.from({ length: 9 }, (_, i) => (n >> (2 * i)) & 3);
  const drawing = String.fromCharCode(...draw({ ...EMPTY, heights }).seen);
  const known = byDrawing.get(drawing);
  if (known) known.count += 1;
  else byDrawing.set(drawing, { count: 1, heights });
}
const alike = (one: Stack): number => byDrawing.get(String.fromCharCode(...draw(one).seen))!.count;

describe('the drawing', () => {
  it('shows one container as three sides, on nine squares', () => {
    const drawing = draw(stack('000', '010', '000'));
    const shown = [1, 2, 3, 4].map((what) => drawing.seen.filter((seen) => seen === what).length);
    // It covers six triangles of the ground.
    expect(shown).toEqual([12, 2, 2, 2]);
    expect(hiddenIn(stack('000', '010', '000'), drawing)).toBe(0);
  });

  it('draws each line once, and only where something changes', () => {
    const bare = linesOf(draw(EMPTY));
    expect(bare).toHaveLength(24);
    expect(bare.every(({ ground }) => ground)).toBe(true);
    const lines = linesOf(draw(stack('111', '111', '111')));
    expect(new Set(lines.map(({ from, to }) => `${from} ${to}`)).size).toBe(lines.length);
    // The nine tops, and two walls that share the edge between them. Nothing of the ground is seen.
    expect(lines).toHaveLength(24 + 6 + 7);
  });

  it('finds what is hidden, and what is different', () => {
    const tall = stack('220', '220', '000');
    expect(hiddenIn(tall, draw(tall))).toBe(1);
    expect(differing(draw(tall), draw(tall))).toEqual([]);
    // One more on top: its three sides, where there was none of them.
    expect(differing(draw(stack('000', '000', '001')), draw(stack('000', '000', '002'))).length).toBeGreaterThanOrEqual(4);
  });

  it('turns all the way around in four quarters', () => {
    const one = stack('123', '010', '000');
    expect(turned(one).heights).toEqual(stack('300', '210', '100').heights);
    expect(turned(one, 4)).toEqual(one);
    expect(turned(one, -1)).toEqual(turned(one, 3));
    expect(turnedSquares(1)).toEqual([2, 5, 8, 1, 4, 7, 0, 3, 6]);
  });
});

describe('building', () => {
  it('puts on top, takes the top one, and stops at the ground and the top', () => {
    let now: Stack | null = EMPTY;
    for (let i = 1; i <= 3; i += 1) expect((now = put(now!, 4))!.heights[4]).toBe(i);
    expect(put(now!, 4)).toBeNull();
    expect(take(now!, 4)!.heights[4]).toBe(2);
    expect(take(EMPTY, 4)).toBeNull();
  });

  it('sees a stack from the front, the right and above', () => {
    const one = stack('300', '010', '002');
    expect(seenFrom(one, 'front')).toEqual([3, 1, 2]);
    // From the right, what is nearest the front is to the left.
    expect(seenFrom(one, 'right')).toEqual([2, 1, 3]);
    expect(seenFrom(one, 'above')).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  });

  it('builds the lowest layer first', () => {
    const one = stack('200', '010', '000');
    expect(orderOf(one)).toEqual([0, 4, 0]);
    expect(layersOf(one)).toEqual([2, 1]);
  });

  it('fills a hold from below, row by row', () => {
    const size = { long: 4, wide: 3, high: 2 };
    expect(filled(size, 14).heights).toEqual([2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]);
    expect(edgesOf(size).heights).toEqual([2, 1, 1, 1, 1, 0, 0, 0, 1, 0, 0, 0]);
  });
});

describe('the tasks', () => {
  it('has something for every fact of its skills', () => {
    for (const practice of facts) for (const level of LEVELS) {
      const [task] = tasksFor(() => [practice], level, createRng(practice.fact));
      expect(task!.practice).toBe(practice);
      expect(task!.kind).toBe(practice.skill);
    }
  });

  it('never asks the same twice in a row, also from one level to the next', () => {
    for (const { tasks } of played) {
      expect(tasks).toHaveLength(TASKS_PER_LEVEL);
      tasks.forEach((task, i) => i > 0 && expect(keyOf(task)).not.toBe(keyOf(tasks[i - 1]!)));
    }
    const same: Practice = { skill: 'build', fact: 'build/row' };
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const [first] = tasksFor(() => [same], 1, createRng(seed));
      expect(keyOf(tasksFor(() => [same], 1, createRng(seed), first)[0]!)).not.toBe(keyOf(first!));
    }
  });

  it('takes its own stack as right, and nothing that looks different', () => {
    for (const task of different([...of('build'), ...of('views')])) {
      expect(isRightStack(task, task.stack)).toBe(true);
      expect(isRightStack(task, EMPTY)).toBe(false);
      if (task.kind === 'views') expect(unlike(task, EMPTY)).toEqual([...task.given]);
    }
  });

  it('asks for 3 to 8 containers, and accepts every stack with the same drawing', () => {
    const builds = different(of('build'));
    expect(builds.length).toBeGreaterThan(200);
    for (const { stack: one, practice } of builds) {
      expect(countOf(one)).toBeGreaterThanOrEqual(3);
      expect(countOf(one)).toBeLessThanOrEqual(8);
      // Found in another way among all the stacks there can be.
      expect(accepted(one)).toHaveLength(alike(one));
      expect(accepted(one).every((other) => sameDrawing(draw(one), draw(other)))).toBe(true);
      if (practice.fact !== 'build/two-deep') expect(hiddenIn(one, draw(one)) > 0).toBe(practice.fact === 'build/hidden');
    }
    for (const patterns of Object.values(BUILDS)) expect(patterns.length).toBeGreaterThanOrEqual(3);
  });

  it('has one answer only when containers are to be counted, and it can be worked out from what is seen', () => {
    const counts = different(of('cubes'));
    expect(counts.length).toBeGreaterThan(300);
    for (const task of counts) {
      expect(alike(task.stack)).toBe(1);
      expect(layersOf(task.stack).reduce((sum, n) => sum + n, 0)).toBe(answerOf(task));
      expect(answerOf(task)).not.toBe(10);
    }
    for (const fact of ['one-hidden', 'two-hidden', 'many-hidden']) {
      for (const { stack: one } of counts.filter(({ practice }) => practice.fact === `cubes/${fact}`)) {
        const hidden = hiddenIn(one, draw(one));
        if (fact === 'many-hidden') expect(hidden).toBeGreaterThanOrEqual(4);
        else expect(hidden).toBe(fact === 'one-hidden' ? 1 : 2);
      }
    }
  });

  it('shows the top of every stack, and every bare square, also in the real picture of the scene', () => {
    for (const aspect of [0.72, 1, 1.45]) {
      const { position } = framing(viewOf('cubes'), 35, aspect);
      // From the world to the squares, which are turned by 45 degrees in the scene, and the scene by `FACES`.
      position.applyAxisAngle(new Vector3(0, 1, 0), ((45 - FACES) * Math.PI) / 180);
      for (const { stack: { heights } } of different(of('cubes'))) {
        heights.forEach((height, i) => {
          const [cx, cz] = [i % SIDE, Math.floor(i / SIDE)];
          let seen = 0;
          for (const fx of [0.15, 0.5, 0.85]) for (const fz of [0.15, 0.5, 0.85]) {
            const from = [cx + fx, height, cz + fz] as const;
            // The eye in containers, measured from the corner of the ground at the back.
            const way = [position.x / 2.5 + 1.5 - from[0], position.y / 2.5 - from[1], position.z / 2.5 + 1.5 - from[2]] as const;
            let free = true;
            for (let t = 0.0005; t < 0.5 && free; t += 0.001) {
              const [x, y, z] = [Math.floor(from[0] + way[0] * t), from[1] + way[1] * t, Math.floor(from[2] + way[2] * t)];
              if (x >= 0 && x < SIDE && z >= 0 && z < SIDE && (x !== cx || z !== cz) && y < heights[z * SIDE + x]!) free = false;
            }
            if (free) seen += 1;
          }
          expect(seen, `${heights.join('')} square ${i}`).toBeGreaterThanOrEqual(3);
        });
      }
    }
  });

  it('fills a hold of two digits at most, and never with 10', () => {
    const holds = different(of('volume'));
    expect(holds.length).toBeGreaterThan(20);
    for (const task of holds) {
      const answer = answerOf(task);
      expect(answer).toBe(volumeOf(task.size));
      expect(answer).toBeGreaterThan(countOf(edgesOf(task.size)));
      expect(answer).toBeLessThanOrEqual(60);
      expect(answer).not.toBe(10);
      expect(countOf(filled(task.size, answer))).toBe(answer);
      expect(new Set(filled(task.size, answer).heights).size).toBe(1);
    }
  });

  it('is right by chance at most one time in ten', () => {
    const highest = Math.max(...different(all).map(luck));
    expect(highest).toBeLessThanOrEqual(0.1);
    // Worked out by counting, and here by pressing.
    const rng = createRng('blind');
    for (const task of different(of('views')).slice(0, 12)) {
      const presses = countOf(task.stack);
      let right = 0;
      for (let i = 0; i < 4000; i += 1) {
        let now = EMPTY;
        for (let k = 0; k < presses; k += 1) now = put(now, rng.int(0, 8)) ?? now;
        if (isRightStack(task, now)) right += 1;
      }
      expect(right / 4000).toBeLessThanOrEqual(luck(task) + 0.02);
    }
  });
});
