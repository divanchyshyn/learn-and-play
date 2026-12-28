import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { problemOf } from '../../maths';
import type { Problem } from '../../maths';
import { SHOTS_PER_LEVEL } from './rules';
import Play from './Play';

function open(problem: Problem) {
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => [problem]} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => 'test'} leave={vi.fn()} />);
  return { solveTask, finishLevel };
}

it('shows how far a shot missed, then pays for the hit, and opens the next level after the last one', async () => {
  const problem = problemOf('plus', 8, 7, 'b');
  const { solveTask, finishLevel } = open(problem);
  await userEvent.keyboard('4{Enter}');
  expect(await screen.findByText('Skuddet landet på 12 m. 3 m for kort.')).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.keyboard('7{Enter}');
  expect(await screen.findByText('Treff! 8 + 7 = 15')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, firstTry: false }]);

  for (let shot = 1; shot < SHOTS_PER_LEVEL; shot += 1) {
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
    await userEvent.keyboard('7{Enter}');
    await screen.findByRole('button', { name: 'Neste' });
  }
  expect(finishLevel).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(solveTask).toHaveBeenLastCalledWith([{ problem, firstTry: true }]);
});

it('has a lever for tens and one for ones when the numbers are larger', async () => {
  const { solveTask } = open(problemOf('minus', 52, 20));
  const press = async (name: string, times: number) => {
    for (let i = 0; i < times; i += 1) await userEvent.click(screen.getByRole('button', { name }));
  };
  await press('Pluss 10', 3);
  await press('Skyt', 1);
  expect(await screen.findByText('Skuddet landet på 30 m. 2 m for kort.')).toBeVisible();
  await press('Pluss 10', 3);
  await press('Pluss 1', 2);
  await press('Skyt', 1);
  expect(await screen.findByText('Treff! 52 − 20 = 32')).toBeVisible();
  await act(async () => undefined);
  expect(solveTask).toHaveBeenCalledOnce();
});
