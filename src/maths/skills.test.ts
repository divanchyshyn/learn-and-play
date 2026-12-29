import { describe, expect, it } from 'vitest';
import { calculate, createRng, hintFor, isRight, makeProblem, miss, problemOf, problemSpeech, problemText, SKILL_IDS, SKILLS, skillOf } from '.';
import type { Operation, Place, Problem, SkillId } from '.';

const SEEDS = 1000;

const plain = (operation: Operation): Operation => operation.replace('estimate-', '') as Operation;

describe.each(SKILL_IDS)('%s', (id) => {
  it('makes only solvable problems inside its number range', () => {
    const { max, facts } = skillOf(id);
    // Collected and checked once: a thousand separate expectations are slow.
    const wrong: Problem[] = [];
    const met = new Set<string>();
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const problem = makeProblem(id, createRng(seed));
      met.add(problem.fact);
      const { a, b, c, operation, missing, answer } = problem;
      const good =
        [a, b, c].every((n) => Number.isInteger(n) && n >= 0 && n <= max) &&
        b !== 0 &&
        calculate(operation, a, b) === c &&
        answer === problem[missing] &&
        isRight(problem, answer) &&
        !isRight(problem, answer + problem.tolerance + 1) &&
        // Only one number fits in the gap.
        (operation === 'round' || Array.from({ length: max + 1 }, (_, n) => n).filter((n) =>
          calculate(plain(operation), missing === 'a' ? n : a, missing === 'b' ? n : b) === (missing === 'c' ? n : c),
        ).length === 1);
      if (!good) wrong.push(problem);
    }
    expect(wrong).toEqual([]);
    expect(met.size).toBe(facts.size);
  });
});

describe('skills', () => {
  it('repeats a problem for the same seed', () => {
    expect(makeProblem('plus100', createRng(7))).toEqual(makeProblem('plus100', createRng(7)));
  });

  it('is listed so that every skill comes after what it builds on', () => {
    const seen = new Set<SkillId>();
    for (const skill of SKILLS) {
      expect(skill.after.filter((id) => !seen.has(id)), skill.id).toEqual([]);
      seen.add(skill.id);
    }
  });

  it('shares a fact only between tables', () => {
    const owners = new Map<string, SkillId[]>();
    for (const skill of SKILLS) for (const fact of skill.facts.keys()) owners.set(fact, [...(owners.get(fact) ?? []), skill.id]);
    const shared = [...owners].filter(([, skills]) => skills.length > 1);
    expect(shared.every(([, skills]) => skills.every((id) => id.startsWith('table')))).toBe(true);
    expect(owners.get('7x8')).toEqual(['table8', 'table7']);
  });

  it('says how far off a mistake is', () => {
    const problem = problemOf('times', 7, 4);
    expect(miss(problem, 20)).toBe(-8);
    expect(isRight(problem, 28)).toBe(true);
  });

  it('accepts a close answer when estimating', () => {
    const problem = makeProblem('estimate100', createRng(1), 'plus100/estimate');
    expect(isRight(problem, problem.answer + 10)).toBe(true);
    expect(isRight(problem, problem.answer - 11)).toBe(false);
  });
});

describe('problemOf', () => {
  it.each([
    ['plus', 8, 3, 'c', 'plus20', '3+8'],
    ['plus', 14, 3, 'c', 'plus20', 'plus20/teens'],
    ['minus', 15, 8, 'c', 'minus20', '15-8'],
    ['plus', 3, 7, 'b', 'bonds20', '10=3+?'],
    ['plus', 6, 9, 'b', 'missing20', 'missing20/plus-b-big'],
    ['plus', 47, 8, 'c', 'plus100', 'plus100/two-one-over'],
    ['minus', 72, 38, 'c', 'minus100', 'minus100/two-two-over'],
    ['plus', 64, 36, 'b', 'bonds100', '100/any'],
    ['minus', 80, 30, 'b', 'missing100', 'missing100/minus-b-tens'],
    ['plus', 350, 280, 'c', 'plus1000', 'plus1000/three-three-over'],
    ['plus', 350, 280, 'a', 'minus1000', 'minus1000/three-three-over'],
    ['minus', 500, 120, 'b', 'minus1000', 'minus1000/three-three-over'],
    ['times', 8, 7, 'c', 'table8', '7x8'],
    ['times', 7, 8, 'b', 'divide7', '56:7'],
    ['times', 1, 7, 'b', 'table7', '1x7'],
    ['divide', 56, 7, 'c', 'divide7', '56:7'],
    ['divide', 56, 7, 'b', 'divide8', '56:8'],
    ['divide', 56, 7, 'a', 'table8', '7x8'],
  ] as const)('finds the fact for %s %i %i, %s missing', (operation, a, b, place, id, fact) => {
    expect(problemOf(operation, a, b, place)).toMatchObject({ skill: id, fact });
  });

  it('always names a fact the memory knows', () => {
    const rng = createRng('any');
    for (let i = 0; i < SEEDS; i += 1) {
      const most = rng.pick([20, 100, 1000]);
      const a = rng.int(0, most);
      const place: Place = rng.pick(['a', 'b', 'c']);
      const problem = rng.chance(0.5) ? problemOf('plus', a, rng.int(0, most - a), place) : problemOf('minus', a, rng.int(0, a), place);
      expect([...skillOf(problem.skill).facts.keys()]).toContain(problem.fact);
    }
  });

  it('refuses numbers outside the maths of the games', () => {
    expect(() => problemOf('minus', 3, 5)).toThrow(RangeError);
    expect(() => problemOf('times', 12, 4)).toThrow(RangeError);
    expect(() => problemOf('divide', 50, 7)).toThrow(RangeError);
  });
});

