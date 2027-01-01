import { expect, it } from 'vitest';
import { ShadowTurns } from './turns';

const drawn = (pictures: number, every: number, mirrored: (i: number) => boolean): number[] => {
  const shadows = new ShadowTurns();
  return Array.from({ length: pictures }, (_, i) => i).filter((i) => shadows.next(every, mirrored(i)));
};

it('never draws the shadows in the same picture as the mirror, and still draws them as often', () => {
  expect(drawn(8, 2, (i) => i % 2 === 0)).toEqual([1, 3, 5, 7]);
  expect(drawn(8, 2, (i) => i % 2 === 1)).toEqual([0, 2, 4, 6]);
});

it('goes on with the shadows when the sea is out of sight, and draws them at once when asked for every picture', () => {
  expect(drawn(9, 2, () => true)).toEqual([1, 4, 7]);
  expect(drawn(4, 1, () => true)).toEqual([0, 1, 2, 3]);
});
