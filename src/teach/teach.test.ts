import { describe, expect, it } from 'vitest';
import { LANGUAGES } from '../language';
import { createRng, hasEquations, isRight, makeProblem, problemOf, problemText, SKILLS } from '../maths';
import type { Place, Problem } from '../maths';
import { balanceLesson, lessonOf, lineLesson, partsLesson } from './lessons';
import { HIGH, WIDE } from './lesson';
import type { Lesson, Mark } from './lesson';

const numbers = (words: string): number[] => (words.match(/\d+/g) ?? []).map(Number);
const written = (marks: readonly Mark[]): string => marks.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : [])).join(' ');

/** The numbers that stand in the question, read from the question as it is written. */
const asked = (problem: Problem): number[] => numbers(problemText(problem));

const CHARACTER = 9.5;
function outside(mark: Mark): boolean {
  switch (mark.kind) {
    case 'dot': return mark.x - mark.r < 0 || mark.x + mark.r > WIDE || mark.y - mark.r < 0 || mark.y + mark.r > HIGH;
    case 'box': return mark.x < 0 || mark.x + mark.w > WIDE || mark.y < 0 || mark.y + mark.h > HIGH || mark.w <= 0 || mark.h <= 0;
    case 'line': return Math.min(mark.x, mark.toX) < 0 || Math.max(mark.x, mark.toX) > WIDE || Math.max(mark.y, mark.toY) > HIGH;
    case 'jump': return Math.min(mark.x, mark.toX) < 0 || Math.max(mark.x, mark.toX) > WIDE || mark.y - mark.high < 0;
    case 'text': {
      const wide = mark.text.length * CHARACTER;
      const left = mark.side === 'start' ? mark.x : mark.side === 'end' ? mark.x - wide : mark.x - wide / 2;
      return left < 0 || left + wide > WIDE || mark.y < 13 || mark.y > HIGH - 3;
    }
  }
}

/** Two texts on top of each other. */
function collide(marks: readonly Mark[]): boolean {
  const texts = marks.flatMap((mark) => {
    if (mark.kind !== 'text' || mark.text === '') return [];
    const wide = mark.text.length * CHARACTER;
    const left = mark.side === 'start' ? mark.x : mark.side === 'end' ? mark.x - wide : mark.x - wide / 2;
    return [{ left, right: left + wide, y: mark.y }];
  });
  return texts.some((one, i) => texts.slice(i + 1).some((other) => Math.abs(one.y - other.y) < 13 && one.left < other.right && other.left < one.right));
}

function faults(problem: Problem, lesson: Lesson): string[] {
  const found: string[] = [];
  const { help, show } = lesson;
  const known = asked(problem);
  const all = `${written(help.marks)} ${help.line} ${help.says}`;
  if (numbers(all).some((n) => isRight(problem, n) && !known.includes(n))) found.push(`tells: ${all}`);
  if (help.line === '' || help.says === '' || help.marks.length === 0) found.push('empty help');
  const end = show.steps.at(-1)!.line;
  const estimate = problem.operation.startsWith('estimate');
  if (!estimate && end !== problemText(problem, String(problem.answer))) found.push(`ends with ${end}`);
  if (estimate && !isRight(problem, numbers(end).at(-1)!)) found.push(`estimates ${end}`);
  for (const { line } of show.steps) {
    const sum = line.match(/^(\d+) ([+−×:]) (\d+) = (\d+)( kr)?$/);
    if (sum) {
      const [, x, sign, y, z] = sum;
      const is = { '+': +x! + +y!, '−': +x! - +y!, '×': +x! * +y!, ':': +x! / +y! }[sign!];
      if (is !== +z!) found.push(`wrong: ${line}`);
    }
  }
  const steps = show.steps.flatMap((step) => step.marks);
  for (const marks of [help.marks, steps]) {
    if (marks.some(outside)) found.push(`outside: ${JSON.stringify(marks.find(outside))}`);
    if (collide(marks)) found.push(`texts collide: ${written(marks)}`);
  }
  if (show.steps.length > 7) found.push(`${show.steps.length} steps`);
  if (/[+−×:=≈?]/.test(show.says.replace(/\?/g, '')) || /[+−×=≈]/.test(help.says)) found.push(`signs in the speech: ${show.says} ${help.says}`);
  return found;
}

