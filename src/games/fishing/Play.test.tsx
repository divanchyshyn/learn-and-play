import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng, problemOf } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { deliver, ordersFor, ORDERS_PER_LEVEL, problemsIn } from './rules';
import type { Order } from './rules';
import Play from './Play';

const problems = [problemOf('plus', 8, 5), problemOf('minus', 17, 5), problemOf('plus', 7, 4, 'b'), problemOf('plus', 9, 6)];
const seed = 'test';

/** The fish to press, from what hangs there already to a catch that is right. */
function presses(order: Order): number[] {
  for (let set = 0; set < 2 ** order.fish.length; set += 1) {
    const pressed = order.fish.map((_, i) => i).filter((i) => set & (1 << i));
    if (deliver(order, after(order, pressed)).kind === 'right') return pressed;
  }
  throw new Error('No answer');
}
const after = (order: Order, pressed: readonly number[]): number[] =>
  [...order.aboard.filter((i) => !pressed.includes(i)), ...pressed.filter((i) => !order.aboard.includes(i))];

it('weighs a wrong catch, lets one go, pays for the right ones, and opens the next level', async () => {
  const orders = ordersFor(() => problems, 1, createRng(seed));
  const { solveTask, finishLevel } = openGame(Play, { problems, seed });
  const press = async (fish: number) => userEvent.click(within(screen.getByRole('group', { name: 'Fisk' })).getAllByRole('button')[fish]!);
  const hand = async () => userEvent.click(screen.getByRole('button', { name: 'Lever fangsten' }));

  // The first fish alone is never enough.
  const first = orders[0]!;
  await press(0);
  await hand();
  expect(await screen.findByText(/^Fangsten veier/)).toHaveTextContent(`Fangsten veier ${first.fish[0]} kg.`);
  expect(solveTask).not.toHaveBeenCalled();
  await press(0);

  for (const [i, order] of orders.entries()) {
    expect(finishLevel).not.toHaveBeenCalled();
    const pressed = presses(order);
    for (const fish of pressed) await press(fish);
    await hand();
    expect(await screen.findByText(/^Akkurat!/)).toBeVisible();
    expect(solveTask).toHaveBeenCalledTimes(i + 1);
    expect(solveTask).toHaveBeenLastCalledWith(problemsIn(order, after(order, pressed)).map((problem) => ({ problem, how: i > 0 ? 'alone' : 'helped' })));
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(orders).toHaveLength(ORDERS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('does nothing more when the app takes over', async () => {
  const { nextTask } = openGame(Play, { problems, seed });
  nextTask.mockReturnValue(false);
  const fish = within(screen.getByRole('group', { name: 'Fisk' })).getAllByRole('button');
  for (const i of presses(ordersFor(() => problems, 1, createRng(seed))[0]!)) await userEvent.click(fish[i]!);
  await userEvent.click(screen.getByRole('button', { name: 'Lever fangsten' }));
  await screen.findByText(/^Akkurat!/);
  await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(screen.getByText(/^Akkurat!/)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const order = ordersFor(() => problems, 1, createRng(seed))[0]!;
    openGame(Play, { problems, seed });
    const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));
    const fish = (i: number) => userEvent.click(within(screen.getByRole('group', { name: 'Fish' })).getAllByRole('button')[i]!);
    await fish(0);
    await press('Deliver the catch');
    expect(await screen.findByText(new RegExp(`^The catch weighs ${order.fish[0]} kg\\. \\d+ kg too little\\.`))).toBeVisible();
    await fish(0);
    for (const i of presses(order)) await fish(i);
    await press('Deliver the catch');
    expect(await screen.findByText(/^Exactly right! /)).toBeVisible();
  });
});
