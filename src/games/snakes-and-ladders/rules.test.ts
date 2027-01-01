import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, problemOf } from '../../maths';
import type { Rng } from '../../maths';
import { landsAt, makeBoard, openNumbers, opponentUse, placeOf, problemsIn, roll, SKILLS_USED, usesFrom, wayOf } from './rules';
import type { Board, Dice, Use } from './rules';

const OPEN = [
  { size: 20, tables: [] },
  { size: 100, tables: [] },
  { size: 100, tables: [2, 10, 5, 3, 4, 6, 8, 9, 7] },
] as const satisfies Pick<Board, 'size' | 'tables'>[];

const lookAhead = (board: Board, from: number, dice: Dice, rng: Rng): Use => opponentUse(board, from, dice, 1, rng);
const PLUS: readonly Use[] = [{ first: '+', second: '+' }, { first: '+', second: '−' }, { first: '+', second: '' }, { first: '', second: '+' }];
const alwaysPlus = (board: Board, from: number, dice: Dice): Use => PLUS.find((use) => wayOf(board, from, dice, use)) ?? usesFrom(board, from, dice)[0]!;

/** Turns to the last square, and what every move must keep to. */
function play(open: (typeof OPEN)[number], seed: number, choose: typeof lookAhead): number {
  const rng = createRng(`match-${seed}`);
  const board = makeBoard(open, rng);
  let at = 1;
  for (let turn = 1; turn < 1000; turn += 1) {
    const dice = roll(board, rng);
    const way = wayOf(board, at, dice, choose(board, at, dice, rng))!;
    if (way.stops[0] !== at || way.stops.some((square) => square < 1 || square > board.size)) throw new Error(`Off the board: ${way.text}`);
    const problems = problemsIn(way);
    if (problems.length > 2 || problems.some(({ a, b, c }) => Math.max(a, b, c) > board.size)) throw new Error(`Numbers that are not open: ${way.text}`);
    at = landsAt(board, way.stops.at(-1)!);
    if (at === board.size) return turn;
  }
  throw new Error('It never ends');
}

const middle = (numbers: number[]): number => numbers.sort((x, y) => x - y)[Math.floor(numbers.length / 2)]!;

describe.each(OPEN)('a board to $size with tables $tables', (open) => {
  it('has ladders up and hoses down that never share a square, for 1,000 seeds', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const { links, size } = makeBoard(open, createRng(seed));
      expect(links.filter(({ from, to }) => to > from).length).toBeGreaterThanOrEqual(size === 20 ? 1 : 4);
      expect(links.filter(({ from, to }) => to < from).length).toBeGreaterThanOrEqual(size === 20 ? 1 : 3);
      const ends = links.flatMap(({ from, to }) => [from, to]);
      expect(new Set(ends).size).toBe(ends.length);
      expect(ends.every((square) => square > 1 && square < size)).toBe(true);
    }
  });

  it('gives something to choose from on every square, for 1,000 rolls', () => {
    const rng = createRng('rolls');
    const board = makeBoard(open, rng);
    for (let i = 0; i < 1000; i += 1) expect(usesFrom(board, 1 + (i % (board.size - 1)), roll(board, rng)).length).toBeGreaterThanOrEqual(2);
  });

  it('can always be won, and much sooner by looking ahead than by always adding, for 1,000 seeds', () => {
    const seeds = Array.from({ length: 1000 }, (_, seed) => seed);
    const [ahead, plus] = [lookAhead, alwaysPlus].map((choose) => middle(seeds.map((seed) => play(open, seed, choose)))) as [number, number];
    expect(ahead).toBeGreaterThanOrEqual(3);
    expect(ahead).toBeLessThanOrEqual(12);
    // Measured: 3 and 7, 8 and 11, 7 and 13 turns. Here plus is taken only where it fits, also near the top.
    expect(plus / ahead).toBeGreaterThan(1.3);
  });
});

it('puts ten more straight above', () => {
  expect(placeOf(1)).toEqual([0, 0]);
  expect(placeOf(27)).toEqual([6, 2]);
  expect(placeOf(37)).toEqual([6, 3]);
  expect(placeOf(100)).toEqual([9, 9]);
});

const hundred: Board = { size: 100, links: [{ from: 44, to: 74 }], tables: [5] };

it('counts the way: tens straight up, ones along the row, and equal jumps when they are multiplied', () => {
  const way = wayOf(hundred, 27, [20, 3], { first: '+', second: '−' })!;
  expect(way).toMatchObject({ stops: [27, 37, 47, 46, 45, 44], text: '27 + 20 − 3' });
  expect(problemsIn(way)).toEqual([problemOf('plus', 27, 20), problemOf('minus', 47, 3)]);
  expect(landsAt(hundred, 44)).toBe(74);
  const jumps = wayOf(hundred, 27, [3, 5], { first: '+', second: '×' })!;
  expect(jumps).toMatchObject({ stops: [27, 32, 37, 42], text: '27 + 3 × 5' });
  expect(problemsIn(jumps)).toEqual([problemOf('times', 3, 5), problemOf('plus', 27, 15)]);
  expect(wayOf(hundred, 27, [20, 5], { first: '+', second: '×' })).toBeNull();
});

it('takes the way that stays on the board, and may leave a die out', () => {
  expect(wayOf(hundred, 95, [10, 4], { first: '+', second: '−' })).toBeNull();
  expect(wayOf(hundred, 95, [10, 6], { first: '+', second: '−' })!.text).toBe('95 − 6 + 10');
  expect(wayOf(hundred, 98, [5, 4], { first: '+', second: '−' })!.text).toBe('98 − 4 + 5');
  expect(wayOf(hundred, 95, [10, 5], { first: '', second: '+' })).toMatchObject({ text: '95 + 5', stops: [95, 96, 97, 98, 99, 100] });
  expect(wayOf(hundred, 95, [10, 5], { first: '', second: '' })).toBeNull();
});

it('finds what is open', () => {
  const ask = (memory = emptyMemory(), switches = {}) => openNumbers((count, skills = SKILLS_USED) => chooseProblems({ memory, course: { installed: new Set(SKILLS_USED), switches }, skills, count, rng: createRng('open') }));
  expect(ask()).toEqual({ size: 20, tables: [] });
  expect(ask(emptyMemory(), { plus100: true })).toEqual({ size: 20, tables: [] });
  expect(ask(emptyMemory(), { plus100: true, minus100: true })).toEqual({ size: 100, tables: [] });
  expect(ask(emptyMemory(), { plus100: true, minus100: true, table2: true, table7: true })).toEqual({ size: 100, tables: [2, 7] });
});
