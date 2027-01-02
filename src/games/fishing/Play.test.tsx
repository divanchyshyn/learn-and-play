import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { ordersFor, ORDERS_PER_LEVEL, practisedIn } from './rules';
import type { Order } from './rules';
import Play from './Play';

const practice: Practice[] = [{ skill: 'plus20', fact: '5+8' }, { skill: 'minus20', fact: '15-7' }, { skill: 'balance20', fact: 'balance20/over-10' }, { skill: 'missing20', fact: 'missing20/plus-b-big' }];
const seed = 'test';
const ordersOf = (): Order[] => ordersFor(() => practice, 1, createRng(seed));

const button = (name: RegExp) => screen.getByRole('button', { name });
const SEND = /^(Lever fangsten|Slipp vekta|Slipp fisken|Deliver the catch)$/;
const fish = (i: number) => within(screen.getByRole('group', { name: /^Fis[kh]/ })).getAllByRole('button')[i]!;

/** Gives an answer, whatever hangs there. */
async function give(order: Order, answer: readonly number[]): Promise<void> {
  if (order.kind === 'release') {
    await userEvent.keyboard(`${answer[0]}{Enter}`);
    return;
  }
  for (const i of order.fish.keys()) if ((fish(i).getAttribute('aria-pressed') === 'true') !== answer.includes(i)) await userEvent.click(fish(i));
  await userEvent.click(button(SEND));
}
const rightOf = (order: Order): readonly number[] => (order.kind === 'release' ? [order.has - order.goal] : order.way);
/** One that is not among the right ones. */
const wrongOf = (order: Order): readonly number[] => (order.kind === 'release' ? [1] : [order.fish.findIndex((_, i) => !order.way.includes(i))]);

it('has four different orders, tells each once, and opens the next level', async () => {
  const orders = ordersOf();
  expect(new Set(orders.map(({ kind }) => kind))).toEqual(new Set(['catch', 'release', 'balance']));
  const { solveTask, finishLevel } = openGame(Play, { practice, seed });
  for (const [i, order] of orders.entries()) {
    expect(finishLevel).not.toHaveBeenCalled();
    await give(order, rightOf(order));
    expect(screen.getByText(/^Akkurat!/)).toBeVisible();
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(solveTask).toHaveBeenLastCalledWith(practisedIn(order, rightOf(order)).map((problem) => ({ problem, how: 'alone' })));
    await userEvent.click(button(/^Videre$/));
  }
  expect(orders).toHaveLength(ORDERS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('helps after a miss without a number for how far off it was, and keeps what was right', async () => {
  const { solveTask } = openGame(Play, { practice: [{ skill: 'plus20', fact: '5+8' }], seed: 'help' });
  const [first] = ordersFor(() => [{ skill: 'plus20', fact: '5+8' }], 1, createRng('help'));
  if (first?.kind !== 'catch') throw new Error('No catch');
  await give(first, [first.way[0]!]);
  expect(screen.getByText('For lite.')).toBeVisible();
  expect(screen.getByRole('img', { name: `13 i alt. ${first.fish[first.way[0]!]} er på plass. Hva mangler?` })).toBeVisible();
  expect(solveTask).not.toHaveBeenCalled();
  expect(fish(first.way[0]!)).toHaveAttribute('aria-pressed', 'true');
  await userEvent.click(fish(first.way[1]!));
  await userEvent.click(button(SEND));
  expect(screen.getByText(/^Akkurat!/)).toBeVisible();
  expect(solveTask.mock.lastCall![0].map(({ how }) => how)).toEqual(['helped']);
});

it('does not spend the last try on the same fish once more', async () => {
  const [first] = ordersFor(() => [{ skill: 'plus20', fact: '5+8' }], 1, createRng('help'));
  if (first?.kind !== 'catch') throw new Error('No catch');
  const { solveTask } = openGame(Play, { practice: [{ skill: 'plus20', fact: '5+8' }], seed: 'help' });
  await userEvent.click(fish(first.way[0]!));
  // Once too much, as one who is in a hurry does.
  await userEvent.dblClick(button(SEND));
  expect(button(SEND)).toBeDisabled();
  await give(first, first.way);
  expect(solveTask.mock.calls.map(([solved]) => solved[0]!.how)).toEqual(['helped']);
});

it('does it itself after two misses', async () => {
  const [order] = ordersOf();
  const { solveTask } = openGame(Play, { practice, seed });
  await give(order!, wrongOf(order!));
  await give(order!, wrongOf(order!));
  expect(screen.getByText(/Slik gjør du det\./)).toBeVisible();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith(practisedIn(order!, rightOf(order!)).map((problem) => ({ problem, how: 'clicked' })));
});

it('does nothing more when the app takes over', async () => {
  const { nextTask } = openGame(Play, { practice, seed });
  nextTask.mockReturnValue(false);
  const [order] = ordersOf();
  await give(order!, rightOf(order!));
  await userEvent.click(button(/^Videre$/));
  await userEvent.click(button(/^Videre$/));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText(/^Akkurat!/)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const [order] = ordersOf();
    openGame(Play, { practice, seed });
    await give(order!, wrongOf(order!));
    expect(screen.getByText(/^(Too (little|much)|It does not fit yet)\.$/)).toBeVisible();
    await give(order!, rightOf(order!));
    expect(screen.getByText(/^Exactly right! /)).toBeVisible();
  });
});
