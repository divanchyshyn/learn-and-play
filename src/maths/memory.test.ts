import { describe, expect, it } from 'vitest';
import { choosePractice, chooseProblems, createRng, emptyMemory, hasEquations, openSkills, problemOf, remember, resting, SKILL_IDS, skillOf, skillProgress, SKILLS, stagesOf } from '.';
import type { Course, How, MathsMemory, Practice, Problem, Skill, SkillId } from '.';

const START: SkillId[] = ['bonds20', 'plus20', 'minus20'];
/** Only what has equations, as if no other game were there. */
const SUMS = SKILL_IDS.filter(hasEquations);
const COURSE: Course = { installed: new Set(SUMS) };
const ALL: Course = { installed: new Set(SKILL_IDS) };
const howOf = (alone: boolean): How => (alone ? 'alone' : 'helped');
/** A memory where every fact of these skills is this strong. */
const knowing = (skills: readonly Skill[], strength = 5): MathsMemory => ({
  ...emptyMemory(),
  facts: Object.fromEntries(skills.flatMap(({ facts }) => [...facts.keys()].map((fact) => [fact, { strength, last: 0 }]))),
});
/** Solves one thing in one way. */
const after = (memory: MathsMemory, problem: Practice, how: How, course = COURSE): MathsMemory => remember(memory, [{ problem, how }], course);

/** Solves problems one at a time and returns the memory, with how many it took until `until` was true. */
function play(count: number, knows: (problem: Problem, seed: number) => boolean, skills: readonly SkillId[] = SUMS, until?: (memory: MathsMemory) => boolean) {
  let memory = emptyMemory();
  const asked: Problem[] = [];
  for (let seed = 0; seed < count && !until?.(memory); seed += 1) {
    const [problem] = chooseProblems({ memory, course: COURSE, skills, count: 1, rng: createRng(seed) });
    asked.push(problem!);
    memory = after(memory, problem!, howOf(knows(problem!, seed)));
  }
  return { memory, asked };
}

describe('remember', () => {
  const sum = problemOf('plus', 7, 8);

  it('lets a fact stick when it is solved again after a pause, not at once', () => {
    let memory = after(emptyMemory(), sum, 'alone');
    const first = memory.facts['7+8']!.strength;
    memory = after(memory, sum, 'alone');
    expect(memory.facts['7+8']!.strength).toBe(first);
    memory = after({ ...memory, solved: memory.solved + 20 }, sum, 'alone');
    expect(memory.facts['7+8']!.strength).toBe(first + 1);
  });

  it.each([
    // What it was, how it ended, what it becomes. Null is a fact that is new.
    ['helped', [[null, 1], [0, 1], [1, 1], [2, 1], [3, 2], [5, 4]]],
    ['shown', [[null, 0], [1, 0], [2, 0], [3, 1], [5, 3]]],
  ] as const)('moves a fact the right way when it ended %s', (how, steps) => {
    for (const [before, then] of steps) {
      const memory = before === null ? emptyMemory() : { ...emptyMemory(), facts: { '7+8': { strength: before, last: 0 } } };
      expect(after(memory, sum, how).facts['7+8']!.strength, `${before}`).toBe(then);
    }
  });

  it('marks a fact as difficult after a mistake', () => {
    expect(skillProgress(after(emptyMemory(), sum, 'helped'), 'plus20')).toMatchObject({ known: 0, difficult: 1, sticks: false });
  });

  it('keeps nothing of a task that was only clicked, but that it was', () => {
    const before = after(emptyMemory(), sum, 'alone');
    expect(after(before, problemOf('plus', 2, 3), 'clicked')).toEqual({ ...before, rushed: 1 });
  });

  it('opens nothing and weakens nothing by luck between many clicks', () => {
    const ready = knowing(SKILLS.filter(({ topic }) => topic === 'to20'));
    expect(after(ready, sum, 'alone').opened).toContain('plus100');
    let rushed = ready;
    for (let i = 0; i < 8; i += 1) rushed = after(rushed, sum, 'clicked');
    expect(after(rushed, sum, 'alone').opened).toEqual(ready.opened);
    expect(after(rushed, sum, 'helped').facts).toEqual(ready.facts);
    // Thinking again opens it.
    for (let i = 0; i < 3; i += 1) rushed = after(rushed, sum, 'alone');
    expect(rushed.opened).toContain('plus100');
  });

  it('counts a task with several problems as one', () => {
    const memory = remember(emptyMemory(), [{ problem: sum, how: 'alone' }, { problem: problemOf('plus', 2, 3), how: 'helped' }], COURSE);
    expect(memory).toMatchObject({ solved: 2, tasks: 1, back: [{ skill: 'plus20', fact: '2+3', task: 1 }] });
  });
});

