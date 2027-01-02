import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import type { Problem } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { BRIDGES_PER_LEVEL, bridgesFor, practisedIn } from './rules';
import type { Mixed } from './rules';
import Play from './Play';

const seed = 'test';
const open = (...problems: Problem[]) => openGame(Play, { problems, seed });
const bridgesOf = (...problems: Problem[]) => bridgesFor(() => problems, 1, createRng(seed));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const beam = (place: number) => within(screen.getByRole('group', { name: /^B(jelker|eams)$/ })).getAllByRole('button')[place]!;
const wrong = ({ stock, way }: Mixed): number => stock.findIndex((_, i) => !way.includes(i));

it('has different bridges, pays once for each, and opens the next level', async () => {
  const problems = [problemOf('plus', 8, 7), problemOf('plus', 6, 5, 'b'), problemOf('plus', 9, 8), problemOf('plus', 3, 9, 'b')];
  const bridges = bridgesOf(...problems) as Mixed[];
  const { solveTask, finishLevel } = open(...problems);
  for (const [i, bridge] of bridges.entries()) {
    expect(finishLevel).not.toHaveBeenCalled();
    for (const place of bridge.way) await userEvent.click(beam(place));
    await press('Legg brua');
    expect(screen.getByText(/^Den holder! /)).toBeVisible();
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(solveTask).toHaveBeenLastCalledWith(practisedIn(bridge, { beams: bridge.way }).map((problem) => ({ problem, how: 'alone' })));
    await press('Videre');
  }
  expect(bridges).toHaveLength(BRIDGES_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('helps after a miss without saying how far off it was, and then does it itself', async () => {
  const problem = problemOf('plus', 8, 7, 'b');
  const [bridge] = bridgesOf(problem) as Mixed[];
  const { solveTask } = open(problem);
  for (let miss = 0; miss < 2; miss += 1) {
    await userEvent.click(beam(wrong(bridge!)));
    await press('Legg brua');
    expect(screen.getByText(/^For (kort|langt)\./)).toBeVisible();
    if (miss === 0) expect(solveTask).not.toHaveBeenCalled();
  }
  expect(screen.getByText(/Slik gjør du det\./)).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'clicked' }]);
});

it('does not spend the last try on the same beams once more', async () => {
  const problem = problemOf('plus', 8, 7);
  const [{ way }] = bridgesOf(problem) as [Mixed];
  const { solveTask } = open(problem);
  const [first, ...rest] = way as [number, ...number[]];
  await userEvent.click(beam(first));
  // Once too much, as one who is in a hurry does.
  await userEvent.dblClick(screen.getByRole('button', { name: 'Legg brua' }));
  expect(screen.getByRole('button', { name: 'Legg brua' })).toBeDisabled();
  for (const place of rest) await userEvent.click(beam(place));
  await press('Legg brua');
  expect(solveTask.mock.calls.map(([solved]) => solved[0]!.how)).toEqual(['helped']);
});

it('builds with equal beams, and keeps the length when it goes up', async () => {
  const { solveTask } = open(problemOf('times', 7, 8));
  await userEvent.click(within(screen.getByRole('group', { name: 'Bjelker' })).getByRole('button', { name: '8 m' }));
  for (let i = 0; i < 6; i += 1) await press('Én til');
  await press('Legg brua');
  expect(screen.getByText('For kort.')).toBeVisible();
  expect(screen.getByText('6 × 8')).toBeVisible();
  // The same again would only spend the last try.
  expect(screen.getByRole('button', { name: 'Legg brua' })).toBeDisabled();
  await press('Én til');
  await press('Legg brua');
  expect(screen.getByText('Den holder! 7 × 8 = 56')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: problemOf('times', 7, 8), how: 'helped' }]);
});

it('cuts a beam, and does nothing more when the app takes over', async () => {
  const problem = problemOf('minus', 17, 9);
  const cut = Array.from({ length: 50 }, (_, i) => `cut ${i}`).find((name) => bridgesFor(() => [problem], 1, createRng(name))[0]!.kind === 'cut')!;
  const { solveTask, nextTask } = openGame(Play, { problems: [problem], seed: cut });
  nextTask.mockReturnValue(false);
  await userEvent.keyboard('8{Enter}');
  expect(screen.getByText('Den holder! 17 − 8 = 9')).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem, how: 'alone' }]);
  await press('Videre');
  await press('Videre');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText('Den holder! 17 − 8 = 9')).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const problem = problemOf('plus', 8, 7, 'b');
    const [bridge] = bridgesOf(problem) as Mixed[];
    open(problem);
    await userEvent.click(beam(wrong(bridge!)));
    await press('Lay the bridge');
    expect(screen.getByText(/^Too (short|long)\.$/)).toBeVisible();
    await userEvent.click(beam(bridge!.way[0]!));
    await press('Lay the bridge');
    expect(screen.getByText('It holds! 8 + 7 = 15')).toBeVisible();
  });
});