const check = (problem: Problem): string[] =>
  LANGUAGES.flatMap((language) => faults(problem, lessonOf(problem, language)).map((fault) => `${problemText(problem)} [${language}] ${fault}`));

describe.each(SKILLS.filter(({ id }) => hasEquations(id)).map((skill) => [skill.id, [...skill.facts.keys()]] as const))('%s', (id, facts) => {
  it('has a picture for every fact, and the help never holds the answer', () => {
    const found = facts.flatMap((fact) => Array.from({ length: Math.ceil(1000 / facts.length) + 5 }, (_, seed) => check(makeProblem(id, createRng(`${fact} ${seed}`), fact))).flat());
    expect([...new Set(found)].slice(0, 12)).toEqual([]);
  });
});

it('has a picture wherever the missing number is, for the sums that games make themselves', () => {
  const found: string[] = [];
  const places: readonly Place[] = ['a', 'b', 'c'];
  for (let a = 0; a <= 100; a += 1) {
    for (let b = 0; b <= 100; b += 1) {
      for (const place of places) {
        if (a + b <= 100) found.push(...check(problemOf('plus', a, b, place)));
        if (b <= a) found.push(...check(problemOf('minus', a, b, place)));
      }
    }
  }
  for (let a = 1; a <= 10; a += 1) {
    for (let b = 1; b <= 10; b += 1) {
      for (const place of places) if (a * b > 1) found.push(...check(problemOf('times', a, b, place)), ...check(problemOf('divide', a * b, b, place)));
    }
  }
  for (let n = 1; n <= 50; n += 1) {
    for (const place of ['a', 'c'] as const) found.push(...check(problemOf('double', n, 2, place)), ...check(problemOf('halve', 2 * n, 2, place)));
  }
  const rng = createRng('large');
  for (let i = 0; i < 2000; i += 1) {
    const a = rng.int(0, 1000);
    const b = rng.int(0, 1000);
    for (const place of places) {
      if (a + b <= 1000) found.push(...check(problemOf('plus', a, b, place)));
      if (b <= a) found.push(...check(problemOf('minus', a, b, place)));
    }
  }
  expect([...new Set(found)].slice(0, 30)).toEqual([]);
});

describe('the way it is thought out', () => {
  const lines = (problem: Problem) => lessonOf(problem, 'nb').show.steps.map(({ line }) => line);
  const help = (problem: Problem) => lessonOf(problem, 'nb').help;

  it.each<[Problem, string, string[]]>([
    [problemOf('plus', 8, 7), '8 + 2 = 10', ['8', '8 + 2 = 10', '10 + 5 = 15', '8 + 7 = 15']],
    [problemOf('minus', 15, 7), '15 − 5 = 10', ['15', '15 − 5 = 10', '10 − 2 = 8', '15 − 7 = 8']],
    [problemOf('plus', 47, 28), '70 + 5 = ?', ['47', '47 + 20 = 67', '67 + 3 = 70', '70 + 5 = 75', '47 + 28 = 75']],
    [problemOf('minus', 52, 48), '48 + ? = 52', ['48 + ? = 52', '48 + 2 = 50', '50 + 2 = 52', '2 + 2 = 4', '52 − 48 = 4']],
    [problemOf('plus', 37, 45, 'b'), '37 + ? = 82', ['37 + ? = 82', '37 + 3 = 40', '40 + 40 = 80', '80 + 2 = 82', '3 + 40 + 2 = 45', '37 + 45 = 82']],
    [problemOf('times', 7, 8), '40 + 16 = ?', ['5 × 8 = 40', '2 × 8 = 16', '40 + 16 = 56', '7 × 8 = 56']],
    [problemOf('times', 9, 8), '80 − 8 = ?', ['10 × 8 = 80', '80 − 8 = 72', '9 × 8 = 72']],
    [problemOf('divide', 56, 7), '56 − 35 = 21', ['5 × 7 = 35', '3 × 7 = 21', '5 + 3 = 8', '56 : 7 = 8']],
    [problemOf('double', 37, 2), '60 + 14 = ?', ['30 + 30 = 60', '7 + 7 = 14', '60 + 14 = 74', '37 + 37 = 74']],
    [problemOf('halve', 74, 2), '30 + 7 = ?', ['30 + 30 = 60', '7 + 7 = 14', '30 + 7 = 37', '74 : 2 = 37']],
  ])('%o', (problem, left, steps) => {
    expect(help(problem).line).toBe(left);
    expect(lines(problem)).toEqual(steps);
  });

  it('says the same in words', () => {
    expect(help(problemOf('plus', 8, 7)).says).toBe('8 pluss 2 er 10. Så kommer resten.');
    expect(lessonOf(problemOf('divide', 56, 7), 'en').help.says).toBe('5 times 7 is 35. 56 minus 35 is 21. How many rows of 7 will there be?');
    expect(lessonOf(problemOf('minus', 15, 7), 'nb').show.says).toBe('15 minus 5 er 10. 10 minus 2 er 8. 15 minus 7 er 8.');
  });
});

