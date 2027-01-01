import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { drawLoad, landsAt, makeBoard, problemsIn, rivalSign, wayOf } from './rules';
import type { Board, Load, Sign } from './rules';
import Play from './Play';

const seed = 'test';
const NAMES = { '+': 'Pluss', '−': 'Minus' } as const;

const start = (seeds = seed) => openGame(Play, { problems: [problemOf('plus', 8, 5)], seed: seeds });
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
const boardOf = (from: string): Board => makeBoard({ size: 20, tables: [] }, 'all', createRng(from));
const firstLoad = (board: Board, from: string): Load => drawLoad(board, 1, { turn: 0 }, createRng(`${from} 0`));
const put = (square: number) => userEvent.keyboard(String(square));
const flagged = () => document.querySelector<HTMLElement>('[data-flag="true"]')?.dataset.square;

/** A match whose first crate leads to a ladder, or to a plain square. */
const seedWhere = (ladder: boolean): string => {
  for (let i = 0; ; i += 1) {
    const [name, board] = [`s${i}`, boardOf(`s${i}`)];
    const end = 1 + firstLoad(board, name).squares;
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
    last[who] = load.squares;
    const sign: Sign = rivalSign(board, at[who]!, load, 1, createRng(0));
    const way = wayOf(board, at[who]!, load, sign)!;
    await press(NAMES[sign]);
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
      // The sign is settled.
      expect(screen.getByRole('button', { name: 'Pluss' })).toBeDisabled();
      expect(solveTask).toHaveBeenCalledTimes(paid);
    }
    await put(way.end);
    await press('Kjør');
    expect(screen.getByText(new RegExp(`${way.from} \\${sign} ${load.squares} = ${way.end}\\.`))).toBeVisible();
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
  const end = 1 + firstLoad(board, name).squares;
  const { solveTask } = start(name);
  await press('Mot maskinen');
  await press('Pluss');
  await put(end);
  await press('Kjør');
  expect(screen.getByText(new RegExp(`Opp stigen til ${landsAt(board, end)}!`))).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('plus', 1, end - 1), how: 'alone' }]);
  await press('Videre');
  expect(await screen.findByText('Velg pluss eller minus.')).toBeVisible();
  expect(screen.getByLabelText(`Du står på ${landsAt(board, end)}`)).toBeVisible();
  expect(screen.getByRole('group', { name: /Gul står på/ })).not.toHaveAccessibleName(/blå på 1\./);
});

it('drives by itself after two misses, and keeps the ladder locked', async () => {
  const name = seedWhere(true);
  const board = boardOf(name);
  const end = 1 + firstLoad(board, name).squares;
  const { solveTask } = start(name);
  await press('Mot maskinen');
  await press('Pluss');
  for (const wrong of [end + 1, end + 2]) {
    await put(wrong);
    await press('Kjør');
  }
  expect(screen.getByText('Stigen er låst denne gangen.')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('plus', 1, end - 1), how: 'clicked' }]);
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Videre' })).toHaveAttribute('aria-disabled', 'false'), 3000);
  await press('Videre');
  expect(await screen.findByLabelText(`Du står på ${end}`)).toBeVisible();
});

it('moves the flag with the keys, from where the help stopped, and on a press', async () => {
  const name = seedWhere(false);
  const end = 1 + firstLoad(boardOf(name), name).squares;
  start(name);
  await press('To spillere');
  await userEvent.keyboard('+{ArrowUp}{ArrowRight}');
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
    await vi.waitFor(() => expect(screen.queryByText('Velg pluss eller minus.') ?? screen.queryByText(/først/)).not.toBeNull());
    if (screen.queryByText('Velg pluss eller minus.')) {
      const from = Number(screen.getByLabelText(/^Du står på/).textContent);
      const by = Number(screen.getByRole('img', { name: /^Kassa sier/ }).textContent);
      const sign = from + by <= board.size ? '+' : '−';
      await press(NAMES[sign]);
      await put(sign === '+' ? from + by : from - by);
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
    const { squares } = firstLoad(boardOf(name), name);
    start(name);
    await press('Two players');
    await press('Plus');
    await put(squares + 2);
    await press('Drive');
    expect(screen.getByText('It was not there.')).toBeVisible();
    expect(screen.getByText('Yellow: Put the flag where you land.', { exact: false })).toBeVisible();
    await put(squares + 1);
    await press('Drive');
    expect(screen.getByText(`Yellow: 1 + ${squares} = ${squares + 1}.`)).toBeVisible();
  });
});