describe('writing and saying a problem', () => {
  it('writes the gap where the number is missing', () => {
    expect(problemText(problemOf('times', 7, 8))).toBe('7 × 8 = ?');
    expect(problemText(problemOf('minus', 15, 8, 'b'), '__')).toBe('15 − __ = 7');
    expect(problemText(makeProblem('money100', createRng(3), 'money100/change'))).toMatch(/^(20|50|100) − \d+ = \? kr$/);
  });

  it.each([
    [problemOf('times', 7, 8), 'What is seven times eight?'],
    [problemOf('divide', 56, 7), 'What is fifty-six divided by seven?'],
    [problemOf('plus', 6, 9, 'b'), 'Six plus what is fifteen?'],
    [problemOf('minus', 14, 9), 'What is fourteen minus nine?'],
    [problemOf('double', 8, 2), 'What is double eight?'],
    [makeProblem('halves', createRng(1), 'half:14'), 'What is half of fourteen?'],
    [{ ...makeProblem('round100', createRng(1)), a: 47 }, 'Round forty-seven to the nearest ten.'],
    [{ ...makeProblem('estimate100', createRng(1), 'plus100/estimate'), a: 31, b: 42 }, 'About how much is thirty-one plus forty-two?'],
    [{ ...problemOf('plus', 6, 9), unit: 'kr' as const }, 'What is six plus nine kroner?'],
  ])('asks in English: %#', (problem, speech) => {
    expect(problemSpeech(problem, 'en')).toBe(speech);
  });

  it('asks in Norwegian', () => {
    expect(problemSpeech(problemOf('times', 7, 8), 'nb')).toBe('Hva er sju ganger åtte?');
    expect(problemSpeech(problemOf('plus', 6, 9, 'b'), 'nb')).toBe('Seks pluss hva er femten?');
    expect(problemSpeech(makeProblem('halves', createRng(1), 'half:14'), 'nb')).toBe('Hva er halvparten av fjorten?');
  });
});

describe('hints', () => {
  it('fits every problem inside its picture', () => {
    for (const { id } of SKILLS) {
      for (let seed = 0; seed < 100; seed += 1) {
        const hint = hintFor(makeProblem(id, createRng(seed)));
        if (hint.kind === 'line') {
          expect(hint.min).toBeLessThan(hint.max);
          expect(Math.min(hint.from, hint.to)).toBeGreaterThanOrEqual(hint.min);
          expect(Math.max(hint.from, hint.to)).toBeLessThanOrEqual(hint.max);
        } else if (hint.kind === 'rows') {
          expect(Math.max(hint.rows, hint.columns)).toBeLessThanOrEqual(10);
        }
      }
    }
  });
});

it('knows the facts of doubling and halving', () => {
  expect(problemOf('double', 8, 2)).toMatchObject({ skill: 'doubles', fact: 'double:8', answer: 16 });
  expect(problemOf('double', 30, 2).fact).toBe('double/tens');
  expect(problemOf('halve', 18, 2)).toMatchObject({ skill: 'halves', fact: 'half:18', answer: 9 });
  expect(problemOf('halve', 46, 2).fact).toBe('half/any');
  expect(() => problemOf('halve', 7, 2)).toThrow(RangeError);
  for (const { skill, fact } of [problemOf('double', 20, 2), problemOf('halve', 2, 2), problemOf('halve', 100, 2)]) expect(skillOf(skill).facts.has(fact)).toBe(true);
});
