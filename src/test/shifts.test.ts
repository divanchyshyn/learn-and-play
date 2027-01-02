import { describe, expect, it } from 'vitest';
import { skillOf, STRANDS } from '../maths';
import type { Strand } from '../maths';
import { LEARNER, play } from './players';
import type { Played, Visits } from './players';
import wellUsed from './saves/well-used.json';

/** What the shifts are made of with the games there are, for those who choose in different ways. */
const SHIFTS = 30;
const ALIKE = ['catapult', 'bridge', 'fishing'];
const CHOOSERS: Readonly<Record<string, NonNullable<Visits['chooses']>>> = {
  'at random': (open, rng) => rng.pick(open),
  'always the first': (open) => open[0]!,
  'always the last': (open) => open.at(-1)!,
  'the same ones whenever they are open': (open) => [...open].sort()[0]!,
  'numbers in flight whenever they are open': (open) => open.find((slug) => ALIKE.includes(slug)) ?? open[0]!,
};

function shiftsOf(tasks: readonly Played[]): Played[][] {
  const shifts: Played[][] = [];
  for (const task of tasks) (shifts[task.shift - tasks[0]!.shift] ??= []).push(task);
  return shifts;
}
const strandsOf = (tasks: readonly Played[]): Set<Strand> => new Set(tasks.flatMap(({ task }) => task.problems.map(({ skill }) => skillOf(skill).strand)));

describe.each(Object.entries(CHOOSERS))('shifts of one who takes %s', (_, chooses) => {
  it('mixes the strands and the games from the very first one', () => {
    for (let seed = 0; seed < 3; seed += 1) {
      const shifts = shiftsOf(play(LEARNER, { tasks: SHIFTS * 12, seed, chooses }).tasks);
      expect(shifts).toHaveLength(SHIFTS);
      shifts.forEach((shift, i) => {
        expect(strandsOf(shift), `shift ${i + 1}`).toContain('number');
        if (i > 0) expect(strandsOf([...shifts[i - 1]!, ...shift]).size, `shifts ${i} and ${i + 1}`).toBe(STRANDS.length);
      });
      const all = shifts.flat();
      const share = (...slugs: string[]): number => all.filter(({ slug }) => slugs.includes(slug)).length / all.length;
      for (const slug of new Set(all.map((task) => task.slug))) expect(share(slug), slug).toBeLessThanOrEqual(1 / 4);
      expect(share(...ALIKE)).toBeLessThanOrEqual(1 / 3);
    }
  }, 60_000);
});

it('gives numbers that suit in each of the first ten shifts of an earlier save', () => {
  const from = JSON.stringify(wellUsed);
  const old = wellUsed.progress.memory;
  for (let seed = 0; seed < 4; seed += 1) {
    const { tasks, progress } = play(LEARNER, { tasks: 120, seed, from });
    shiftsOf(tasks).forEach((shift, i) => {
      const numbers = shift.flatMap(({ task }) => task.problems.map(({ skill }) => skillOf(skill))).filter(({ strand }) => strand === 'number');
      // More than what every new player gets.
      const grown = numbers.filter(({ after }) => after.length > 0).length;
      console.log(`shift ${i + 1}: ${numbers.length} numbers, ${grown} beyond the start, ${[...new Set(numbers.map(({ id }) => id))].join(' ')}`);
      expect(grown, `shift ${i + 1}`).toBeGreaterThan(0);
      expect(grown / numbers.length, `shift ${i + 1}`).toBeGreaterThanOrEqual(0.5);
    });
    const now = progress.store.getState();
    expect(now.memory.opened).toEqual(expect.arrayContaining(old.opened));
    expect(now.kroner).toBeGreaterThanOrEqual(wellUsed.progress.kroner);
    expect(now.vehicles).toMatchObject(Object.fromEntries(Object.entries(wellUsed.progress.vehicles).map(([slug, { launched }]) => [slug, { launched }])));
  }
}, 60_000);
