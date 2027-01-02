import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { GO_ON_AFTER } from '../tries';
import { check, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import type { Vault } from './rules';
import Play from './Play';

const problems = [problemOf('plus', 8, 5), problemOf('plus', 3, 6), problemOf('minus', 9, 4)];
const seed = 'test';
const vaults = () => vaultsFor(() => problems, 1, createRng(seed));

const wrongCodes = ({ code }: Vault): string[] => [1, 2, 3].map((by) => [code[0]!, (code[1]! + by) % 10].join(''));
const lamps = () => within(screen.getByRole('list', { name: 'Ledetråder' })).getAllByRole('img').map((lamp) => lamp.getAttribute('aria-label'));
const status = () => screen.getAllByRole('status')[0]!;
const think = () => act(() => new Promise((done) => setTimeout(done, 6100)));

it('lights the clues that are met, draws one after the second miss, and pays half', async () => {
  const [vault] = vaults();
  const { solveTask } = openGame(Play, { problems, seed });
  const [one, two] = wrongCodes(vault!);

  await userEvent.keyboard(`${one}{Enter}`);
  expect(lamps()).toEqual(check(vault!, [...one!].map(Number)).map((lit) => (lit ? 'Lyser' : 'Lyser ikke')));
  expect(status()).toHaveTextContent('Det passer ikke ennå.');
  expect(screen.queryByRole('img', { name: /Tavla/ })).toBeNull();
  // The same code again is not a try.
  expect(screen.getByRole('button', { name: 'Åpne' })).toBeDisabled();

  await userEvent.keyboard(`${two}{Enter}`);
  expect(screen.getByRole('img', { name: /lamper lyser\. Tavla viser tallene som passer med:/ })).toBeVisible();
  // The help never says the code.
  expect(screen.getByRole('img', { name: /Tavla/ }).getAttribute('aria-label')).not.toContain(vault!.code.join(''));
  expect(solveTask).not.toHaveBeenCalled();

  await userEvent.keyboard(`${vault!.code.join('')}{Enter}`);
  expect(status()).toHaveTextContent(`Døra er åpen! Koden er ${vault!.code.join('')}.`);
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(vault!.problems.map((problem) => ({ problem, how: 'helped' })));
});

it('opens, pays in full, and goes on to the next level', async () => {
  const all = vaults();
  const { solveTask, finishLevel } = openGame(Play, { problems, seed });
  expect(all).toHaveLength(VAULTS_PER_LEVEL);
  for (const vault of all) {
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.keyboard(`${vault.code.join('')}{Enter}`);
    // The press that opened the door does not also go on.
    expect(status()).toHaveTextContent(`Døra er åpen! Koden er ${vault.code.join('')}.`);
    expect(solveTask).toHaveBeenLastCalledWith(vault.problems.map((problem) => ({ problem, how: 'alone' })));
    await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  }
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('goes through the clues itself after three misses, and pays nothing', async () => {
  const [vault] = vaults();
  const { solveTask } = openGame(Play, { problems, seed });
  for (const wrong of wrongCodes(vault!)) {
    await think();
    await userEvent.keyboard(`${wrong}{Enter}`);
  }
  expect(status()).toHaveTextContent('Slik gjør du det.');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(vault!.problems.map((problem) => ({ problem, how: 'shown' })));
  // Without motion it is all there at once: every lamp lit and the code on the dials.
  expect(lamps().every((label) => label === 'Lyser')).toBe(true);
  expect(screen.getByRole('img', { name: new RegExp(`står ${vault!.code.join('')} igjen`) })).toBeVisible();
  await act(() => new Promise((done) => setTimeout(done, (GO_ON_AFTER + 0.2) * 1000)));
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(screen.getByText('Nivå 1, dør 2 av 3')).toBeVisible();
}, 30_000);

it('does nothing more when the app takes over', async () => {
  const { nextTask } = openGame(Play, { problems, seed });
  nextTask.mockReturnValue(false);
  const code = vaults()[0]!.code.join('');
  await userEvent.keyboard(`${code}{Enter}`);
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(status()).toHaveTextContent(`Døra er åpen! Koden er ${code}.`);
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const [vault] = vaults();
    openGame(Play, { problems, seed });
    await userEvent.keyboard(`${wrongCodes(vault!)[0]}{Enter}`);
    expect(status()).toHaveTextContent(/^It does not fit yet\. (No lamps are lit\.|\d of \d lamps (is|are) lit\.)$/);
    await userEvent.keyboard(`${vault!.code.join('')}{Enter}`);
    expect(status()).toHaveTextContent(`The door is open! The code is ${vault!.code.join('')}.`);
  });
});
