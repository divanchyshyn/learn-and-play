import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, openSkills, problemOf, remember, SKILL_IDS, skillProgress } from '.';
import type { MathsMemory, Problem, SkillId } from '.';

const START: SkillId[] = ['bonds20', 'plus20', 'minus20'];

/** Solves problems one at a time and returns the memory, with how many it took until `until` was true. */
function play(count: number, knows: (problem: Problem, seed: number) => boolean, skills: readonly SkillId[] = SKILL_IDS, until?: (memory: MathsMemory) => boolean) {
  let memory = emptyMemory();
  const asked: Problem[] = [];
  for (let seed = 0; seed < count && !until?.(memory); seed += 1) {
    const [problem] = chooseProblems({ memory, skills, count: 1, rng: createRng(seed) });
    asked.push(problem!);
    memory = remember(memory, { problem: problem!, firstTry: knows(problem!, seed) });
  }
  return { memory, asked };
}

describe('remember', () => {
  const sum = problemOf('plus', 7, 8);

  it('lets a fact stick when it is solved again after a pause, not at once', () => {
    let memory = remember(emptyMemory(), { problem: sum, firstTry: true });
    const first = memory.facts['7+8']!.strength;
    memory = remember(memory, { problem: sum, firstTry: true });
    expect(memory.facts['7+8']!.strength).toBe(first);
    memory = remember({ ...memory, solved: memory.solved + 20 }, { problem: sum, firstTry: true });
    expect(memory.facts['7+8']!.strength).toBe(first + 1);
  });

  it('marks a fact as difficult after a mistake', () => {
    const memory = remember(emptyMemory(), { problem: sum, firstTry: false });
    expect(memory.facts['7+8']!.strength).toBe(0);
    expect(skillProgress(memory, 'plus20')).toMatchObject({ known: 0, difficult: 1, sticks: false });
  });
});

describe('unlocking', () => {
  it('starts with plus and minus within 20', () => {
    expect(openSkills(emptyMemory())).toEqual(START);
  });

  it('opens numbers to 100 within a few sittings when the facts are known', () => {
    const { asked } = play(400, () => true, SKILL_IDS, (memory) => memory.opened.includes('plus100'));
    expect(asked.length).toBeGreaterThan(25);
    expect(asked.length).toBeLessThan(80);
  });

  it('opens everything in the end for a player who mostly knows it', () => {
    const { memory } = play(3000, (_, seed) => seed % 10 !== 0);
    expect(memory.opened).toEqual(SKILL_IDS);
  });

  it('opens nothing for a player who always needs help', () => {
    expect(play(300, () => false).memory.opened).toEqual(START);
  });

  it('never closes a skill again', () => {
    const { memory } = play(400, () => true);
    let after = memory;
    for (let seed = 0; seed < 200; seed += 1) {
      const [problem] = chooseProblems({ memory: after, skills: SKILL_IDS, count: 1, rng: createRng(seed) });
      after = remember(after, { problem: problem!, firstTry: false });
    }
    expect(after.opened).toEqual(expect.arrayContaining([...memory.opened]));
  });

  it('lets an adult turn a skill on or off', () => {
    const open = openSkills(emptyMemory(), { table7: true, plus20: false });
    expect(open).toEqual(['bonds20', 'minus20', 'table7']);
  });
});

describe('chooseProblems', () => {
  it('gives different facts, only from open skills that were asked for', () => {
    const problems = chooseProblems({ memory: emptyMemory(), skills: ['plus20', 'table7'], count: 8, rng: createRng(1) });
    expect(new Set(problems.map((problem) => problem.fact)).size).toBe(8);
    expect(problems.every((problem) => problem.skill === 'plus20')).toBe(true);
  });

  it('gives the first skill in the learning order when none is open', () => {
    const [problem] = chooseProblems({ memory: emptyMemory(), skills: ['divide7', 'table3'], count: 1, rng: createRng(1) });
    expect(problem!.skill).toBe('table3');
  });

  it('can give more problems than there are facts', () => {
    expect(chooseProblems({ memory: emptyMemory(), skills: ['bonds100'], count: 9, rng: createRng(1) })).toHaveLength(9);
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
