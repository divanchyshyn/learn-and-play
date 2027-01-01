import type { BufferGeometry } from 'three';
import { expect, it } from 'vitest';
import { buoy, desk, sight, token, wheelhouse } from './models';
import place from './place';

const triangles = (...all: BufferGeometry[]): number => all.reduce((sum, one) => sum + (one.index ?? one.getAttribute('position')).count / 3, 0);

it('has a detailed bridge that is not too heavy', () => {
  const count = triangles(desk(), wheelhouse(), token(), sight(), buoy(), buoy(), buoy());
  expect(count).toBeGreaterThan(8_000);
  expect(count).toBeLessThan(30_000);
});

it('stands in the room that is set aside in the harbour', () => {
  const made = place.make();
  made.computeBoundingBox();
  const { min, max } = made.boundingBox!;
  expect(triangles(made)).toBeLessThan(9_000);
  expect(max.y).toBeLessThanOrEqual(4);
  for (const side of [min.x, min.z, max.x, max.z]) expect(Math.abs(side)).toBeLessThanOrEqual(2.7);
});
