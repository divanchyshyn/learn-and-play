import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, problemOf } from '../../maths';
import { helpLines, showLines } from './lesson';
import { blindOn, drawLoad, hasNumber, helpOf, landsAt, legsOf, makeBoard, openNumbers, placeOf, playMatch, problemsIn, reachOf, rivalNow, rivalSign, showsAt, signsFrom, SKILLS_USED, wayOf } from './rules';
import type { Board, Habits, Way } from './rules';
import { WORDS } from './words';

const OPEN = [
  { size: 20, tables: [] },
  { size: 100, tables: [] },
  { size: 100, tables: [2, 5, 3, 4, 6, 8, 9, 7] },
] as const satisfies Pick<Board, 'size' | 'tables'>[];

const THINKS: Habits = { looks: 0.85, alone: 0.85, helped: 0.7 };
const STRUGGLES: Habits = { looks: 0.6, alone: 0.55, helped: 0.5 };

const SEEDS = Array.from({ length: 1000 }, (_, seed) => seed);
const numbersIn = (words: string): number[] => (words.match(/\d+/g) ?? []).map(Number);

describe.each(OPEN)('a board to $size with tables $tables', (open) => {
  it('has ladders up and hoses down that never share a square, for 1,000 seeds', () => {
    for (const seed of SEEDS) {
      const { links, size } = makeBoard(open, 'all', createRng(seed));
      expect(links.filter(({ from, to }) => to > from).length).toBeGreaterThanOrEqual(size === 20 ? 1 : 4);
      expect(links.filter(({ from, to }) => to < from).length).toBeGreaterThanOrEqual(size === 20 ? 1 : 3);
      const ends = links.flatMap(({ from, to }) => [from, to]);
      expect(new Set(ends).size).toBe(ends.length);
      expect(ends.every((square) => square > 1 && square < size)).toBe(true);
    }
  });

  it('has a crate that can be driven from every square at every turn, and that is never ten and never the same twice', () => {
    for (const seed of SEEDS) {
      const rng = createRng(`crates ${seed}`);
      const board = makeBoard(open, 'all', rng);
      const from = 1 + (seed % (board.size - 1));
      let last = 0;
      for (let turn = 0; turn < 12; turn += 1) {
        const load = drawLoad(board, from, { turn, last }, rng);
        if (load.squares === 10 || load.squares === last || load.squares < 2 || load.squares > reachOf(board)) throw new Error(`${load.squares} after ${last}`);
        last = load.squares;
        const signs = signsFrom(board, from, load);
        if (signs.length === 0) throw new Error(`Nowhere to go from ${from} with ${load.squares}`);
        for (const sign of signs) {
          const way = wayOf(board, from, load, sign)!;
          // The flag has one right square, and the problems that are told have it as their answer.
          const problems = problemsIn(way);
          expect(problems.at(-1)!.answer).toBe(way.end);
          expect(problems.every(({ a, b, c }) => Math.max(a, b, c) <= board.size)).toBe(true);
          expect(way.stops.at(-1)).toBe(way.end);
        }
      }
    }
  });

  it('helps with a part of the way, never with all of it, and never says the answer', () => {
    const rng = createRng('help');
    for (let i = 0; i < 4000; i += 1) {
      const board = makeBoard(open, 'all', createRng(i % 20));
      const from = 1 + (i % (board.size - 1));
      const load = drawLoad(board, from, { turn: i % 9 }, rng);
      for (const sign of signsFrom(board, from, load)) {
        const way = wayOf(board, from, load, sign)!;
        const known = helpOf(way);
        expect(known).toBeGreaterThan(0);
        expect(known).toBeLessThan(way.stops.length - 1);
        expect(way.stops.slice(0, known + 1)).not.toContain(way.end);
        const asked = [from, load.squares, ...(load.times ?? [])];
        for (const t of [WORDS.nb, WORDS.en]) {
          const { lines, says } = helpLines(way, t);
          for (const words of [...lines, says]) if (!asked.includes(way.end)) expect(numbersIn(words), says).not.toContain(way.end);
          expect(numbersIn(showLines(way, undefined, t).lines.join()).at(-1)).toBe(way.end);
        }
      }
    }
  });

  it('is hit by chance at most 1 time in 10, from every square', () => {
    for (let from = 1; from < open.size; from += 1) expect(blindOn(open, from)[0], String(from)).toBeLessThanOrEqual(0.1);
  });

  it('gives a fair match that is neither short nor long, and that clicking does not win', () => {
    const [thinker, struggler, clicker] = [THINKS, STRUGGLES, null].map((habits) => {
      const matches = Array.from({ length: 3000 }, (_, seed) => playMatch(open, habits, createRng(`match ${seed}`)));
      const turns = matches.map((match) => match.turns).sort((a, b) => a - b);
      const at = (share: number): number => turns[Math.floor(turns.length * share)]!;
      return { won: matches.filter(({ won }) => won).length / matches.length, few: at(0.1), middle: at(0.5), many: at(0.9), most: at(0.99) };
    }) as [Match, Match, Match];
    console.log(JSON.stringify({ thinker, struggler, clicker }));
    expect(thinker.won).toBeGreaterThan(0.6);
    expect(thinker.won).toBeLessThan(0.75);
    expect(struggler.won).toBeGreaterThan(0.42);
    expect(struggler.won).toBeLessThan(0.58);
    expect(clicker.won).toBeLessThan(0.2);
    for (const { few, middle, many, most } of [thinker, struggler]) {
      expect(few).toBeGreaterThanOrEqual(5);
      expect(middle).toBeGreaterThanOrEqual(6);
      expect(middle).toBeLessThanOrEqual(7);
      expect(many).toBeLessThanOrEqual(9);
      expect(most).toBeLessThanOrEqual(13);
    }
  });
});

