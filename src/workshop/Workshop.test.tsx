import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { progress } from '../progress';
import { vehicles } from '../vehicles/registry';
import { WORDS } from './words';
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

it.each([
  ['exact', 0, -2, 'Det mangler 2 kr.'],
  ['exact', 0, 1, 'Det er 1 kr for mye.'],
  ['rest', 10, -4, '10 kr er betalt. Det mangler 4 kr.'],
  ['change', 20, 18, 'Du gir 20 kr. Du får 18 kr for mye tilbake.'],
  ['change', 50, -3, 'Du gir 50 kr. Du får 3 kr for lite tilbake.'],
] as const)('keeps what is paid in the answer to a wrong amount: %s, %d kr, off by %d', (way, given, off, text) => {
  expect(WORDS.nb.answer({ way, given }, off)).toBe(text);
});

it('keeps what is paid in English too', () => {
  expect(WORDS.en.answer({ way: 'rest', given: 10 }, -4)).toBe('10 kr is paid. 4 kr is missing.');
  expect(WORDS.en.answer({ way: 'change', given: 50 }, -3)).toBe('You hand over 50 kr. You get back 3 kr too little.');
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
  await user.click(button(last.words.launch.nb));
  expect(screen.getByText(last.words.launched.nb)).toBeVisible();
  unmount();
  // From now on it is where they are painted.
  render(<Workshop />);
  expect(screen.getByText(`${last.title.nb}. Velg en farge.`)).toBeVisible();
  expect(screen.queryByRole('button', { name: /^Bygg/ })).toBeNull();
});

it('paints a launched vehicle, and puts on paint that is bought for free', async () => {
  const user = userEvent.setup();
  const parts = vehicles[0]!.parts.map(({ id }) => id);
  progress.store.setState({ kroner: 500, vehicles: { tugboat: { parts, launched: true } } });
  render(<Workshop />);
  await user.click(button('Mal slepebåten'));
  expect(screen.getByText('Fargen er blå.')).toBeVisible();

  await user.click(button(/^Rød .* kr$/));
  const text = screen.getAllByRole('definition').map(({ textContent }) => Number(/\d+/.exec(textContent)![0]));
  const price = text.reduce((sum, n) => sum + n, 0);
  // Some of it may be paid before, or it is change that is laid. What is missing says how much.
  await user.click(button('Legg 1 kr'));
  await user.click(button('Betal'));
  for (let left = Number(/(\d+) kr(?: for lite tilbake)?\.$/.exec(screen.getByRole('status').textContent)![1]); left > 0; left -= 1) await user.click(button('Legg 1 kr'));
  await user.click(button('Betal'));
  expect(screen.getAllByText(/Fargen er rød\.$/)[0]).toBeVisible();
  const { kroner, vehicles: after } = progress.store.getState();
  expect(kroner).toBe(500 - price);
  expect(after.tugboat).toMatchObject({ parts, launched: true, paint: 'red', paints: ['red'] });

  await user.click(button('Blå'));
  expect(progress.store.getState().vehicles.tugboat!.paint).toBeUndefined();
  await user.click(button('Rød'));
  expect(progress.store.getState()).toMatchObject({ kroner, vehicles: { tugboat: { paint: 'red' } } });

  await user.click(button('Bygg dronen'));
  expect(screen.getByText('Bare skroget.')).toBeVisible();
});
