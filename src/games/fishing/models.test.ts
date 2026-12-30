import type { BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { hullAt, onDeck, rim } from '../../three';
import { lengthOf } from '../../three/life/fish';
import { BEAM, MIDDLE, weighingGear } from './models';

/** How far the worst corner below the rail is outside the planks. Less than nothing is inside. */
function outside(geometry: BufferGeometry, middle: number): number {
  const at = geometry.getAttribute('position');
  let worst = -Infinity;
  for (let i = 0; i < at.count; i += 1) {
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i) - middle];
    // Where along the boat this corner is, at its own height.
    let [from, to] = [0, 1];
    for (let k = 0; k < 30; k += 1) {
      const u = (from + to) / 2;
      if (hullAt(u, y)[0] < x) from = u;
      else to = u;
    }
    if (y < rim(from)) worst = Math.max(worst, Math.abs(z) - hullAt(from, y)[2]);
  }
  return worst;
}

it('keeps everything on the boat inside the planks', () => {
  expect(outside(onDeck(), 0)).toBeLessThan(-0.03);
  expect(outside(weighingGear(), MIDDLE)).toBeLessThan(-0.03);
});

it('draws fish as long as their weight says, and never longer than the beam is high', () => {
  for (const heaviest of [3, 9, 25, 60, 240]) {
    expect(lengthOf(heaviest, heaviest)).toBeLessThan(BEAM.y - 0.5);
    expect(lengthOf(heaviest, heaviest) / lengthOf(heaviest / 8, heaviest)).toBeCloseTo(2);
  }
});
