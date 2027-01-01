import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { GO_ON_AFTER } from '../tries';
import { allPaths, drive, isRightWay, YARDS_PER_LEVEL, yardsFor } from './rules';
import type { Yard } from './rules';
import Play from './Play';

const problem = problemOf('plus', 8, 5);
const seed = 'test';

const arrows = (yard: Yard, path: readonly number[]): string =>
  path.slice(1).map((tile, i) => ({ [-yard.wide]: '{ArrowUp}', [yard.wide]: '{ArrowDown}', 1: '{ArrowRight}', [-1]: '{ArrowLeft}' })[tile - path[i]!]).join('');
const back = (path: readonly number[]): string => '{Backspace}'.repeat(path.length - 1);
const wrongWays = (yard: Yard) => allPaths(yard).filter((path) => drive(yard, path).arrived && !isRightWay(yard, path));
const yards = () => yardsFor(() => [problem], 1, createRng(seed));

/** A slow answer, so that a miss is not taken for a click. */
const think = () => new Promise((done) => setTimeout(done, 5100));

it('helps after a miss without the number it is off by, and pays half for the right way then', async () => {
  const [yard] = yards();
  const { solveTask, finishLevel } = openGame(Play, { problems: [problem], seed });
  const wrong = wrongWays(yard!)[0]!;
  await userEvent.keyboard(`${arrows(yard!, wrong)}{Enter}`);
  const miss = drive(yard!, wrong).off > 0 ? 'For mye.' : 'For lite.';
  expect(screen.getAllByRole('status')[0]).toHaveTextContent(miss);
  expect(screen.getAllByRole('status')[0]).not.toHaveTextContent(new RegExp(`\\b${Math.abs(drive(yard!, wrong).off)}\\b`));
  expect(screen.getByRole('img', { name: /^Du begynner med \d+\./ })).toBeVisible();
  // The same way again is not a try.
  expect(screen.getByRole('button', { name: 'Kjør' })).toBeDisabled();
  expect(solveTask).not.toHaveBeenCalled();

  await userEvent.keyboard(`${back(wrong)}${arrows(yard!, yard!.way)}{Enter}`);
  expect(screen.getAllByRole('status')[0]).toHaveTextContent(`Akkurat ${yard!.goal}!`);
  // A quick right answer is simply right.
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(drive(yard!, yard!.way).problems.map((step) => ({ problem: step, how: 'helped' })));
  expect(finishLevel).not.toHaveBeenCalled();
});

it('goes through all the yards of a level, paying in full', async () => {
  const all = yards();
  const { solveTask, finishLevel } = openGame(Play, { problems: [problem], seed });
  expect(all).toHaveLength(YARDS_PER_LEVEL);
  for (const [i, yard] of all.entries()) {
    await userEvent.keyboard(`${arrows(yard, yard.way)}{Enter}`);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(`Akkurat ${yard.goal}!`);
    expect(solveTask).toHaveBeenLastCalledWith(drive(yard, yard.way).problems.map((step) => ({ problem: step, how: 'alone' })));
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  }
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('drives a right way itself after two misses, and pays nothing', async () => {
  const [yard] = yards();
  const { solveTask } = openGame(Play, { problems: [problem], seed });
  const [one, two] = wrongWays(yard!);
  await userEvent.keyboard(`${arrows(yard!, one!)}`);
  await act(think);
  await userEvent.keyboard('{Enter}');
  await userEvent.keyboard(`${back(one!)}${arrows(yard!, two!)}`);
  await act(think);
  await userEvent.keyboard('{Enter}');
  expect(screen.getAllByRole('status')[0]).toHaveTextContent('Slik gjør du det.');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(drive(yard!, yard!.way).problems.map((step) => ({ problem: step, how: 'shown' })));
  expect(screen.queryByRole('group', { name: 'Planlegg turen' })).toBeNull();
  await act(() => new Promise((done) => setTimeout(done, (GO_ON_AFTER + 0.2) * 1000)));
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(screen.getByText('Nivå 1, tur 2 av 3')).toBeVisible();
}, 20_000);

it('does nothing more when the app takes over', async () => {
  const [yard] = yards();
  const { nextTask } = openGame(Play, { problems: [problem], seed });
  nextTask.mockReturnValue(false);
  await userEvent.keyboard(`${arrows(yard!, yard!.way)}{Enter}`);
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getAllByRole('status')[0]).toHaveTextContent(`Akkurat ${yard!.goal}!`);
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const [yard] = yards();
    openGame(Play, { problems: [problem], seed });
    const wrong = wrongWays(yard!)[0]!;
    await userEvent.keyboard(`${arrows(yard!, wrong)}{Enter}`);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(drive(yard!, wrong).off > 0 ? 'Too much.' : 'Too little.');
    expect(screen.getByRole('img', { name: /^You start with \d+\..*How much is that\?$/ })).toBeVisible();
    await userEvent.keyboard(`${back(wrong)}${arrows(yard!, yard!.way)}{Enter}`);
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(`Exactly ${yard!.goal}!`);
  });
});
