import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { problemOf } from '../../maths';
import type { Problem } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { BRIDGES_PER_LEVEL } from './rules';
import Play from './Play';

const open = (problem: Problem) => openGame(Play, { problems: [problem] });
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
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('plus', 8, 7, 'b'), how: 'helped' }]);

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
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('times', 7, 8), how: 'helped' }]);
});

it('does nothing more when the app takes over', async () => {
  const { nextTask } = open(problemOf('plus', 8, 7, 'b'));
  nextTask.mockReturnValue(false);
  await press('8 m');
  await press('7 m');
  await press('Legg brua');
  await screen.findByText('Den holder! 8 + 7 = 15');
  await press('Neste');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText('Den holder! 8 + 7 = 15')).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    open(problemOf('plus', 8, 7, 'b'));
    await press('8 m');
    await press('Lay the bridge');
    expect(await screen.findByText('The bridge is 8 m. 7 m too short.')).toBeVisible();
    await press('7 m');
    await press('Lay the bridge');
    expect(await screen.findByText('It holds! 8 + 7 = 15')).toBeVisible();
  });
});
