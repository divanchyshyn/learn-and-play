import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { problemOf } from '../../maths';
import type { Problem } from '../../maths';
import { BRIDGES_PER_LEVEL } from './rules';
import Play from './Play';

function open(problem: Problem, seed = 'test') {
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => [problem]} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => seed} leave={vi.fn()} />);
  return { solveTask, finishLevel };
}
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

it('shows how much is missing, then pays for the bridge that fits, and opens the next level', async () => {
  const { solveTask, finishLevel } = open(problemOf('plus', 8, 7, 'b'));
  await press('8 m');
  await press('Legg brua');
  expect(await screen.findByText('Brua er 8 m. 7 m for kort.')).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  await press('7 m');
  await press('Legg brua');
  expect(await screen.findByText('Den holder! 8 + 7 = 15')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('plus', 8, 7, 'b'), firstTry: false }]);

  for (let bridge = 1; bridge < BRIDGES_PER_LEVEL; bridge += 1) {
    await press('Neste');
    await press('7 m');
    await press('8 m');
    await press('Legg brua');
    await screen.findByText('Den holder! 7 + 8 = 15');
  }
  expect(finishLevel).not.toHaveBeenCalled();
  await press('Neste');
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('builds with equal beams', async () => {
  const { solveTask } = open(problemOf('times', 7, 8));
  await userEvent.click(within(screen.getByRole('group', { name: 'Bjelker' })).getByRole('button', { name: '8 m' }));
  for (let i = 0; i < 6; i += 1) await press('Én til');
  await press('Legg brua');
  expect(await screen.findByText('Brua er 48 m. 8 m for kort.')).toBeVisible();
  await press('Én til');
  await press('Legg brua');
  expect(await screen.findByText('Den holder! 7 × 8 = 56')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('times', 7, 8), firstTry: false }]);
});
