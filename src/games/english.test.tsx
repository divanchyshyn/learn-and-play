import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createRng, problemOf } from '../maths';
import type { Problem } from '../maths';
import { progress } from '../progress';
import Bridge from './bridge/Play';
import Catapult from './catapult/Play';
import type { GameProps } from './contract';
import Fishing from './fishing/Play';
import { deliver, ordersFor } from './fishing/rules';
import Rover from './rover/Play';
import { allPaths, drive, yardsFor } from './rover/rules';
import Snakes from './snakes-and-ladders/Play';
import { makeBoard, roll } from './snakes-and-ladders/rules';
import Vault from './vault/Play';
import { vaultsFor } from './vault/rules';

/** Every game in English: a mistake first, and then the right answer. */

const seed = 'test';
const open = (Play: (props: GameProps) => React.ReactNode, problems: Problem[]) =>
  render(<Play level={1} chooseProblems={() => problems} solveTask={() => ({ kroner: 5, opened: [] })} finishLevel={vi.fn()} newSeed={() => seed} leave={vi.fn()} />);
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

beforeEach(() => act(() => progress.setLanguage('en')));
afterEach(() => progress.setLanguage('nb'));

it('Catapult', async () => {
  open(Catapult, [problemOf('plus', 8, 7, 'b')]);
  expect(screen.getByText('The winch is at 8 m. The containers are 15 m away. How many metres more?')).toBeVisible();
  await userEvent.keyboard('4{Enter}');
  expect(await screen.findByText('The shot landed at 12 m. 3 m too short.')).toBeVisible();
  await userEvent.keyboard('7{Enter}');
  expect(await screen.findByText('Hit! 8 + 7 = 15')).toBeVisible();
  await press('Next');
});

it('Bridge', async () => {
  open(Bridge, [problemOf('plus', 8, 7, 'b')]);
  await press('8 m');
  await press('Lay the bridge');
  expect(await screen.findByText('The bridge is 8 m. 7 m too short.')).toBeVisible();
  await press('7 m');
  await press('Lay the bridge');
  expect(await screen.findByText('It holds! 8 + 7 = 15')).toBeVisible();
});

it('Fishing', async () => {
  const problems = [problemOf('plus', 8, 5), problemOf('minus', 17, 5), problemOf('plus', 7, 4, 'b'), problemOf('plus', 9, 6)];
  const order = ordersFor(() => problems, 1, createRng(seed))[0]!;
  open(Fishing, problems);
  const fish = (i: number) => userEvent.click(within(screen.getByRole('group', { name: 'Fish' })).getAllByRole('button')[i]!);
  await fish(0);
  await press('Deliver the catch');
  expect(await screen.findByText(new RegExp(`^The catch weighs ${order.fish[0]} kg\\. \\d+ kg too little\\.`))).toBeVisible();
  await fish(0);
  const right = Array.from({ length: 2 ** order.fish.length }, (_, set) => order.fish.map((_, i) => i).filter((i) => set & (1 << i))).find((caught) => deliver(order, caught).kind === 'right')!;
  for (const i of right) await fish(i);
  await press('Deliver the catch');
  expect(await screen.findByText(/^Exactly right! /)).toBeVisible();
});

it('Rover', async () => {
  const problems = [problemOf('plus', 8, 5)];
  const yard = yardsFor(() => problems, 1, createRng(seed))[0]!;
  open(Rover, problems);
  const keys = (path: readonly number[]) =>
    path.slice(1).map((tile, i) => ({ [-yard.wide]: '{ArrowUp}', [yard.wide]: '{ArrowDown}', 1: '{ArrowRight}', [-1]: '{ArrowLeft}' })[tile - path[i]!]).join('');
  const wrong = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off > 0)!;
  await userEvent.keyboard(`${keys(wrong)}{Enter}`);
  const { charges, off } = drive(yard, wrong);
  expect(await screen.findByText(`The battery is at ${charges.at(-1)}. That is ${off} too much.`)).toBeVisible();
  await userEvent.keyboard('{Backspace}'.repeat(wrong.length - 1));
  const right = allPaths(yard).find((path) => drive(yard, path).arrived && drive(yard, path).off === 0)!;
  await userEvent.keyboard(`${keys(right)}{Enter}`);
  expect(await screen.findByText(`Exactly ${yard.goal}!`)).toBeVisible();
});

it('Vault', async () => {
  const problems = [problemOf('plus', 8, 5), problemOf('plus', 3, 6), problemOf('minus', 9, 4)];
  const { code } = vaultsFor(() => problems, 1, createRng(seed))[0]!;
  open(Vault, problems);
  await userEvent.keyboard(`${code.map((digit) => (digit + 1) % 10).join('')}{Enter}`);
  expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^No lamps are lit yet\.$|^\d of \d lamps (is|are) lit\.$|^The dials show/);
  await userEvent.keyboard(`${code.join('')}{Enter}`);
  expect(screen.getByText(`The door is open! The code is ${code.join('')}.`)).toBeVisible();
});

it('Snakes and ladders', async () => {
  open(Snakes, [problemOf('plus', 8, 5)]);
  const [die] = roll(makeBoard({ size: 20, tables: [] }, createRng(seed)), createRng(`${seed} 0`));
  await press('Two players');
  await userEvent.click(screen.getAllByRole('button', { name: `Plus ${die}` })[0]!);
  await userEvent.keyboard(String(die + 3));
  await press('Done');
  expect(screen.getByText(`${die + 3} is 2 too much. Follow the trail.`)).toBeVisible();
  await userEvent.keyboard(String(die + 1));
  await press('Done');
  expect(await screen.findByText(new RegExp(`^Yellow: 1 \\+ ${die} = ${die + 1}\\.`))).toBeVisible();
});
