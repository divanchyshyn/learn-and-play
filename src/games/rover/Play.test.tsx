import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { allPaths, drive, YARDS_PER_LEVEL, yardsFor } from './rules';
import type { Yard } from './rules';
import Play from './Play';

const problem = problemOf('plus', 8, 5);
const seed = 'test';

const arrows = (yard: Yard, path: readonly number[]): string =>
  path.slice(1).map((tile, i) => ({ [-yard.wide]: '{ArrowUp}', [yard.wide]: '{ArrowDown}', 1: '{ArrowRight}', [-1]: '{ArrowLeft}' })[tile - path[i]!]).join('');

it('shows what a wrong way gives, then pays for every step of the right one, and opens the next level', async () => {
  const yards = yardsFor(() => [problem], 1, createRng(seed));
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => [problem]} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => seed} leave={vi.fn()} />);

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
    expect(solveTask).toHaveBeenLastCalledWith(drive(yard, right).problems.map((step) => ({ problem: step, firstTry: i > 0 })));
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(yards).toHaveLength(YARDS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});