describe('unlocking', () => {
  it('starts with plus and minus within 20', () => {
    expect(openSkills(emptyMemory(), COURSE)).toEqual(START);
  });

  it.each([
    ['without mistakes', 1, 60],
    ['with a mistake in every fourth problem', 0.75, 500],
  ])('opens plus and minus to 100 only when crossing ten is known, for a player %s', (_, rate, most) => {
    for (let player = 0; player < 20; player += 1) {
      const luck = createRng(`player ${player}`);
      let memory = emptyMemory();
      while (!memory.opened.includes('minus100') && memory.solved <= most) {
        const [problem] = chooseProblems({ memory, course: COURSE, skills: SUMS, count: 1, rng: createRng(`${player}-${memory.solved}`) });
        memory = after(memory, problem!, howOf(luck.chance(rate)));
      }
      expect(memory.solved).toBeLessThanOrEqual(most);
      const sticking = Object.entries(memory.facts).filter(([, { strength }]) => strength >= 2).map(([fact]) => fact);
      // 7+8, but not 3+4 or 10+5. 13-6, but not 17-4 or 15-10.
      const plus = sticking.filter((fact) => { const [, a, b] = /^(\d)\+(\d)$/.exec(fact) ?? []; return Number(a) + Number(b) > 10; });
      const minus = sticking.filter((fact) => { const [, a, b] = /^(1\d)-(\d)$/.exec(fact) ?? []; return Number(a) - Number(b) < 10; });
      // One of the hardest is enough while the latest tasks went well: the rest is learned on the way.
      expect(plus.length).toBeGreaterThanOrEqual(1);
      expect(minus.length).toBeGreaterThanOrEqual(1);
    }
  });

  it('does not let a skill stick on its easy facts alone', () => {
    const { bands } = skillOf('plus20');
    const memoryOf = (facts: readonly string[]): MathsMemory => ({ ...emptyMemory(), facts: Object.fromEntries(facts.map((fact) => [fact, { strength: 5, last: 0 }])) });
    expect(skillProgress(memoryOf([...bands[0]!, ...bands[1]!]), 'plus20')).toMatchObject({ known: 6, needed: 9, sticks: false });
    expect(skillProgress(memoryOf(bands.flatMap((band) => band.slice(0, 3))), 'plus20').sticks).toBe(true);
  });

  it('puts every fact in one band', () => {
    for (const { id, facts, bands } of SKILLS) expect(bands.flat(), id).toEqual([...facts.keys()]);
  });

  it('opens everything in the end for a player who mostly knows it', () => {
    const { memory } = play(3000, (_, seed) => seed % 10 !== 0);
    expect(openSkills(memory, COURSE)).toEqual(SUMS);
  });

  it('counts hard facts for the easier ones too, but not beside mistakes', () => {
    const hard = skillOf('plus20').bands.at(-1)!;
    const memoryOf = (strength: number, count: number, wrong = 0): MathsMemory => ({
      ...emptyMemory(),
      facts: Object.fromEntries(hard.slice(0, count + wrong).map((fact, i) => [fact, { strength: i < count ? strength : 0, last: 0 }])),
    });
    expect(skillProgress(memoryOf(3, 3), 'plus20').sticks).toBe(true);
    // Right once is half as much.
    expect(skillProgress(memoryOf(2, 5), 'plus20').sticks).toBe(false);
    expect(skillProgress(memoryOf(2, 6), 'plus20').sticks).toBe(true);
    expect(skillProgress(memoryOf(2, 6, 1), 'plus20').sticks).toBe(false);
    expect(skillProgress(memoryOf(3, 3, 3), 'plus20').sticks).toBe(false);
  });

  it('opens nothing for a player who never gets it right at once', () => {
    expect(openSkills(play(300, () => false).memory, COURSE)).toEqual(START);
  });

  it('never closes a skill again', () => {
    const { memory } = play(400, () => true);
    let later = memory;
    for (let seed = 0; seed < 200; seed += 1) {
      const [problem] = chooseProblems({ memory: later, course: COURSE, skills: SUMS, count: 1, rng: createRng(seed) });
      later = after(later, problem!, 'shown');
    }
    expect(later.opened).toEqual(expect.arrayContaining([...memory.opened]));
  });

  it('lets an adult turn a skill on or off', () => {
    const open = openSkills(emptyMemory(), { ...COURSE, switches: { table7: true, plus20: false } });
    expect(open).toEqual(['bonds20', 'minus20', 'table7']);
  });
});

