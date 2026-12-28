import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../../maths';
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
  const solveTask = vi.fn(() => ({ kroner: 5, opened: [] }));
  const finishLevel = vi.fn();
  render(<Play level={1} chooseProblems={() => problems} solveTask={solveTask} finishLevel={finishLevel} newSeed={() => seed} leave={vi.fn()} />);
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
    expect(solveTask).toHaveBeenLastCalledWith(problemsIn(order, after(order, pressed)).map((problem) => ({ problem, firstTry: i > 0 })));
    await userEvent.click(screen.getByRole('button', { name: 'Neste' }));
  }
  expect(orders).toHaveLength(ORDERS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
});
