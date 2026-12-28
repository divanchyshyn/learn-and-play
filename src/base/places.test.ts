import { expect, it } from 'vitest';
import { games } from '../games/registry';
import { placesFor } from './places';

const KNOWN = ['workshop', 'catapult', 'bridge', 'rover', 'vault', 'fishing', 'snakes-and-ladders', 'tower'];

it('gives every activity its own place, also games it has never heard of', () => {
  const slugs = [...KNOWN, 'constructor', ...Array.from({ length: 10 }, (_, i) => `new-${i}`)];
  const places = placesFor(slugs);
  expect(places.map(({ slug }) => slug)).toEqual(slugs);
  expect(new Set(places.map(({ at }) => at.join())).size).toBe(slugs.length);
});

it('shows only what is asked for', () => {
  expect(placesFor(['workshop', ...games.map(({ slug }) => slug)])).toHaveLength(games.length + 1);
});
