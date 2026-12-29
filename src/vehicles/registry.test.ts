import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import type { Point } from '../three/shapes';
import type { VehicleDefinition } from './contract';
import { loosePieces } from './loosePieces';
import { paintOf } from './paints';
import { repaint } from './repaint';
import { collectVehicles, vehicles } from './registry';
import { riggingOf } from './rigging';

const same = (text: string) => ({ nb: text, en: text });
const part = (id: string, needs?: string[]) => ({ id, name: same(id), done: same(id), needs, pieces: { name: same(id), counts: [2] } });
const vehicle = (parts: ReturnType<typeof part>[]) => ({ './drone/vehicle.ts': { default: { title: same('Drone'), words: { bare: same(''), launch: same(''), leaving: same(''), launched: same('') }, paint: 'white', order: 2, parts, load: () => Promise.reject(new Error('none')) } as VehicleDefinition } });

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

  it('has something to paint over', async () => {
    const { default: model } = await entry.load();
    expect(paintOf(entry.paint)).toBeDefined();
    const changed = Object.values(model.parts).filter(({ make }) => {
      const colours = [...make().getAttribute('color').array];
      return repaint(make(), model.painted, '#00ff00').getAttribute('color').array.some((value, i) => value !== colours[i]);
    });
    expect(changed.length).toBeGreaterThan(0);
  });

  it('hangs every loose piece of every part in a sling, and lifts it clear of what is mounted', async () => {
    const { default: model } = await entry.load();
    const mounted: Box3[] = [];
    for (const { id } of entry.parts) {
      const part = model.parts[id]!;
      const pieces = loosePieces(part.make());
      const { eye, slings, beams } = riggingOf(part, mounted);
      const touches = (piece: Box3[], point: Point) => piece.some((box) => box.distanceToPoint(new Vector3(...point)) < 0.06);
      const ends = slings.map(([, end]) => end);
      pieces.forEach((piece, i) => expect([id, i, ends.some((end) => touches(piece, end))]).toEqual([id, i, true]));
      // No sling ends in the air: it holds the part or a beam.
      for (const end of ends) expect([id, end, pieces.some((piece) => touches(piece, end)) || beams.some(([{ 1: y }]) => y === end[1])]).toEqual([id, end, true]);
      expect(eye[1]).toBeGreaterThan(Math.max(...ends.map(([, y]) => y)) + 1);
      mounted.push(new Box3().setFromPoints(pieces.flat().flatMap(({ min, max }) => [min, max])));
    }
  });
});
