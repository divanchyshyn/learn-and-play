import { expect, it } from 'vitest';
import { createRng } from '../maths';
import { bedAt, BedHeights } from './bed';

it('gives the same heights after any row of moves as when all of them are worked out', () => {
  const [wide, step] = [21, 3];
  const bed = new BedHeights(wide, step);
  const rng = createRng('bed moves');
  let [x, z] = [-60, -120];
  for (let move = 0; move < 60; move += 1) {
    // Mostly one leap, sometimes to somewhere else.
    const far = move % 9 === 8 ? 30 : 1;
    x += rng.int(-1, 1) * 12 * far;
    z += rng.int(-1, 1) * 12 * far;
    const all = Float32Array.from({ length: wide * wide }, (_, k) => bedAt(x + (k % wide) * step, z + Math.floor(k / wide) * step));
    expect(bed.moveTo(x, z)).toEqual(all);
  }
});
