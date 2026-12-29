import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { check, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import Play from './Play';

const problems = [problemOf('plus', 8, 5), problemOf('plus', 3, 6), problemOf('minus', 9, 4)];
const seed = 'test';

it('lights the clues that are met, then opens, pays, and goes on to the next level', async () => {
  const vaults = vaultsFor(() => problems, 1, createRng(seed));
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => problems} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => seed} leave={vi.fn()} />);

  // One dial right and one wrong.
  const [a, b] = vaults[0]!.code as [number, number];
  const wrong = [a, (b + 1) % 10];
  await userEvent.keyboard(`${wrong.join('')}{Enter}`);
  const lit = check(vaults[0]!, wrong);
  const lamps = within(screen.getByRole('list', { name: 'Ledetråder' })).getAllByRole('img');
  expect(lamps.map((lamp) => lamp.getAttribute('aria-label'))).toEqual(lit.map((on) => (on ? 'Lyser' : 'Lyser ikke')));
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.click(within(screen.getByRole('group', { name: 'Hjul B' })).getByRole('button', { name: 'Ned' }));
  await userEvent.click(screen.getByRole('button', { name: 'Åpne' }));
  expect(screen.getByText(`Døra er åpen! Koden er ${a}${b}.`)).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(vaults[0]!.problems.map((problem) => ({ problem, firstTry: false })));
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));

  for (const vault of vaults.slice(1)) {
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.keyboard(`${vault.code.join('')}{Enter}`);
    // The press that opened the door does not also go on.
    expect(screen.getByText(`Døra er åpen! Koden er ${vault.code.join('')}.`)).toBeVisible();
    expect(solveTask).toHaveBeenLastCalledWith(vault.problems.map((problem) => ({ problem, firstTry: true })));
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(vaults).toHaveLength(VAULTS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('helps with one clue at a time, and pays as much', async () => {
  const [vault] = vaultsFor(() => problems, 1, createRng(seed));
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  render(<Play level={1} chooseProblems={() => problems} solveTask={solveTask} finishLevel={vi.fn()} newSeed={() => seed} leave={vi.fn()} />);
  const clues = within(screen.getByRole('list', { name: 'Ledetråder' })).getAllByRole('listitem');
  expect(clues.some((clue) => clue.dataset.helped === 'true')).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Hjelp' }));
  expect(clues.filter((clue) => clue.dataset.helped === 'true')).toHaveLength(1);
  await userEvent.keyboard(`${vault!.code.join('')}`);
  await userEvent.click(screen.getByRole('button', { name: 'Åpne' }));
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(vault!.problems.map((problem) => ({ problem, firstTry: false })));
});
