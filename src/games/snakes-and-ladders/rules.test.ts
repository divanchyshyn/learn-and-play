import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, problemOf } from '../../maths';
import { helpLines, showLines } from './lesson';
import { blindOn, canMultiply, drawLoad, hasNumber, keyOf, landsAt, makeBoard, openNumbers, placeOf, playMatch, problemsIn, reachOf, rivalNow, rivalUse, showsAt, SKILLS_USED, usesFrom, wayOf } from './rules';
import type { Board, Habits, Load, Use, Way } from './rules';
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

  it('has two crates that lead somewhere from every square at every turn, never ten and never the same twice', () => {
    for (const seed of SEEDS) {
      const rng = createRng(`crates ${seed}`);
      const board = makeBoard(open, seed % 2 === 0 ? 'all' : 'tens', rng);
      const from = 1 + (seed % (board.size - 1));
      let last = 0;
      for (let turn = 0; turn < 12; turn += 1) {
        const load = drawLoad(board, from, { turn, last }, rng);
        const [a, b] = load;
        if (a === 10 || b === 10 || Math.min(a, b) < 2 || keyOf(load) === last || (a + b > reachOf(board))) throw new Error(`${a} and ${b} after ${last}`);
        last = keyOf(load);
        const uses = usesFrom(board, from, load);
        // One way alone is no choice, and every sign that can be chosen has a way.
        if (uses.length < 2) throw new Error(`Only ${uses.length} ways from ${from} with ${a} and ${b}`);
        for (const use of uses) {
          const way = wayOf(board, from, load, use)!;
          const problems = problemsIn(way);
          // One `expect` for each of these would take longer than all the rest.
          const wrong = [
            problems.length !== 2 || problems[1]!.answer !== way.end,
            problems.some(({ a, b, c }) => Math.max(a, b, c) > board.size),
            way.stops.some((square) => square < 1 || square > board.size) || way.stops.at(-1) !== way.end || way.end === from,
            way.stops[way.known] !== way.legs[0].to,
            // The last square ends the match, so nobody drives over it and back.
            way.stops.slice(0, -1).includes(board.size),
          ].indexOf(true);
          if (wrong >= 0) throw new Error(`Rule ${wrong} is broken: ${way.text} by ${way.stops.join()}`);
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
      for (const use of usesFrom(board, from, load)) {
        const way = wayOf(board, from, load, use)!;
        if (way.known < 1 || way.known >= way.stops.length - 1 || way.stops[way.known] === way.end) throw new Error(`Helps with ${way.known} of ${way.stops.join()}`);
        const asked = [from, ...load];
        for (const t of [WORDS.nb, WORDS.en]) {
          const { lines, says } = helpLines(way, t);
          if (!asked.includes(way.end) && [...lines, says].some((words) => numbersIn(words).includes(way.end))) throw new Error(`Says the answer: ${says}`);
          if (numbersIn(showLines(way, undefined, t).lines.join()).at(-1) !== way.end) throw new Error(`Does not show ${way.text}`);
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
const way = (from: number, load: Load, signs = '++'): Way => wayOf(hundred, from, load, { first: signs[0], second: signs[1] } as Use)!;

it('drives one crate after the other, whole tens straight up and ones along the row, and equal parts one by one', () => {
  expect(way(27, [20, 3]).stops).toEqual([27, 37, 47, 48, 49, 50]);
  expect(way(27, [20, 3], '+−').stops).toEqual([27, 37, 47, 46, 45, 44]);
  expect(way(27, [3, 5], '+×').stops).toEqual([27, 32, 37, 42]);
  expect(problemsIn(way(27, [20, 3], '+−'))).toEqual([problemOf('plus', 27, 20), problemOf('minus', 47, 3)]);
  expect(problemsIn(way(27, [3, 5], '+×'))).toEqual([problemOf('times', 3, 5), problemOf('plus', 27, 15)]);
});

it('takes the crates in the order that stays on the board, and never over the last square', () => {
  expect(way(15, [20, 6], '−+').text).toBe('15 + 6 − 20');
  expect(way(80, [20, 4], '+−').text).toBe('80 − 4 + 20');
  expect(way(80, [20, 4], '+−').stops).not.toContain(100);
  expect(wayOf(hundred, 95, [20, 4], { first: '+', second: '−' })).toBeNull();
  expect(wayOf(hundred, 50, [5, 5], { first: '+', second: '−' })).toBeNull();
});

it('multiplies only with a table that is open', () => {
  expect([[3, 5], [5, 3], [20, 5], [6, 5]].map(([a, b]) => canMultiply(hundred, [a!, b!]))).toEqual([true, false, false, true]);
  expect(usesFrom(hundred, 50, [3, 5]).map(({ first, second }) => first + second)).toEqual(['++', '+−', '+×', '−+', '−−', '−×']);
  expect(usesFrom(hundred, 50, [5, 3])).toHaveLength(4);
});

it('helps with the first crate, or with all equal parts but one', () => {
  expect(way(27, [20, 3]).legs.map(({ by, to }) => [by, to])).toEqual([['20', 47], ['3', 50]]);
  expect(way(27, [3, 5], '+×').legs.map(({ by, to }) => [by, to])).toEqual([['2 × 5', 37], ['5', 42]]);
  expect(helpLines(way(27, [20, 3], '+−'), WORDS.nb)).toEqual({ lines: ['27 + 20 = 47', '47 − 3 = ?'], says: '27 pluss 20 er 47. 47 minus 3 er hva?' });
  // It ends on 2, so 2 × 7 is not said.
  expect(helpLines(wayOf({ ...hundred, tables: [7] }, 23, [3, 7], { first: '−', second: '×' })!, WORDS.en)).toEqual({ lines: ['9 − 7 = ?'], says: '9 minus 7 is what?' });
});

it('locks a ladder when the game had to show the way, but never a snake', () => {
  expect([landsAt(hundred, 44), landsAt(hundred, 44, true)]).toEqual([74, 44]);
  expect([landsAt(hundred, 60), landsAt(hundred, 60, true)]).toEqual([31, 31]);
  expect(showLines(way(20, [20, 4]), hundred.links[0], WORDS.nb).lines).toEqual(['20 + 20 = 40', '40 + 4 = 44', 'Stigen er låst denne gangen.']);
  expect(showLines(way(50, [2, 5], '+×'), hundred.links[1], WORDS.nb).lines).toEqual(['50 + 2 × 5 = 60', 'Ned slangen til 31!']);
});

it('hides more numbers as the levels go up, but never the first and the last', () => {
  const shown = (level: number): number => Array.from({ length: 100 }, (_, i) => i + 1).filter((square) => hasNumber({ size: 100, shows: showsAt(level) }, square)).length;
  expect([1, 5, 6, 10, 11, 20].map(shown)).toEqual([100, 100, 21, 21, 11, 11]);
  for (const shows of ['all', 'fives', 'tens'] as const) expect([1, 100].every((square) => hasNumber({ size: 100, shows }, square))).toBe(true);
});

it('lets the computer look where it lands, and adjust to who it plays against', () => {
  // Two steps back leads to the ladder.
  expect(rivalUse(hundred, 52, [5, 3], 1, createRng(1))).toEqual({ first: '−', second: '−' });
  expect(rivalUse(hundred, 30, [20, 3], 1, createRng(1))).toEqual({ first: '+', second: '+' });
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
