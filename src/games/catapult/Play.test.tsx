import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { rightAnswer, SHOTS_PER_LEVEL, shotsFor } from './rules';
import Play from './Play';

const seed = 'test';
const open = (...practice: Practice[]) => openGame(Play, { practice, seed });
const shotsOf = (...practice: Practice[]) => shotsFor(() => practice, 1, createRng(seed));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

const bond = problemOf('plus', 8, 7, 'b');
/** Equations are made again from their fact, so the same fact is the same problem here. */
const typed = async (n: number) => userEvent.keyboard(`${n}{Enter}`);

it('pays once for each shot, and opens the next level after the last one', async () => {
  const practice: Practice[] = [problemOf('plus', 8, 5), problemOf('plus', 9, 7), problemOf('minus', 15, 7), problemOf('minus', 13, 4)];
  const { solveTask, finishLevel } = open(...practice);
  for (const [i, shot] of shotsOf(...practice).entries()) {
    expect(finishLevel).not.toHaveBeenCalled();
    await typed(rightAnswer(shot));
    expect(screen.getByText(/^Treff! /)).toBeVisible();
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(solveTask.mock.lastCall![0]).toMatchObject([{ how: 'alone' }]);
    await press('Videre');
  }
  expect(solveTask).toHaveBeenCalledTimes(SHOTS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('helps after a miss without a number for how far off it was, and then does it itself', async () => {
  const { solveTask } = open(problemOf('plus', 8, 5));
  await typed(1);
  expect(screen.getByText('For kort.')).toBeVisible();
  expect(screen.queryByText(/landet/)).toBeNull();
  expect(solveTask).not.toHaveBeenCalled();
  await typed(19);
  expect(screen.getByText(/Slik gjør du det\./)).toBeVisible();
  expect(solveTask).toHaveBeenCalledOnce();
  expect(solveTask.mock.lastCall![0]).toMatchObject([{ how: 'clicked' }]);
});

it('has a lever for tens and one for ones when the numbers are larger', async () => {
  const practice: Practice = { skill: 'plus100', fact: problemOf('plus', 32, 20).fact };
  const shot = shotsOf(practice)[0]!;
  const { solveTask } = open(practice);
  const answer = rightAnswer(shot);
  const wind = async (name: string, times: number) => {
    for (let i = 0; i < times; i += 1) await press(name);
  };
  await wind('Pluss 10', Math.floor(answer / 10));
  await wind('Pluss 1', (answer % 10) + 1);
  await press('Skyt');
  expect(screen.getByText('For langt.')).toBeVisible();
  // What is wound in stays, and the same again would only spend the last try.
  expect(screen.getByLabelText('Vinsjen')).toHaveTextContent(`${answer + 1}m`);
  expect(screen.getByRole('button', { name: 'Skyt' })).toBeDisabled();
  await press('Minus 1');
  await press('Skyt');
  expect(screen.getByText(/^Treff! /)).toBeVisible();
  expect(solveTask).toHaveBeenCalledOnce();
});

it('finds a number on a line, and close is right', async () => {
  const practice: Practice = { skill: 'line100', fact: 'line100/low' };
  const { target } = shotsOf(practice)[0]!;
  const { solveTask, nextTask } = open(practice);
  nextTask.mockReturnValue(false);
  const aim = () => screen.getByRole('slider', { name: 'Siktet, fra 0 til 100' });
  expect(screen.getByText(`Sett siktet der ${target} er, og skyt.`)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Skyt' })).toBeDisabled();
  fireEvent.keyDown(aim(), { key: 'End' });
  await press('Skyt');
  expect(screen.getByText('For langt.')).toBeVisible();
  for (let i = 0; i < 100 - target - 4; i += 1) fireEvent.keyDown(aim(), { key: 'ArrowLeft' });
  await press('Skyt');
  expect(screen.getByText(`Treff! Der er ${target}.`)).toBeVisible();
  expect(solveTask).toHaveBeenCalledOnce();
  expect(solveTask.mock.lastCall![0][0]!.problem).toEqual(practice);
  // The app takes over: nothing more happens here.
  await press('Videre');
  await press('Videre');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText(`Treff! Der er ${target}.`)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const practice: Practice = { skill: bond.skill, fact: bond.fact };
    const shot = shotsOf(practice)[0]!;
    open(practice);
    await typed(0);
    expect(screen.getByText(/^Too (short|long)\.$/)).toBeVisible();
    await typed(rightAnswer(shot));
    expect(screen.getByText(/^Hit! /)).toBeVisible();
    await press('Go on');
  });
});
