import { Mesh } from 'three';
import { expect, it } from 'vitest';
import { swapForShadow, withLightShadow } from './lightShadow';
import { rod } from './shapes';
import { finish, Solid } from './solid';

it('casts the shadow of a simpler shape, and shows all of it in the picture', () => {
  const whole = new Solid().add(rod([0, 0, 0], [0, 3, 0], 0.2, 48), finish.steel).build();
  const corners = whole.index?.count ?? whole.getAttribute('position').count;
  const mesh = new Mesh(withLightShadow(whole, 0.15));
  swapForShadow(mesh);
  const { drawRange } = mesh.geometry;
  expect(drawRange).toEqual({ start: 0, count: corners });
  // three calls these around the drawing of a shadow. They use nothing of what they are given.
  const call = (event: 'onBeforeShadow' | 'onAfterShadow') => (mesh[event] as () => void)();
  call('onBeforeShadow');
  expect(drawRange.start).toBe(corners);
  expect(drawRange.count).toBeGreaterThan(0);
  expect(drawRange.count).toBeLessThan(corners / 2);
  call('onAfterShadow');
  expect(drawRange).toEqual({ start: 0, count: corners });
});
