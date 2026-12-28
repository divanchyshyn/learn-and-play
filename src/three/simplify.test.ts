import { expect, it } from 'vitest';
import { box, rod } from './shapes';
import { simplify } from './simplify';
import { finish, Solid } from './solid';

it('keeps the size and the colours of a thing, with far fewer triangles', () => {
  const whole = new Solid().add(box(4, 2, 1), finish.painted('#ff0000')).add(rod([0, 1, 0], [0, 3, 0], 0.2, 32), finish.steel).build();
  const light = simplify(whole, 0.1);
  const corners = (geometry: typeof whole): number => geometry.index?.count ?? geometry.getAttribute('position').count;
  expect(corners(light)).toBeLessThan(corners(whole) / 2);
  expect(Object.keys(light.attributes).sort()).toEqual(Object.keys(whole.attributes).sort());
  for (const geometry of [whole, light]) geometry.computeBoundingBox();
  for (const end of ['min', 'max'] as const) expect(light.boundingBox![end].distanceTo(whole.boundingBox![end])).toBeLessThan(0.1);
  expect(light.getAttribute('normal').count).toBe(light.getAttribute('position').count);
});
