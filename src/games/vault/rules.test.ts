import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf } from '../../maths';
import { check, codesFor, isMet, SKILLS_USED, vaultFor, vaultsFor, VAULTS_PER_LEVEL } from './rules';

describe.each([1, 3, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes doors with exactly one code, for 1,000 seeds', (skill) => {
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`${skill} ${seed}`);
      const problem = makeProblem(skill, rng);
      const vault = vaultFor(problem, level, rng);
      if (!vault) continue;
      made += 1;
      const name = `${skill} ${seed} ${JSON.stringify(vault)}`;
      const dials = level <= 3 ? 2 : 3;
      expect(vault.code, name).toHaveLength(dials);
      expect(codesFor(vault.clues, dials), name).toEqual([vault.code]);
      expect(check(vault, vault.code).every(Boolean), name).toBe(true);
      // Only the task itself may say something the others say too.
      const spare = vault.clues.filter((clue) => codesFor(vault.clues.filter((other) => other !== clue), dials).length === 1);
      expect(spare.length, name).toBeLessThanOrEqual(1);
      expect(vault.clues.length >= 2 && vault.clues.length <= dials + 1, name).toBe(true);
      expect(vault.problems.length >= 1 && vault.problems.length <= dials, name).toBe(true);
      const most = Math.max(...vault.problems.flatMap(({ a, b, c }) => [a, b, c]));
      expect(most, name).toBeLessThanOrEqual(skill.endsWith('20') ? 20 : 100);
    }
    // Two dials have no room for numbers above 20, and few doubles.
    const large = skill.endsWith('100') && level <= 3;
    expect(made).toBeGreaterThan(large ? -1 : skill === 'doubles' ? 100 : 400);
  });
});

it('gives a new player a full level inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const level = 1 + (seed % 6);
    const vaults = vaultsFor((count) => chooseProblems({ memory: emptyMemory(), skills: SKILLS_USED, count, rng }), level, rng);
    expect(vaults).toHaveLength(VAULTS_PER_LEVEL);
    expect(vaults.every(({ clues, problems }) => clues.every(({ kind }) => kind !== 'product' && kind !== 'number') && problems.every(({ a, c }) => a <= 20 && c <= 20)), String(seed)).toBe(true);
  }
});

it('lights a clue only when it is met', () => {
  const code = [6, 3, 5];
  expect(isMet({ kind: 'sum', of: [0, 2], is: 11 }, code)).toBe(true);
  expect(isMet({ kind: 'sum', of: [0, 1, 2], is: 13 }, code)).toBe(false);
  expect(isMet({ kind: 'difference', from: 0, take: 1, is: 3 }, code)).toBe(true);
  expect(isMet({ kind: 'double', small: 1, large: 0 }, code)).toBe(true);
  expect(isMet({ kind: 'product', of: [1, 2], is: 15 }, code)).toBe(true);
  expect(isMet({ kind: 'even', dial: 0 }, code)).toBe(true);
  expect(isMet({ kind: 'odd', dial: 0 }, code)).toBe(false);
  expect(isMet({ kind: 'larger', dial: 1, than: 2 }, code)).toBe(false);
  expect(isMet({ kind: 'number', a: 38, b: 25, sign: 'plus' }, code)).toBe(true);
});

it('fits both 9 − 4 and 14 − 6 on the dials', () => {
  expect(vaultFor(problemOf('minus', 9, 4), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'difference', is: 5 }));
  expect(vaultFor(problemOf('minus', 14, 6), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'sum', is: 14 }));
});
