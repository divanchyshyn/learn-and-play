import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { drawLoad, keyOf, landsAt, makeBoard, problemsIn, rivalUse, usesFrom, wayOf } from './rules';
import type { Board, Load, Use, Way } from './rules';
import Play from './Play';

const seed = 'test';
const NAMES = { '+': 'Pluss', '−': 'Minus', '×': 'Ganger' } as const;
const FORWARD: Use = { first: '+', second: '+' };

const start = (seeds = seed) => openGame(Play, { problems: [problemOf('plus', 8, 5)], seed: seeds });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const boardOf = (from: string): Board => makeBoard({ size: 20, tables: [] }, 'all', createRng(from));
/** The first move of a match when both crates are added. */
const forward = (board: Board, from: string): Way => wayOf(board, 1, drawLoad(board, 1, { turn: 0 }, createRng(`${from} 0`)), FORWARD)!;
const sign = async ({ load, use }: Pick<Way, 'load' | 'use'>) => {
  await press(`${NAMES[use.first]} ${load[0]}`);
  await press(`${NAMES[use.second]} ${load[1]}`);
};
const put = (square: number) => userEvent.keyboard(String(square));
const flagged = () => document.querySelector<HTMLElement>('[data-flag="true"]')?.dataset.square;

/** A match whose first crates lead to a ladder, or to a plain square. */
const seedWhere = (ladder: boolean): string => {
  for (let i = 0; ; i += 1) {
    const [name, board] = [`s${i}`, boardOf(`s${i}`)];
    const { end } = forward(board, name);
    if (landsAt(board, end) > end === ladder && landsAt(board, end) >= end) return name;
  }
};

it('lets two players race to the last square, each with two tries, and pays only the one of this device', async () => {
  const board = boardOf(seed);
  const { solveTask, finishLevel, nextTask } = start();
  await press('To spillere');

  const at = [1, 1];
  const last = [0, 0];
  let paid = 0;
  for (let turn = 0; !at.includes(board.size); turn += 1) {
    const who = turn % 2;
    const load = drawLoad(board, at[who]!, { turn: Math.floor(turn / 2), last: last[who] }, createRng(`${seed} ${turn}`));
    last[who] = keyOf(load);
    const way = wayOf(board, at[who]!, load, rivalUse(board, at[who]!, load, 1, createRng(0)))!;
    await sign(way);
    // The first turn of each has a mistake in it.
    if (turn < 2) {
      await put(way.end + 1);
      expect(flagged()).toBe(String(way.end + 1));
      // The flag says nothing about right or wrong, and can be moved.
      expect(screen.queryByText('Det var ikke der.')).toBeNull();
      await press('Kjør');
      expect(screen.getByText('Det var ikke der.')).toBeVisible();
      expect(flagged()).toBeUndefined();
      expect(screen.getByRole('button', { name: 'Kjør' })).toBeDisabled();
      // The signs are settled.
      for (const n of load) expect(screen.getByRole('button', { name: `Pluss ${n}` })).toBeDisabled();
      expect(solveTask).toHaveBeenCalledTimes(paid);
    }
    await put(way.end);
    await press('Kjør');
    expect(screen.getByText(`${way.text} = ${way.end}.`, { exact: false })).toBeVisible();
    at[who] = landsAt(board, way.end);
    if (who === 0) {
      paid += 1;
      expect(solveTask).toHaveBeenLastCalledWith(problemsIn(way).map((problem) => ({ problem, how: turn > 1 ? 'alone' : 'helped' })));
    }
    expect(solveTask).toHaveBeenCalledTimes(paid);
    if (!at.includes(board.size)) await press('Videre');
  }
  expect(screen.getByText(/er framme først!/)).toBeVisible();
  expect(finishLevel).not.toHaveBeenCalled();
  expect(nextTask).not.toHaveBeenCalled();
  await press('Videre');
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText('Først til 20 vinner.')).toBeVisible();
});

it('goes up a ladder when the flag is right, then the computer takes its turn', async () => {
  const name = seedWhere(true);
  const board = boardOf(name);
  const way = forward(board, name);
  const { end } = way;
  const { solveTask } = start(name);
  await press('Mot maskinen');
  await sign(way);
  await put(end);
  await press('Kjør');
  expect(screen.getByText(new RegExp(`Opp stigen til ${landsAt(board, end)}!`))).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(problemsIn(way).map((problem) => ({ problem, how: 'alone' })));
  await press('Videre');
  expect(await screen.findByText('Velg pluss eller minus for hver kasse.')).toBeVisible();
  expect(screen.getByLabelText(`Du står på ${landsAt(board, end)}`)).toBeVisible();
  expect(screen.getByRole('group', { name: /Gul står på/ })).not.toHaveAccessibleName(/blå på 1\./);
});

