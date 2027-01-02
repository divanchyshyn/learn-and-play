import { describe, expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice, SkillId } from '../../maths';
import { firstJump, helpRound, inSight, LEVELS, lookOf, MOST, MOST_FLAGS, repairs, ROW, secondTry, SIGNS, SKILLS_USED, taskOf, tasksFor, waysToGoOn } from './rules';
import type { FaultTask, NumberTask, RepeatTask, Task } from './rules';

const SEEDS = 1000;
const factsOf = (skill: SkillId): Practice[] => [...skillOf(skill).facts.keys()].map((fact) => ({ skill, fact }));
const levels = Array.from({ length: LEVELS }, (_, i) => i + 1);

/** One task for each seed, taking the facts of these skills in turn. */
const many = (skills: readonly SkillId[], level: number): Task[] => {
  const facts = skills.flatMap(factsOf);
  return Array.from({ length: SEEDS }, (_, seed) => taskOf(facts[seed % facts.length]!, level, createRng(`${level}-${seed}`)));
};

describe.each(levels)('level %i', (level) => {
  it('goes on with a line in one way only', () => {
    for (const task of many(['repeat'], level) as RepeatTask[]) {
      expect(task.line.length).toBeLessThanOrEqual(MOST_FLAGS);
      expect(task.gaps.length).toBeGreaterThanOrEqual(3);
      expect(task.gaps.length).toBeLessThanOrEqual(4);
      // At least two whole rounds are in sight.
      expect(task.line.length - task.gaps.length).toBeGreaterThanOrEqual(2 * task.round);
      const holed = task.line.map((sign, i) => (task.gaps.includes(i) ? null : sign));
      expect(waysToGoOn(holed)).toEqual([task.line.join(' ')]);
      // Two whole rounds are in sight on one side, and the hole is in the middle where the sort says so.
      expect(inSight(holed)).toBeGreaterThanOrEqual(2 * task.round);
      const middle = task.practice.fact.endsWith('-gap');
      if (middle) {
        expect(task.gaps[0]).toBeGreaterThanOrEqual(2);
        expect(task.gaps.at(-1)).toBeLessThanOrEqual(task.line.length - 3);
      } else expect(task.gaps.at(-1)).toBe(task.line.length - 1);
      // The locker has every flag of the pattern and one that does not belong.
      const used = new Set(task.line);
      expect(task.locker).toHaveLength(used.size + 1);
      expect(task.locker).toEqual(expect.arrayContaining([...used]));
      // Who hoists any flags of the locker is right at most 1 time in 10.
      expect(task.locker.length ** task.gaps.length).toBeGreaterThanOrEqual(10);
      expect(task.gaps).toEqual(task.gaps.map((_, i) => task.gaps[0]! + i));
    }
  });

  it('has one flag wrong, and one way to set it right', () => {
    for (const task of many(['fault'], level) as FaultTask[]) {
      expect(task.shown.length).toBeLessThanOrEqual(MOST_FLAGS);
      expect(task.shown.filter((sign, i) => sign !== task.truth[i])).toHaveLength(1);
      expect(task.shown[task.at]).not.toBe(task.truth[task.at]);
      expect(Math.max(task.at, task.shown.length - 1 - task.at)).toBeGreaterThanOrEqual(2 * task.round);
      expect(repairs(task.shown)).toEqual([{ at: task.at, sign: task.truth[task.at] }]);
      expect(task.locker).toContain(task.truth[task.at]);
      expect(task.shown.length * (task.locker.length - 1)).toBeGreaterThanOrEqual(10);
    }
  });

  it('has numbers that can only be filled in one way', () => {
    for (const task of many(['skip2', 'skip5', 'skip10', 'grow'], level) as NumberTask[]) {
      const { values, hidden, practice } = task;
      expect(values.every((n) => Number.isInteger(n) && n >= 0 && n <= MOST), lookOf(task)).toBe(true);
      expect(hidden[0]).toBeLessThan(hidden[1]);
      expect(hidden.every((i) => values[i]! > 0)).toBe(true);
      expect(values.length).toBeLessThanOrEqual(7);
      expect(answers(task), `${practice.fact}: ${lookOf(task)}`).toEqual([hidden.map((i) => values[i]).join()]);
    }
  });

  it('draws a jump and a round that do not tell the answer', () => {
    for (const task of many(['skip2', 'skip5', 'skip10', 'grow'], level) as NumberTask[]) {
      const from = firstJump(task);
      expect(task.hidden).not.toContain(from);
      expect(task.hidden).not.toContain(from + 1);
      const jump = Math.abs(task.values[from + 1]! - task.values[from]!);
      for (const i of task.hidden) expect(task.values[i]).not.toBe(jump);
    }
    for (const task of many(['repeat', 'fault'], level) as (RepeatTask | FaultTask)[]) {
      const [from, to] = helpRound(task);
      expect(to - from + 1).toBe(task.round);
      expect(Math.floor(from / ROW)).toBe(Math.floor(to / ROW));
      for (let i = from; i <= to; i += 1) {
        if (task.kind === 'fault') expect(i).not.toBe(task.at);
        else expect(task.gaps).not.toContain(i);
      }
    }
  });
});