describe('the strands', () => {
  const first = SKILLS.filter(({ stage }) => stage === 1);

  it('puts a strand at the first stage where fewer than half of its skills stick', () => {
    expect(stagesOf(emptyMemory(), ALL)).toEqual({ number: 1, space: 1, pattern: 1 });
    expect(stagesOf(knowing(first), ALL)).toEqual({ number: 2, space: 2, pattern: 2 });
    expect(stagesOf(knowing(first.filter(({ strand }) => strand === 'number')), ALL)).toEqual({ number: 2, space: 1, pattern: 1 });
    expect(stagesOf(knowing(SKILLS), ALL)).toEqual({ number: 5, space: 5, pattern: 5 });
  });

  it('opens nothing that is two stages ahead of another strand, and lets it rest if it is open', () => {
    const numbers = knowing(SKILLS.filter(({ strand, stage }) => strand === 'number' && stage <= 2));
    const sum = problemOf('plus', 7, 8);
    const held = after(numbers, sum, 'alone', ALL);
    expect(held.opened).toContain('plus100');
    expect(held.opened).not.toContain('round100');
    // The same memory where only the numbers are there.
    expect(after(numbers, sum, 'alone').opened).toContain('round100');
    const opened: MathsMemory = { ...held, opened: [...held.opened, 'round100'] };
    expect(resting(opened, ALL).get('round100')).toBe('early');
    expect(openSkills(opened, ALL)).toContain('round100');
    const asked = choosePractice({ memory: opened, course: ALL, skills: ['plus100', 'round100'], count: 30, rng: createRng(1) });
    expect(new Set(asked.map(({ skill }) => skill))).toEqual(new Set(['plus100']));
    // An adult decides over it.
    expect(resting(opened, { ...ALL, switches: { round100: true } }).has('round100')).toBe(false);
    const off = Object.fromEntries(SKILLS.filter(({ strand }) => strand !== 'number').map(({ id }) => [id, false]));
    expect(resting(opened, { ...ALL, switches: off }).size).toBe(0);
  });

  it('holds nothing back for a skill that no game has', () => {
    const sums = knowing(SKILLS.filter(({ topic }) => topic === 'to20' || topic === 'doubling' || topic === 'to100'));
    const one = problemOf('plus', 7, 8);
    expect(after(sums, one, 'alone').opened).toContain('table2');
    expect(after(sums, one, 'alone', { installed: new Set([...SUMS, 'skip2']) }).opened).not.toContain('table2');
    expect(after(sums, one, 'alone', { installed: new Set([...SUMS, 'skip2']), switches: { skip2: false } }).opened).toContain('table2');
  });

  it('opens the whole course for one who gets most of it right', () => {
    const luck = createRng('course');
    let memory = emptyMemory();
    for (let i = 0; i < 2500 && memory.opened.length < SKILL_IDS.length; i += 1) {
      const [one] = choosePractice({ memory, course: ALL, skills: SKILL_IDS, count: 1, rng: luck });
      memory = after(memory, one!, howOf(luck.chance(0.9)), ALL);
    }
    expect(memory.opened).toEqual(SKILL_IDS);
  });
});

describe('what goes wrong', () => {
  const sum = problemOf('plus', 7, 8);

  it('comes back three to six tasks later, in any game that can ask it', () => {
    const waits = new Map<number, number>();
    for (let seed = 0; seed < 200; seed += 1) {
      const rng = createRng(seed);
      let memory = after(emptyMemory(), sum, 'shown');
      for (let later = 1; ; later += 1) {
        const [next] = chooseProblems({ memory, course: COURSE, skills: ['plus20', 'minus20'], count: 1, rng });
        if (next!.fact === '7+8') {
          waits.set(later, (waits.get(later) ?? 0) + 1);
          break;
        }
        memory = after(memory, next!, 'alone');
      }
    }
    expect([...waits.keys()].sort()).toEqual([3, 4, 5, 6]);
    // The same for a game that asks for a whole level at once.
    for (let seed = 0; seed < 50; seed += 1) {
      const level = chooseProblems({ memory: after(emptyMemory(), sum, 'helped'), course: COURSE, skills: ['plus20'], count: 6, rng: createRng(seed) });
      expect(level.findIndex(({ fact }) => fact === '7+8')).toBeGreaterThanOrEqual(2);
    }
  });

  it('is asked at once when there is nothing else', () => {
    const course: Course = { installed: new Set(['halfHours']) };
    let memory = emptyMemory();
    for (const fact of skillOf('halfHours').facts.keys()) memory = after(memory, { skill: 'halfHours', fact }, 'shown', course);
    expect(choosePractice({ memory, course, skills: ['halfHours'], count: 3, rng: createRng(1) })).toHaveLength(3);
  });

  it('lets a skill rest for thirty tasks when too much of it goes wrong, and practises what it builds on', () => {
    const facts = [...skillOf('plus100').facts.keys()];
    let memory: MathsMemory = { ...knowing(SKILLS.filter(({ topic }) => topic === 'to20')), opened: [...START, 'plus100', 'minus100'] };
    for (let i = 0; i < 10; i += 1) {
      expect(resting(memory, COURSE).has('plus100')).toBe(false);
      memory = after(memory, { skill: 'plus100', fact: facts[i % facts.length]! }, i % 2 ? 'alone' : 'shown');
    }
    expect(resting(memory, COURSE).get('plus100')).toBe('tired');
    const given = chooseProblems({ memory, course: COURSE, skills: SUMS, count: 40, rng: createRng(1) });
    expect(given.some(({ skill }) => skill === 'plus100')).toBe(false);
    expect(given.filter(({ skill }) => skillOf('plus100').after.includes(skill)).length).toBeGreaterThan(8);
    for (let i = 0; i < 30; i += 1) memory = after(memory, sum, 'alone');
    expect(resting(memory, COURSE).has('plus100')).toBe(false);
  });

  it('does not count a click against a skill', () => {
    let memory = emptyMemory();
    for (let i = 0; i < 20; i += 1) memory = after(memory, sum, 'clicked');
    expect(resting(memory, COURSE).size).toBe(0);
  });
});

