import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf, skillOf } from '../../maths';
import { check, codesFor, helpWith, isMet, SKILLS_USED, vaultFor, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import { WORDS } from './words';

const { clueSpoken, result } = WORDS.nb;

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
      const large = Math.max(problem.a, problem.c) > 20 && problem.operation !== 'times' && problem.operation !== 'double';
      const dials = level <= 3 && !large ? 2 : 3;
      const whole = vault.clues[0]!.kind === 'number' && vault.clues[0]!.of.length === 3;
      expect(vault.code, name).toHaveLength(dials);
      expect(codesFor(vault.clues, dials), name).toEqual([vault.code]);
      expect(check(vault, vault.code).every(Boolean), name).toBe(true);
      // Only the task itself may say something the others say too.
      const spare = vault.clues.filter((clue) => codesFor(vault.clues.filter((other) => other !== clue), dials).length === 1);
      expect(spare.length, name).toBeLessThanOrEqual(1);
      expect(vault.clues.length >= (whole ? 1 : 2) && vault.clues.length <= dials + 1, name).toBe(true);
      expect(vault.problems.length >= 1 && vault.problems.length <= dials, name).toBe(true);
      const most = Math.max(...vault.problems.flatMap(({ a, b, c }) => [a, b, c]));
      expect(most, name).toBeLessThanOrEqual(skillOf(skill).max);
    }
    // Few doubles fit on the dials.
    expect(made).toBeGreaterThan(skill === 'doubles' ? 100 : 400);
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
  expect(isMet({ kind: 'number', of: [0, 1], a: 38, b: 25, sign: 'plus' }, code)).toBe(true);
});

it('fits both 9 − 4 and 14 − 6 on the dials', () => {
  expect(vaultFor(problemOf('minus', 9, 4), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'difference', is: 5 }));
  expect(vaultFor(problemOf('minus', 14, 6), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'sum', is: 14 }));
});

it('fills in at the level of the player', () => {
  const open = { hundred: true, tables: [2, 3, 4, 5, 6, 7, 8, 9] };
  const topics = Array.from({ length: 1000 }, (_, seed) => {
    const rng = createRng(seed);
    const vault = vaultFor(problemOf('plus', 38, 25), 8, rng, open)!;
    expect(codesFor(vault.clues, 3)).toEqual([vault.code]);
    return vault.problems.slice(1).map(({ skill }) => skillOf(skill).topic);
  }).flat();
  expect(topics.filter((topic) => topic === 'to20').length / topics.length).toBeLessThan(0.1);
});

it('says how far off a number on all the dials is', () => {
  const vault = vaultFor(problemOf('plus', 380, 145), 1, createRng(1))!;
  expect(vault).toMatchObject({ code: [5, 2, 5], clues: [{ kind: 'number', of: [0, 1, 2] }] });
  expect(result(check(vault, [4, 2, 5]), vault, [4, 2, 5])).toBe('Hjulene viser 425. Det er 100 for lite.');
  expect(clueSpoken(vault.clues[0]!)).toBe('A, B og C er sifrene i svaret på 380 pluss 145.');
});

it('helps with every clue that has a sum, whatever the dials show', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const [problem] = [rng.pick([problemOf('plus', 8, 5), problemOf('minus', 9, 4), problemOf('times', 6, 4), problemOf('times', 8, 9), problemOf('double', 3, 2), problemOf('plus', 38, 25)])];
    const vault = vaultFor(problem, 8, rng, { hundred: true, tables: [2, 6] });
    if (!vault) continue;
    const shown = vault.code.map(() => rng.int(0, 9));
    for (const clue of vault.clues) {
      const help = helpWith(clue, shown);
      const isSum = clue.kind !== 'even' && clue.kind !== 'odd' && clue.kind !== 'larger';
      expect(help !== null).toBe(isSum);
      if (help && 'is' in clue) expect(help.c).toBe(clue.kind === 'difference' ? Math.min(9 - clue.is, shown[clue.take]!) + clue.is : clue.is);
    }
  }
});
