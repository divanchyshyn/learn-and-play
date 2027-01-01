import { expect, it } from 'vitest';
import { games } from '../games/registry';
import { QUAY, QUAYS } from '../three';
import { placesFor, SPOTS } from './places';

const KNOWN = Object.keys(SPOTS);
const AT_SEA = ['fishing', 'sonar', 'signals', 'clock'];

/** The ground a place needs, seen from above. */
const ground = (slug: string) => {
  const { at, press: { size, middle } } = SPOTS[slug]!;
  const [x, z] = [at[0] + middle[0], at[2] + middle[2]];
  return { x: [x - size[0] / 2, x + size[0] / 2], z: [z - size[2] / 2, z + size[2] / 2] } as const;
};
type Ground = { x: readonly [number, number]; z: readonly [number, number] };
const overlap = (a: Ground, b: Ground): boolean => a.x[0] < b.x[1] && b.x[0] < a.x[1] && a.z[0] < b.z[1] && b.z[0] < a.z[1];

it('gives every activity its own place, also games it has never heard of', () => {
  const slugs = [...KNOWN, 'constructor', ...Array.from({ length: 10 }, (_, i) => `new-${i}`)];
  const places = placesFor(slugs);
  expect(places.map(({ slug }) => slug)).toEqual(slugs);
  expect(new Set(places.map(({ at }) => at.join())).size).toBe(slugs.length);
});

it('shows only what is asked for', () => {
  expect(placesFor(['workshop', ...games.map(({ slug }) => slug)])).toHaveLength(games.length + 1);
});

it('sets aside room that no other place needs', () => {
  const pairs = KNOWN.flatMap((one, i) => KNOWN.slice(i + 1).map((other) => [one, other] as const));
  expect(pairs.filter(([one, other]) => overlap(ground(one), ground(other)))).toEqual([]);
});

it('keeps what is at sea off the quays, and the rest on them', () => {
  for (const slug of AT_SEA) {
    expect(SPOTS[slug]!.at[1], slug).toBe(0);
    expect(QUAYS.some((quay) => overlap(ground(slug), quay)), slug).toBe(false);
  }
  for (const slug of ['plates', 'stack', 'vault', 'rover']) {
    expect(SPOTS[slug]!.at[1], slug).toBe(QUAY);
    const { x, z } = ground(slug);
    for (const corner of [[x[0], z[0]], [x[1], z[0]], [x[0], z[1]], [x[1], z[1]]] as const) {
      expect(QUAYS.some((quay) => corner[0] >= quay.x[0] && corner[0] <= quay.x[1] && corner[1] >= quay.z[0] && corner[1] <= quay.z[1]), slug).toBe(true);
    }
  }
});

it('has every place where a phone can pull the picture to', () => {
  const turn = (32 * Math.PI) / 180;
  for (const slug of KNOWN) {
    // To the side, as the camera of the base sees it from the middle of its picture.
    const aside = (SPOTS[slug]!.at[0] + 1) * Math.cos(turn) + (SPOTS[slug]!.at[2] + 3) * Math.sin(turn);
    expect(Math.abs(aside), slug).toBeLessThanOrEqual(29);
  }
});

it('puts nothing where a game is not there yet', () => {
  const here = placesFor(['workshop', ...games.map(({ slug }) => slug)]).map(({ at }) => at.join());
  for (const slug of KNOWN.filter((known) => known !== 'workshop' && !games.some((game) => game.slug === known))) expect(here).not.toContain(SPOTS[slug]!.at.join());
});