interface Match {
  won: number;
  few: number;
  middle: number;
  many: number;
  most: number;
}

it('puts ten more straight above', () => {
  expect(placeOf(1)).toEqual([0, 0]);
  expect(placeOf(27)).toEqual([6, 2]);
  expect(placeOf(37)).toEqual([6, 3]);
  expect(placeOf(100)).toEqual([9, 9]);
});

const hundred: Board = { size: 100, links: [{ from: 44, to: 74 }, { from: 60, to: 31 }], tables: [5], shows: 'all' };
const way = (from: number, squares: number, sign: '+' | '−' = '+', times?: readonly [number, number]): Way => wayOf(hundred, from, { squares, ...(times && { times }) }, sign)!;

it('drives whole tens straight up, then ones along the row, and equal parts one by one', () => {
  expect(way(27, 23).stops).toEqual([27, 37, 47, 48, 49, 50]);
  expect(way(27, 12, '−').stops).toEqual([27, 17, 16, 15]);
  expect(way(27, 15, '+', [3, 5]).stops).toEqual([27, 32, 37, 42]);
  expect(problemsIn(way(27, 15, '+', [3, 5]))).toEqual([problemOf('times', 3, 5), problemOf('plus', 27, 15)]);
  expect(wayOf(hundred, 95, { squares: 12 }, '+')).toBeNull();
  expect(signsFrom(hundred, 5, { squares: 12 })).toEqual(['+']);
});

it('helps with the whole tens, or up to the next ten, or with all equal parts but one', () => {
  expect(legsOf(way(27, 23)).map(({ by, to }) => [by, to])).toEqual([['20', 47], ['3', 50]]);
  expect(legsOf(way(27, 30)).map(({ by, to }) => [by, to])).toEqual([['20', 47], ['10', 57]]);
  expect(legsOf(way(27, 8)).map(({ by, to }) => [by, to])).toEqual([['3', 30], ['5', 35]]);
  expect(legsOf(way(23, 7, '−')).map(({ by, to }) => [by, to])).toEqual([['3', 20], ['4', 16]]);
  expect(legsOf(way(21, 7)).map(({ by, to }) => [by, to])).toEqual([['3', 24], ['4', 28]]);
  expect(legsOf(way(27, 15, '+', [3, 5])).map(({ by, to }) => [by, to])).toEqual([['2 × 5', 37], ['5', 42]]);
  expect(helpLines(way(27, 23), WORDS.nb)).toEqual({ lines: ['27 + 20 = 47', '47 + 3 = ?'], says: '27 pluss 20 er 47. 47 pluss 3 er hva?' });
  // What is left is as much as the answer, so it is not said.
  expect(helpLines(way(24, 17, '−'), WORDS.en)).toEqual({ lines: ['24 − 10 = 14'], says: '24 minus 10 is 14. Then take away the rest.' });
});

it('locks a ladder when the game had to show the way, but never a snake', () => {
  expect([landsAt(hundred, 44), landsAt(hundred, 44, true)]).toEqual([74, 44]);
  expect([landsAt(hundred, 60), landsAt(hundred, 60, true)]).toEqual([31, 31]);
  expect(showLines(way(40, 4), hundred.links[0], WORDS.nb).lines).toEqual(['40 + 4 = 44', 'Stigen er låst denne gangen.']);
  expect(showLines(way(52, 8), hundred.links[1], WORDS.nb).lines).toEqual(['52 + 8 = 60', 'Ned slangen til 31!']);
});

it('hides more numbers as the levels go up, but never the first and the last', () => {
  const shown = (level: number): number => Array.from({ length: 100 }, (_, i) => i + 1).filter((square) => hasNumber({ size: 100, shows: showsAt(level) }, square)).length;
  expect([1, 5, 6, 10, 11, 20].map(shown)).toEqual([100, 100, 21, 21, 11, 11]);
  for (const shows of ['all', 'fives', 'tens'] as const) expect([1, 100].every((square) => hasNumber({ size: 100, shows }, square))).toBe(true);
});

it('lets the computer look where it lands, and adjust to who it plays against', () => {
  expect(rivalSign(hundred, 52, { squares: 8 }, 1, createRng(1))).toBe('−');
  const ahead = rivalNow(hundred, [20, 60], ['alone', 'alone', 'helped']);
  const behind = rivalNow(hundred, [60, 20], ['alone', 'alone', 'helped']);
  const clicked = rivalNow(hundred, [20, 60], ['clicked', 'clicked', 'clicked']);
  expect(ahead.care).toBeLessThan(behind.care);
  expect(ahead.luck).toBeLessThan(behind.luck);
  expect(clicked.care).toBeGreaterThan(ahead.care);
  expect(clicked.luck).toBeGreaterThan(behind.luck);
});

it('finds what is open', () => {
  const ask = (memory = emptyMemory(), switches = {}) => openNumbers((count, skills = SKILLS_USED) => chooseProblems({ memory, course: { installed: new Set(SKILLS_USED), switches }, skills, count, rng: createRng('open') }));
  expect(ask()).toEqual({ size: 20, tables: [] });
  expect(ask(emptyMemory(), { plus100: true })).toEqual({ size: 20, tables: [] });
  expect(ask(emptyMemory(), { plus100: true, minus100: true })).toEqual({ size: 100, tables: [] });
  expect(ask(emptyMemory(), { plus100: true, minus100: true, table2: true, table7: true })).toEqual({ size: 100, tables: [2, 7] });
});
