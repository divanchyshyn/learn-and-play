import { describe, expect, it } from 'vitest';
import type { VehicleDefinition } from './contract';
import { collectVehicles, vehicles } from './registry';

const part = (id: string, needs?: string[]) => ({ id, name: id, done: id, needs, pieces: { name: id, counts: [2] } });
const vehicle = (parts: ReturnType<typeof part>[]) => ({ './drone/vehicle.ts': { default: { title: 'Drone', order: 2, parts, load: () => Promise.reject(new Error('none')) } as VehicleDefinition } });

it('refuses parts that could never be bought', () => {
  expect(collectVehicles(vehicle([part('frame'), part('rotor', ['frame'])]))[0]!.slug).toBe('drone');
  expect(() => collectVehicles(vehicle([part('rotor', ['frame']), part('frame')]))).toThrow(/needs frame/);
  expect(() => collectVehicles(vehicle([part('frame'), part('frame')]))).toThrow(/two parts/);
});

describe.each(vehicles.map((entry) => [entry.slug, entry] as const))('%s', (_, entry) => {
  it('has a model for every part, and nothing more, inside its own size', async () => {
    const { default: model } = await entry.load();
    expect(Object.keys(model.parts).sort()).toEqual(entry.parts.map(({ id }) => id).sort());
    const [long, , wide] = model.size;
    for (const { make } of Object.values(model.parts)) {
      const geometry = make();
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox!;
      expect(Object.values(min).concat(Object.values(max)).every(Number.isFinite)).toBe(true);
      expect(Math.max(-min.x, max.x)).toBeLessThan(long / 2 + 1);
      expect(Math.max(-min.z, max.z)).toBeLessThan(wide / 2 + 1);
    }
  });
});