it('shows parts of one length, and never what is missing', () => {
  const found: string[] = [];
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const sizes = Array.from({ length: rng.int(1, 4) }, () => rng.int(1, 24));
    const count = rng.int(0, sizes.length - 1);
    const [known, rest] = [sizes.slice(0, count), sizes.slice(count)];
    const whole = sizes.reduce((sum, size) => sum + size, 0);
    for (const language of LANGUAGES) {
      const { help, show } = partsLesson(whole, known, rest, language);
      const told = numbers(`${written(help.marks)} ${help.line} ${help.says}`).filter((n) => n !== whole && !known.includes(n));
      const marks = show.steps.flatMap((step) => step.marks);
      // At most one part is given, and only when there is more to find.
      const given = [...new Set(told)];
      const left = whole - known.reduce((sum, size) => sum + size, 0);
      if (given.length > 1 || given.includes(left) || given.some((n) => left - n === n)) found.push(`${seed} tells ${given}`);
      if (numbers(show.steps.at(-1)!.line).at(-1) !== whole || [help.marks, marks].some((all) => all.some(outside) || collide(all))) found.push(`${seed} drawn wrong`);
    }
  }
  expect(found.slice(0, 10)).toEqual([]);
});

it('shows two equal sides, and never what is missing', () => {
  const found: string[] = [];
  for (let x = 1; x <= 19; x += 1) {
    for (let y = 1; x + y <= 20; y += 1) {
      for (let known = 0; known < x + y; known += 1) {
        for (const language of LANGUAGES) {
          const name = `${known} + ? = ${x} + ${y}`;
          const { help, show } = balanceLesson(known, x, y, language);
          const rest = x + y - known;
          if (![known, x, y].includes(rest) && numbers(`${written(help.marks)} ${help.line} ${help.says}`).includes(rest)) found.push(`${name} tells`);
          if (help.line === '' || show.steps.at(-1)!.line !== `${known} + ${rest} = ${x} + ${y}`) found.push(`${name} ends wrong`);
          for (const marks of [help.marks, show.steps.flatMap((step) => step.marks)]) if (marks.some(outside) || collide(marks)) found.push(`${name} drawn wrong: ${written(marks)}`);
        }
      }
    }
  }
  expect(found.slice(0, 10)).toEqual([]);
  expect(balanceLesson(8, 5, 6, 'nb').show.says).toBe('5 pluss 6 er 11. 8 pluss 3 er 11. 8 pluss 3 er like mye som 5 pluss 6.');
});

it('shows where a number is on a line with two ends, and the help has no mark at that place', () => {
  const found: string[] = [];
  for (const max of [20, 100]) {
    for (let number = 1; number < max; number += 1) {
      const { help, show } = lineLesson(number, max, 'nb');
      const at = show.steps.at(-1)!.marks[0]!;
      if (at.kind !== 'dot' || help.marks.some((mark) => mark.kind === 'dot' || mark.kind === 'jump')) found.push(`${number} is given`);
      if (written(help.marks).split(' ').includes(String(number)) || show.says === '') found.push(`${number} is written`);
      for (const marks of [help.marks, show.steps.flatMap((step) => step.marks)]) if (marks.some(outside) || collide(marks)) found.push(`${number} of ${max} drawn wrong: ${written(marks)}`);
    }
  }
  expect(found.slice(0, 10)).toEqual([]);
  expect(lineLesson(37, 100, 'en').help.says).toBe('Halfway is 50. Where is 37?');
});