/**
 * Every pair of numbers that fits what is lit, by a rule that somebody could think of: the same step each time, a step that
 * grows evenly, doubling or halving, or two steps that take turns. A rule counts when more boards speak for it than it takes to make it.
 */
function answers({ values, hidden }: NumberTask): string[] {
  const lit = values.map((n, i) => [i, n] as const).filter(([i]) => !hidden.includes(i));
  const found = new Set<string>();
  const tryRule = (at: (i: number) => number, needed: number) => {
    if (lit.length > needed && lit.every(([i, n]) => at(i) === n)) found.add(hidden.map(at).join());
  };
  for (let start = 0; start <= 99; start += 1) {
    for (let step = -50; step <= 50; step += 1) {
      tryRule((i) => start + step * i, 2);
      for (const more of [-3, -2, -1, 1, 2, 3]) tryRule((i) => start + step * i + (more * i * (i - 1)) / 2, 3);
    }
    tryRule((i) => start * 2 ** i, 2);
    tryRule((i) => start / 2 ** i, 2);
    for (let one = 1; one <= 9; one += 1) {
      for (let other = 1; other <= 9; other += 1) {
        if (one !== other) tryRule((i) => start + one * Math.ceil(i / 2) + other * Math.floor(i / 2), 4);
      }
    }
  }
  return [...found];
}

/** Every first try and every second that can follow it, each as likely as one who only clicks makes it. */
function secondByHand(choices: number, places: number): number {
  const ways = Array.from({ length: choices ** places }, (_, n) => Array.from({ length: places }, (_, i) => Math.floor(n / choices ** i) % choices));
  const answer = ways[0]!;
  let [failed, then] = [0, 0];
  for (const first of ways) {
    if (first.every((sign, i) => sign === answer[i])) continue;
    failed += 1;
    // What was right stays. For what was wrong, every other choice is as likely.
    let seconds: number[][] = [[]];
    for (const [i, sign] of first.entries()) {
      const next = sign === answer[i] ? [sign] : Array.from({ length: choices }, (_, other) => other).filter((other) => other !== sign);
      seconds = seconds.flatMap((so) => next.map((one) => [...so, one]));
    }
    then += seconds.filter((second) => second.every((sign, i) => sign === answer[i])).length / seconds.length;
  }
  return then / failed;
}

describe('one who only clicks', () => {
  it('has better luck the second time, as what was right stays', () => {
    for (const [choices, places] of [[3, 4], [4, 3], [5, 3], [9, 2]] as const) {
      expect(secondTry(choices, places)).toBeCloseTo(secondByHand(choices, places), 12);
    }
    expect(secondTry(3, 4)).toBeCloseTo(15 / 80, 12);
  });
});

describe('the tasks of a level', () => {
  const only = (skill: SkillId) => (count: number) => Array.from({ length: count }, (_, i) => factsOf(skill)[i % 2]!);

  it('never look like the one before', () => {
    for (const skill of SKILLS_USED) {
      let last = '';
      for (let seed = 0; seed < SEEDS; seed += 1) {
        const tasks = tasksFor(only(skill), 1 + (seed % LEVELS), createRng(seed), 4, last);
        for (const task of tasks) {
          expect(lookOf(task), `${skill} ${seed}`).not.toBe(last);
          last = lookOf(task);
        }
      }
    }
  });

  it('are the same for the same seed', () => {
    expect(tasksFor(only('grow'), 3, createRng('a'))).toEqual(tasksFor(only('grow'), 3, createRng('a')));
  });

  it('uses only flags that there are', () => {
    for (const task of many(['repeat'], 5) as RepeatTask[]) for (const sign of task.line) expect(SIGNS).toContain(sign);
  });
});
