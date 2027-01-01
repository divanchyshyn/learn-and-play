import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { FIRST_TANK, fuelIn, newProgress, progress } from '../progress';
import { vehicles } from '../vehicles/registry';
import { Pump } from './Pump';

const tugboat = vehicles.find(({ slug }) => slug === 'tugboat')!;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const state = () => progress.store.getState();

beforeEach(() => {
  progress.store.setState(newProgress(), true);
  progress.launchVehicle('tugboat');
});

it('fills the tank for the right amount, after a wrong one', async () => {
  const user = userEvent.setup();
  const filled = vi.fn();
  render(<Pump vehicle={tugboat} onBack={() => undefined} onFilled={filled} />);
  // A new player has no tables yet, and is told the price. The smallest is an amount to lay, with nothing to work out.
  await user.click(button('Mindre'));
  await user.click(button('Mindre'));
  expect(button('Mindre')).toBeDisabled();
  const [litres, price] = screen.getByText(/^\d+ liter for \d+ kr$/).textContent.match(/\d+/g)!.map(Number) as [number, number];
  const before = fuelIn(state().vehicles.tugboat);
  await user.click(button('Kjøp'));
  await user.click(button('Legg 1 kr'));
  await user.click(button('Betal'));
  expect(screen.getByText(`Det mangler ${price - 1} kr.`)).toBeVisible();
  for (let i = 1; i < price; i += 1) await user.click(button('Legg 1 kr'));
  await user.click(button('Betal'));
  expect(filled).toHaveBeenCalledOnce();
  expect(state().kroner).toBe(20 - price);
  expect(fuelIn(state().vehicles.tugboat)).toBe(before + litres * 1000);
});

it('tells the whole price to a player who has the tables too', () => {
  progress.store.setState({ kroner: 500, switches: { table2: true, table5: true, table10: true, table3: true, table4: true } });
  render(<Pump vehicle={tugboat} onBack={() => undefined} onFilled={() => undefined} />);
  expect(screen.getByText(/^\d+ liter for \d+ kr$/)).toBeVisible();
});

it('fills an empty tank in one go for a new player', async () => {
  const user = userEvent.setup();
  progress.burnFuel('tugboat', FIRST_TANK);
  progress.store.setState({ kroner: 100 });
  render(<Pump vehicle={tugboat} onBack={() => undefined} onFilled={() => undefined} />);
  await user.click(button('Fyll helt opp'));
  expect(button('Fyll helt opp')).toBeDisabled();
  expect(button('Mer')).toBeDisabled();
  expect(screen.getByText('30 liter for 75 kr')).toBeVisible();
  await user.click(button('Kjøp'));
  for (let i = 0; i < 3; i += 1) await user.click(button('Legg 20 kr'));
  await user.click(button('Legg 10 kr'));
  await user.click(button('Legg 5 kr'));
  await user.click(button('Betal'));
  expect(fuelIn(state().vehicles.tugboat)).toBe(30_000);
  expect(state().kroner).toBe(25);
});

it('shows the way to the games when there is too little, and the way back', async () => {
  const user = userEvent.setup();
  progress.burnFuel('tugboat', FIRST_TANK);
  progress.store.setState({ kroner: 1 });
  const back = vi.fn();
  render(<Pump vehicle={tugboat} onBack={back} onFilled={() => undefined} />);
  expect(screen.getByText(/^2 liter koster \d+ kr\. Tjen \d+ kr til\.$/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Tjen kroner' })).toHaveAttribute('href', '/');
  expect(screen.queryByRole('button', { name: 'Kjøp' })).toBeNull();
  await user.click(button('Tilbake'));
  expect(back).toHaveBeenCalledOnce();
  expect(state().kroner).toBe(1);
});

it('says when an amount is too dear, and does not say by how much', async () => {
  const user = userEvent.setup();
  render(<Pump vehicle={tugboat} onBack={() => undefined} onFilled={() => undefined} />);
  progress.store.setState({ kroner: 6 });
  for (let i = 0; i < 3; i += 1) await user.click(button('Mer'));
  await user.click(button('Kjøp'));
  expect(screen.getByText('Det har du ikke nok kroner til.')).toBeVisible();
});

it('has nothing to sell when the tank is full', () => {
  progress.store.setState({ vehicles: { tugboat: { parts: [], launched: true, fuel: { ml: 30_000 } } } });
  render(<Pump vehicle={tugboat} onBack={() => undefined} onFilled={() => undefined} />);
  expect(screen.getByText('Tanken er full.')).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Kjøp' })).toBeNull();
});
