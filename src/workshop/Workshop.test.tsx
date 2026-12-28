import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { progress } from '../progress';
import { vehicles } from '../vehicles/registry';
import Workshop from './Workshop';

const button = (name: string | RegExp) => screen.getByRole('button', { name });

it('buys a part: first too little, then the right amount', async () => {
  const user = userEvent.setup();
  render(<Workshop />);
  const before = progress.store.getState();
  expect(screen.getByText('Bare skroget.')).toBeVisible();

  await user.click(button(/^Motor \d+ kr$/));
  const price = Number(/\d+/.exec(screen.getByRole('definition').textContent)![0]);
  const lay = async (amount: number) => {
    for (let i = 0; i < amount; i += 1) await user.click(button('Legg 1 kr'));
  };
  await lay(price - 2);
  await user.click(button('Betal'));
  expect(screen.getByText('Det mangler 2 kr.')).toBeVisible();
  expect(progress.store.getState()).toBe(before);

  // Too much, and one coin taken back.
  await lay(3);
  await user.click(button('Betal'));
  expect(screen.getByText('Det er 1 kr for mye.')).toBeVisible();
  await user.click(within(screen.getByRole('group', { name: 'Disken' })).getAllByRole('button')[0]!);
  await user.click(button('Betal'));

  expect(screen.getByText('Motoren er på plass.')).toBeVisible();
  expect(screen.getByText('Montert: Motor.')).toBeVisible();
  expect(progress.store.getState().kroner).toBe(before.kroner - price);
  expect(progress.store.getState().vehicles.tugboat?.parts).toEqual(['engine']);
  await user.click(button('Neste'));
  expect(screen.queryByRole('button', { name: /^Motor / })).toBeNull();
});

it('says what is missing for a part that costs too much', async () => {
  const user = userEvent.setup();
  progress.store.setState({ kroner: 3 });
  render(<Workshop />);
  await user.click(button(/^Ror \d+ kr$/));
  const price = Number(/\d+/.exec(button(/^Ror/).textContent)![0]);
  expect(screen.getByRole('status')).toHaveTextContent(`Ror: ${price} kr. Tjen ${price - 3} kr til.`);
  expect(screen.getByRole('link', { name: 'Tjen kroner' })).toBeVisible();
});

it('launches a finished vehicle, and goes on with the next one', async () => {
  const user = userEvent.setup();
  const tugboat = vehicles[0]!;
  progress.store.setState({ kroner: 100, vehicles: { tugboat: { parts: tugboat.parts.map(({ id }) => id), launched: false } } });
  const { unmount } = render(<Workshop />);
  await user.click(button('Sjøsett'));
  expect(screen.getByText('Slepebåten flyter.')).toBeVisible();
  expect(progress.store.getState().vehicles.tugboat?.launched).toBe(true);
  await user.click(button('Bygg dronen'));
  expect(screen.getByRole('heading', { name: 'Dronen' })).toBeVisible();
  unmount();

  // A save where only the tugboat was ever built comes back to the drone.
  render(<Workshop />);
  expect(screen.getByRole('heading', { name: 'Dronen' })).toBeVisible();
  expect(screen.getByText('Bare skroget.')).toBeVisible();
  await user.click(button(/^Meier \d+ kr$/));
  expect(button('Betal')).toBeVisible();
});

it('leaves the last vehicle where it is when everything is built', async () => {
  const user = userEvent.setup();
  const all = Object.fromEntries(vehicles.map(({ slug, parts }) => [slug, { parts: parts.map(({ id }) => id), launched: true }]));
  const last = vehicles.at(-1)!;
  progress.store.setState({ vehicles: { ...all, [last.slug]: { ...all[last.slug]!, launched: false } } });
  const { unmount } = render(<Workshop />);
  await user.click(button(last.words.launch));
  expect(screen.getByText(last.words.launched)).toBeVisible();
  unmount();
  render(<Workshop />);
  expect(screen.getByText(last.words.launched)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Bygg/ })).toBeNull();
});