it('drives by itself after two misses, and keeps the ladder locked', async () => {
  const name = seedWhere(true);
  const board = boardOf(name);
  const way = forward(board, name);
  const { end } = way;
  const { solveTask } = start(name);
  await press('Mot maskinen');
  await sign(way);
  for (const wrong of [end + 1, end + 2]) {
    await put(wrong);
    await press('Kjør');
  }
  expect(screen.getByText('Stigen er låst denne gangen.')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(problemsIn(way).map((problem) => ({ problem, how: 'clicked' })));
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Videre' })).toHaveAttribute('aria-disabled', 'false'), 3000);
  await press('Videre');
  expect(await screen.findByLabelText(`Du står på ${end}`)).toBeVisible();
});

it('moves the flag with the keys, from where the help stopped, and on a press', async () => {
  const name = seedWhere(false);
  const { end, load: [a, b] } = forward(boardOf(name), name);
  start(name);
  await press('To spillere');
  // The first sign is for the first crate, and a third begins again. A minus leads off the board from here.
  await userEvent.keyboard('++');
  for (const n of [a, b]) expect(screen.getByRole('button', { name: `Pluss ${n}` })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.keyboard('{ArrowUp}{ArrowRight}');
  expect(flagged()).toBe('12');
  await press('Én tilbake');
  await press('Ti ned');
  expect(flagged()).toBe('1');
  await userEvent.pointer({ keys: '[MouseLeft]', target: document.querySelector('[data-square="17"]')! });
  expect(flagged()).toBe('17');
  // The button to drive has the focus after a key, so that Enter is enough.
  await userEvent.keyboard('{ArrowRight}{Enter}');
  const counted = [...document.querySelectorAll<HTMLElement>('[data-lit="true"]')].map(({ dataset }) => Number(dataset.square));
  expect(counted).not.toContain(end);
  await userEvent.keyboard('{ArrowRight}');
  expect(flagged()).toBe(String(Math.max(...counted) + 1));
});

it('does nothing more when the app takes over', async () => {
  const board = boardOf(seed);
  const { nextTask, chooseProblems } = start();
  const asked = chooseProblems.mock.calls.length;
  nextTask.mockReturnValue(false);
  await press('Mot maskinen');
  // Nobody thinks here, so the computer comes first sooner or later, or the player by luck.
  for (let turn = 0; nextTask.mock.calls.length === 0 && turn < 60; turn += 1) {
    await vi.waitFor(() => expect(screen.queryByText('Velg pluss eller minus for hver kasse.') ?? screen.queryByText(/først/)).not.toBeNull());
    if (screen.queryByText('Velg pluss eller minus for hver kasse.')) {
      const from = Number(screen.getByLabelText(/^Du står på/).textContent);
      const load = screen.getAllByRole('group', { name: /^Kassa sier/ }).map((crate) => Number(crate.textContent!.match(/\d+/)![0])) as [number, number];
      const way = wayOf(board, from, load, usesFrom(board, from, load)[0]!)!;
      await sign(way);
      await put(way.end);
      await press('Kjør');
    }
    await press('Videre');
  }
  await press('Videre');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(chooseProblems).toHaveBeenCalledTimes(asked);
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const name = seedWhere(false);
    const { load, end, text } = forward(boardOf(name), name);
    start(name);
    await press('Two players');
    expect(screen.getByText('Yellow: Choose plus or minus for each crate.')).toBeVisible();
    for (const n of load) await press(`Plus ${n}`);
    await put(end + 1);
    await press('Drive');
    expect(screen.getByText('It was not there.')).toBeVisible();
    expect(screen.getByText('Yellow: Put the flag where you land.', { exact: false })).toBeVisible();
    await put(end);
    await press('Drive');
    expect(screen.getByText(`Yellow: ${text} = ${end}.`)).toBeVisible();
  });
});

it('can multiply the first crate by the second when that table is open', async () => {
  const open = [problemOf('minus', 60, 25), ...[2, 3, 4, 5, 6, 7, 8, 9].map((n) => problemOf('times', n, n))];
  const board = (name: string): Board => makeBoard({ size: 100, tables: [2, 5, 3, 4, 6, 8, 9, 7] }, 'all', createRng(name));
  const first = (name: string): Load => drawLoad(board(name), 1, { turn: 0 }, createRng(`${name} 0`));
  const name = Array.from({ length: 200 }, (_, i) => `t${i}`).find((one) => wayOf(board(one), 1, first(one), { first: '+', second: '×' }))!;
  const [a, b] = first(name);
  const { solveTask } = openGame((props) => <Play {...props} chooseProblems={() => open} />, { seed: name });
  await press('Mot maskinen');
  expect(screen.getByText('Velg pluss, minus eller ganger.')).toBeVisible();
  await press(`Pluss ${a}`);
  await press(`Ganger ${b}`);
  await put(1 + a * b);
  await press('Kjør');
  expect(screen.getByText(`1 + ${a} × ${b} = ${1 + a * b}.`, { exact: false })).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([problemOf('times', a, b), problemOf('plus', 1, a * b)].map((problem) => ({ problem, how: 'alone' })));
});
