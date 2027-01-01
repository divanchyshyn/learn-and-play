import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { allPaths, drive, YARDS_PER_LEVEL, yardsFor } from './rules';
import type { Yard } from './rules';
import Play from './Play';

const problem = problemOf('plus', 8, 5);
const seed = 'test';

const arrows = (yard: Yard, path: readonly number[]): string =>
  path.slice(1).map((tile, i) => ({ [-yard.wide]: '{ArrowUp}', [yard.wide]: '{ArrowDown}', 1: '{ArrowRight}', [-1]: '{ArrowLeft}' })[tile - path[i]!]).join('');

it('shows what a wrong way gives, then pays for every step of the right one, and opens the next level', async () => {
  const yards = yardsFor(() => [problem], 1, createRng(seed));
  const { solveTask, finishLevel } = openGame(Play, { problems: [problem], seed });

  const first = yards[0]!;
  const wrong = allPaths(first).find((path) => drive(first, path).arrived && drive(first, path).off > 0)!;
  await userEvent.keyboard(`${arrows(first, wrong)}{Enter}`);
  const { charges, off } = drive(first, wrong);
  expect(await screen.findByText(`Batteriet er på ${charges.at(-1)}. Det er ${off} for mye.`)).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.keyboard('{Backspace}'.repeat(wrong.length - 1));

  for (const [i, yard] of yards.entries()) {
    const right = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off === 0)!;
    await userEvent.keyboard(`${arrows(yard, right)}{Enter}`);
    expect(await screen.findByText(`Akkurat ${yard.goal}!`)).toBeVisible();
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(solveTask).toHaveBeenLastCalledWith(drive(yard, right).problems.map((step) => ({ problem: step, how: i > 0 ? 'alone' : 'helped' })));
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(yards).toHaveLength(YARDS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('does nothing more when the app takes over', async () => {
  const { nextTask } = openGame(Play, { problems: [problem], seed });
  nextTask.mockReturnValue(false);
  const yard = yardsFor(() => [problem], 1, createRng(seed))[0]!;
  const right = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off === 0)!;
  await userEvent.keyboard(`${arrows(yard, right)}{Enter}`);
  await screen.findByText(`Akkurat ${yard.goal}!`);
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText(`Akkurat ${yard.goal}!`)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const yard = yardsFor(() => [problem], 1, createRng(seed))[0]!;
    openGame(Play, { problems: [problem], seed });
    const wrong = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off > 0)!;
    await userEvent.keyboard(`${arrows(yard, wrong)}{Enter}`);
    const { charges, off } = drive(yard, wrong);
    expect(await screen.findByText(`The battery is at ${charges.at(-1)}. That is ${off} too much.`)).toBeVisible();
    await userEvent.keyboard('{Backspace}'.repeat(wrong.length - 1));
    const right = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off === 0)!;
    await userEvent.keyboard(`${arrows(yard, right)}{Enter}`);
    expect(await screen.findByText(`Exactly ${yard.goal}!`)).toBeVisible();
  });
});
