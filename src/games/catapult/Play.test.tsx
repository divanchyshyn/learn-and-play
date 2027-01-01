import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problemOf } from '../../maths';
import type { Problem } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { SHOTS_PER_LEVEL } from './rules';
import Play from './Play';

const open = (problem: Problem) => openGame(Play, { problems: [problem] });

it('shows how far a shot missed, then pays for the hit, and opens the next level after the last one', async () => {
  const problem = problemOf('plus', 8, 7, 'b');
  const { solveTask, finishLevel } = open(problem);
  await userEvent.keyboard('4{Enter}');
  expect(await screen.findByText('Skuddet landet på 12 m. 3 m for kort.')).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.keyboard('7{Enter}');
  expect(await screen.findByText('Treff! 8 + 7 = 15')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'helped' }]);

  for (let shot = 1; shot < SHOTS_PER_LEVEL; shot += 1) {
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
    await userEvent.keyboard('7{Enter}');
    await screen.findByRole('button', { name: 'Neste' });
  }
  expect(finishLevel).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(solveTask).toHaveBeenLastCalledWith([{ problem, how: 'alone' }]);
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

it('does nothing more when the app takes over', async () => {
  const { nextTask, solveTask } = open(problemOf('plus', 8, 7, 'b'));
  nextTask.mockReturnValue(false);
  await userEvent.keyboard('7{Enter}');
  await userEvent.click(await screen.findByRole('button', { name: 'Neste' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText('Treff! 8 + 7 = 15')).toBeVisible();
  expect(solveTask).toHaveBeenCalledOnce();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    open(problemOf('plus', 8, 7, 'b'));
    expect(screen.getByText('The winch is at 8 m. The containers are 15 m away. How many metres more?')).toBeVisible();
    await userEvent.keyboard('4{Enter}');
    expect(await screen.findByText('The shot landed at 12 m. 3 m too short.')).toBeVisible();
    await userEvent.keyboard('7{Enter}');
    expect(await screen.findByText('Hit! 8 + 7 = 15')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  });
});
