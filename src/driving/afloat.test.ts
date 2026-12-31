import { expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { buoys, ferry, fishFarm, islet, porpoise, salmon } from './afloat';

const triangles = (geometry: BufferGeometry): number => (geometry.index ?? geometry.getAttribute('position')).count / 3;

it('welds what floats in the fjord together, light enough for a phone', () => {
  for (const [make, most] of [[ferry, 5000], [fishFarm, 6500], [buoys, 1600], [islet, 4500]] as const) {
    expect(triangles(make().solid), make.name).toBeLessThan(most);
    expect(triangles(make().solid), make.name).toBeGreaterThan(500);
  }
  expect(triangles(porpoise()) + triangles(salmon())).toBeLessThan(600);
});
