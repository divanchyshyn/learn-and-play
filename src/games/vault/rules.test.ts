import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf, skillOf } from '../../maths';
import { allCodes, check, codesFor, dialsFor, dialsOf, helpClue, isDrawable, isMet, MOST_LISTED, SKILLS_USED, vaultFor, vaultsFor, VAULTS_PER_LEVEL, walk } from './rules';
import type { Open, Vault } from './rules';
import { WORDS } from './words';

const NONE: Open = { hundred: false, tables: [] };
const ALL: Open = { hundred: true, tables: [2, 3, 4, 5, 6, 7, 8, 9] };

/** Every code is gone through, clue by clue, so that the door cannot have two right ones. */
const opening = (vault: Vault) => allCodes(vault.code.length).filter((code) => vault.clues.every((clue) => isMet(clue, code)));

describe.each([1, 5, 12])('level %i', (level) => {
  it('makes doors with exactly one code, a help that leaves some over, and a way to it through the clues, for 1,000 seeds', () => {
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const skill = SKILLS_USED[seed % SKILLS_USED.length]!;
      const rng = createRng(`${skill} ${seed}`);
      const problem = makeProblem(skill, rng);
      const vault = vaultFor(problem, level, rng, seed % 2 ? ALL : NONE);
      if (!vault) continue;
      made += 1;
      const name = `${skill} ${seed} ${JSON.stringify(vault)}`;
      const dials = dialsFor(problem, level);
      expect(vault.code, name).toHaveLength(dials);
      expect(opening(vault), name).toEqual([vault.code]);
      expect(check(vault, vault.code).every(Boolean), name).toBe(true);
      expect(vault.clues.length >= 2 && vault.clues.length <= (level <= 9 ? 3 : 4), name).toBe(true);
      // Only the task itself may say something the others say too.
      expect(vault.clues.filter((clue) => codesFor(vault.clues.filter((other) => other !== clue), dials).length === 1).length, name).toBeLessThanOrEqual(1);
      expect(vault.problems.length, name).toBeGreaterThanOrEqual(1);
      // The task is from the skill. What is filled in keeps to what is open: numbers to 100, or only what the task has.
      expect(Math.max(...vault.problems.flatMap(({ a, b, c }) => [a, b, c])), name).toBeLessThanOrEqual(seed % 2 ? Math.max(100, skillOf(skill).max) : Math.max(27, skillOf(skill).max));
      expect(vault.code[0], name).toBeGreaterThan(0);
      // The help draws one clue, and it never leaves only the answer.
      expect(helpClue(vault, vault.code.map((digit) => (digit + 1) % 10)), name).toBeGreaterThanOrEqual(0);
      const drawn = vault.clues[helpClue(vault, vault.code.map((digit) => (digit + 1) % 10))]!;
      expect(isDrawable(drawn), name).toBe(true);
      expect(codesFor([drawn], dials).length, name).toBeGreaterThanOrEqual(2);
      const about = dialsOf(drawn, dials);
      expect(about === null || about.length <= 2, name).toBe(true);
      // The game crosses out until one is left.
      const steps = walk(vault);
      expect(steps.at(-1)!.left, name).toEqual([vault.code]);
      if (dials === 3) expect(steps[1]!.left.length, name).toBeLessThanOrEqual(MOST_LISTED);
    }
    expect(made).toBeGreaterThan(700);
  }, 60_000);
});

const fresh = (seed: number) => (count: number) =>
  chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng: createRng(seed) });

it('gives a new player few and plain clues inside 20, and no code twice in a row, for 1,000 seeds', () => {
  let last = '';
  let clues = 0;
  for (let seed = 0; seed < 1000; seed += 1) {
    const vaults = vaultsFor(fresh(seed), 1, createRng(seed), VAULTS_PER_LEVEL, last);
    expect(vaults).toHaveLength(VAULTS_PER_LEVEL);
    for (const vault of vaults) {
      expect(vault.code).toHaveLength(2);
      expect(vault.clues.every(({ kind }) => ['sum', 'difference', 'between', 'parity', 'places'].includes(kind)), JSON.stringify(vault)).toBe(true);
      expect(vault.problems.every(({ a, c }) => a <= 20 && c <= 20)).toBe(true);
      expect(vault.code.join()).not.toBe(last);
      last = vault.code.join();
      clues += vault.clues.length;
    }
  }
  expect(clues / (1000 * VAULTS_PER_LEVEL)).toBeLessThan(2.2);
}, 60_000);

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
  expect(isMet({ kind: 'parity', even: false }, code)).toBe(true);
  expect(isMet({ kind: 'between', low: 600, high: 700 }, code)).toBe(true);
  expect(isMet({ kind: 'between', low: 30, high: 40 }, [3, 0])).toBe(false);
  expect(isMet({ kind: 'closer', to: 500, than: 200 }, code)).toBe(true);
  expect(isMet({ kind: 'closer', to: 50, than: 20 }, [3, 5])).toBe(false);
  expect(isMet({ kind: 'places', more: 'ones', by: 2 }, code)).toBe(true);
  expect(isMet({ kind: 'above', a: 400, b: 150, sign: 'plus' }, code)).toBe(true);
  expect(isMet({ kind: 'below', a: 400, b: 2, sign: 'double' }, code)).toBe(true);
  expect(isMet({ kind: 'answer', of: [1, 2], a: 60, b: 25, sign: 'minus' }, code)).toBe(true);
});

it('fits both 9 − 4 and 14 − 6 on the dials', () => {
  expect(vaultFor(problemOf('minus', 9, 4), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'difference', is: 5 }));
  expect(vaultFor(problemOf('minus', 14, 6), 1, createRng(1))!.clues).toContainEqual(expect.objectContaining({ kind: 'sum', is: 14 }));
});

it('fills in at the level of the player', () => {
  const topics = Array.from({ length: 1000 }, (_, seed) => {
    const rng = createRng(seed);
    const vault = vaultFor(problemOf('plus', 38, 25), 12, rng, ALL)!;
    expect(opening(vault)).toEqual([vault.code]);
    return vault.problems.slice(1).map(({ skill }) => skillOf(skill).topic);
  }).flat();
  expect(topics.filter((topic) => topic === 'to20').length / topics.length).toBeLessThan(0.15);
}, 30_000);

it('says every clue as a sentence in both languages', () => {
  expect(WORDS.nb.clueSpoken({ kind: 'between', low: 30, high: 40 })).toBe('Tallet er mellom 30 og 40.');
  expect(WORDS.nb.clueSpoken({ kind: 'parity', even: true })).toBe('Tallet er partall.');
  expect(WORDS.nb.clueSpoken({ kind: 'places', more: 'tens', by: 1 })).toBe('Tierne er én mer enn enerne.');
  expect(WORDS.nb.clueSpoken({ kind: 'above', a: 27, b: 15, sign: 'plus' })).toBe('Tallet er større enn 27 pluss 15.');
  expect(WORDS.nb.clueSpoken({ kind: 'sum', of: [0, 1], is: 7 })).toBe('A pluss B er 7.');
  expect(WORDS.en.clueSpoken({ kind: 'closer', to: 50, than: 20 })).toBe('The number is closer to 50 than to 20.');
  expect(WORDS.en.clueSpoken({ kind: 'answer', of: [1, 2], a: 38, b: 25, sign: 'plus' })).toBe('B and C are the digits in the answer to 38 plus 25.');
});