it('no longer asks for what is seen at once when it sticks', () => {
  const memory: MathsMemory = { ...knowing(SKILLS), opened: SKILL_IDS };
  const given = chooseProblems({ memory, course: COURSE, skills: SUMS, count: 400, rng: createRng(1) });
  expect(given.filter(({ skill, fact }) => skill === 'table10' || skill === 'divide10' || /(x10|:10|\+10)$/.test(fact))).toEqual([]);
  // A game with nothing else still has something to ask for.
  expect(chooseProblems({ memory, course: COURSE, skills: ['table10'], count: 4, rng: createRng(1) })).toHaveLength(4);
});

describe('chooseProblems', () => {
  it('gives different facts, only from open skills that were asked for', () => {
    const problems = chooseProblems({ memory: emptyMemory(), course: COURSE, skills: ['plus20', 'table7'], count: 8, rng: createRng(1) });
    expect(new Set(problems.map((problem) => problem.fact)).size).toBe(8);
    expect(problems.every((problem) => problem.skill === 'plus20')).toBe(true);
  });

  it('gives the first skill in the learning order when none is open', () => {
    const [problem] = chooseProblems({ memory: emptyMemory(), course: COURSE, skills: ['divide7', 'table3'], count: 1, rng: createRng(1) });
    expect(problem!.skill).toBe('table3');
  });

  it('can give more problems than there are facts', () => {
    expect(chooseProblems({ memory: emptyMemory(), course: COURSE, skills: ['bonds100'], count: 9, rng: createRng(1) })).toHaveLength(9);
  });

  it('gives mostly the newest of what sticks, however many facts the others have', () => {
    const { memory } = play(3000, () => true);
    const skills: SkillId[] = ['plus20', 'minus20', 'plus100', 'plus1000'];
    const given = Array.from({ length: 400 }, (_, seed) => chooseProblems({ memory, course: COURSE, skills, count: 1, rng: createRng(seed) })[0]!.skill);
    const share = (id: SkillId) => given.filter((skill) => skill === id).length / given.length;
    expect(share('plus1000')).toBeGreaterThan(0.45);
    expect(share('plus20') + share('minus20')).toBeLessThan(0.25);
    expect(share('plus20')).toBeGreaterThan(0);
  });

  it('comes back to what is difficult more often than to what is known', () => {
    const hard = (problem: Problem): boolean => problem.fact.endsWith('+9');
    const { asked } = play(300, (problem) => !hard(problem), ['plus20']);
    const facts = asked.slice(100).map((problem) => problem.fact);
    const often = facts.filter((fact) => fact.endsWith('+9')).length / new Set(facts.filter((fact) => fact.endsWith('+9'))).size;
    const rest = facts.filter((fact) => !fact.endsWith('+9'));
    expect(often).toBeGreaterThan(2 * (rest.length / new Set(rest).size));
  });

  it('does not ask for the same fact twice in a row', () => {
    const { asked } = play(300, (_, seed) => seed % 3 === 0);
    expect(asked.filter((problem, i) => i > 0 && problem.fact === asked[i - 1]!.fact)).toEqual([]);
  });
});
