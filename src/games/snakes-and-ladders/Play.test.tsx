import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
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

function start() {
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => [problemOf('plus', 8, 5)]} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => seed} leave={vi.fn()} />);
  return { solveTask, finishLevel };
}

it('shows how far off a wrong square is, and lets two players race to the last one', async () => {
  const board = makeBoard({ size: 20, tables: [] }, createRng(seed));
  const { solveTask, finishLevel } = start();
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
      expect(screen.getByText(`${end + 2} er 2 for mye. Følg sporet.`)).toBeVisible();
      expect(solveTask).not.toHaveBeenCalled();
    }
    for (const digit of String(end)) await userEvent.click(screen.getByRole('button', { name: digit }));
    await userEvent.click(screen.getByRole('button', { name: 'Klar' }));
    expect(await screen.findByText(new RegExp(`${way.text.replaceAll('+', '\\+')} = ${end}\\.`))).toBeVisible();
    at[who] = landsAt(board, end);
    if (who === 0) {
      paid += 1;
      await vi.waitFor(() => expect(solveTask).toHaveBeenCalledTimes(paid));
      expect(solveTask).toHaveBeenLastCalledWith(problemsIn(way).map((problem) => ({ problem, firstTry: turn > 0 })));
    }
  }
  const next = await screen.findByRole('button', { name: 'Neste' });
  // Only yellow plays for the memory and the money of this device.
  expect(solveTask).toHaveBeenCalledTimes(paid);
  expect(finishLevel).not.toHaveBeenCalled();
  await userEvent.click(next);
  expect(finishLevel).toHaveBeenCalledOnce();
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
