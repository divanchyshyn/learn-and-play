import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { check, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import Play from './Play';

const problems = [problemOf('plus', 8, 5), problemOf('plus', 3, 6), problemOf('minus', 9, 4)];
const seed = 'test';

it('lights the clues that are met, then opens, pays, and goes on to the next level', async () => {
  const vaults = vaultsFor(() => problems, 1, createRng(seed));
  const { solveTask, finishLevel } = openGame(Play, { problems, seed });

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
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(vaults[0]!.problems.map((problem) => ({ problem, how: 'helped' })));
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));

  for (const vault of vaults.slice(1)) {
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.keyboard(`${vault.code.join('')}{Enter}`);
    // The press that opened the door does not also go on.
    expect(screen.getByText(`Døra er åpen! Koden er ${vault.code.join('')}.`)).toBeVisible();
    expect(solveTask).toHaveBeenLastCalledWith(vault.problems.map((problem) => ({ problem, how: 'alone' })));
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(vaults).toHaveLength(VAULTS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('does nothing more when the app takes over', async () => {
  const { nextTask } = openGame(Play, { problems, seed });
  nextTask.mockReturnValue(false);
  const code = vaultsFor(() => problems, 1, createRng(seed))[0]!.code.join('');
  await userEvent.keyboard(`${code}{Enter}`);
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText(`Døra er åpen! Koden er ${code}.`)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const { code } = vaultsFor(() => problems, 1, createRng(seed))[0]!;
    openGame(Play, { problems, seed });
    await userEvent.keyboard(`${code.map((digit) => (digit + 1) % 10).join('')}{Enter}`);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^No lamps are lit yet\.$|^\d of \d lamps (is|are) lit\.$|^The dials show/);
    await userEvent.keyboard(`${code.join('')}{Enter}`);
    expect(screen.getByText(`The door is open! The code is ${code.join('')}.`)).toBeVisible();
  });
});
