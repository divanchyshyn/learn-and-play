import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { landsAt, makeBoard, opponentUse, problemsIn, roll, wayOf } from './rules';
import type { Dice, Use } from './rules';
import Play from './Play';

const seed = 'test';
const NAMES = { '+': 'Pluss', '−': 'Minus', '×': 'Ganger' } as const;

async function choose(dice: Dice, use: Use) {
  const groups = screen.getAllByRole('group', { name: /^Terning/ });
  for (const [i, mark] of [use.first, use.second].entries()) {
    if (mark) await userEvent.click(within(groups[i]!).getByRole('button', { name: `${NAMES[mark]} ${dice[i]}` }));
  }
}

const start = () => openGame(Play, { problems: [problemOf('plus', 8, 5)], seed });

it('shows how far off a wrong square is, and lets two players race to the last one', async () => {
  const board = makeBoard({ size: 20, tables: [] }, createRng(seed));
  const { solveTask, finishLevel, nextTask } = start();
  await userEvent.click(screen.getByRole('button', { name: 'To spillere' }));

  const at = [1, 1];
  let paid = 0;
  for (let turn = 0; !at.includes(board.size); turn += 1) {
    const who = turn % 2;
    const dice = roll(board, createRng(`${seed} ${turn}`));
    const use = opponentUse(board, at[who]!, dice, 1, createRng(0));
    const way = wayOf(board, at[who]!, dice, use)!;
    const end = way.stops.at(-1)!;
    await choose(dice, use);
    if (turn === 0) {
      await userEvent.keyboard(String(end + 2));
      await userEvent.click(screen.getByRole('button', { name: 'Klar' }));
      expect(screen.getByText(`${end + 2} er 2 for mye.`)).toBeVisible();
      expect(solveTask).not.toHaveBeenCalled();
    }
    for (const digit of String(end)) await userEvent.click(screen.getByRole('button', { name: digit }));
    await userEvent.click(screen.getByRole('button', { name: 'Klar' }));
    expect(await screen.findByText(new RegExp(`${way.text.replaceAll('+', '\\+')} = ${end}\\.`))).toBeVisible();
    at[who] = landsAt(board, end);
    if (who === 0) {
      paid += 1;
      await vi.waitFor(() => expect(solveTask).toHaveBeenCalledTimes(paid));
      expect(solveTask).toHaveBeenLastCalledWith(problemsIn(way).map((problem) => ({ problem, how: turn > 0 ? 'alone' : 'helped' })));
    }
  }
  const next = await screen.findByRole('button', { name: 'Neste' });
  // Only yellow plays for the memory and the money of this device.
  expect(solveTask).toHaveBeenCalledTimes(paid);
  expect(finishLevel).not.toHaveBeenCalled();
  expect(nextTask).not.toHaveBeenCalled();
  // When the app takes over, the board stays as it was.
  nextTask.mockReturnValueOnce(false);
  await userEvent.click(next);
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(next).toBeVisible();
  await userEvent.click(next);
  expect(screen.getByText('Først til 20 vinner.')).toBeVisible();
});

it('lets the computer take its turn', async () => {
  start();
  await userEvent.click(screen.getByRole('button', { name: 'Mot maskinen' }));
  const board = makeBoard({ size: 20, tables: [] }, createRng(seed));
  const dice = roll(board, createRng(`${seed} 0`));
  await choose(dice, { first: '+', second: '' });
  await userEvent.click(screen.getByRole('button', { name: String(1 + dice[0]) }));
  await userEvent.click(screen.getByRole('button', { name: 'Klar' }));
  expect(await screen.findByText(/^Blå: 1 /)).toBeVisible();
  expect(await screen.findByText('Velg pluss eller minus.')).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    start();
    const [die] = roll(makeBoard({ size: 20, tables: [] }, createRng(seed)), createRng(`${seed} 0`));
    const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
    await press('Two players');
    await userEvent.click(screen.getAllByRole('button', { name: `Plus ${die}` })[0]!);
    await userEvent.keyboard(String(die + 3));
    await press('Done');
    expect(screen.getByText(`${die + 3} is 2 too much.`)).toBeVisible();
    await userEvent.keyboard(String(die + 1));
    await press('Done');
    expect(await screen.findByText(new RegExp(`^Yellow: 1 \\+ ${die} = ${die + 1}\\.`))).toBeVisible();
  });
});
