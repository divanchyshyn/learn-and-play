import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { definePlace, white } from '../../base/place';
import { finish, placed, Solid } from '../../three';
import { bar, corrugated } from '../../three/shapes';

const SIZE = 2.14;

/** A container as long as it is wide and high. Lighter than the ones in the game, because it is seen from across the harbour. */
function cube(colour: string): BufferGeometry {
  const sheet = finish.painted(colour, 0.6);
  const solid = new Solid();
  const inner = SIZE - 0.26;
  for (let i = 0; i < 4; i += 1) solid.add(corrugated(inner, SIZE - 0.26, 0.38, 0.05).translate(-inner / 2, 0.13, SIZE / 2 - 0.07).rotateY((i * Math.PI) / 2), sheet);
  solid.add(bar(SIZE - 0.1, 0.05, SIZE - 0.1).translate(0, SIZE - 0.06, 0), sheet);
  for (const a of [-1, 1]) {
    const edge = a * (SIZE / 2 - 0.07);
    for (const y of [0.08, SIZE - 0.08]) solid.add(bar(SIZE, 0.15, 0.13).translate(0, y, edge), sheet).add(bar(0.13, 0.15, SIZE).translate(edge, y, 0), sheet);
    for (const b of [-1, 1]) solid.add(bar(0.15, SIZE, 0.15).translate(edge, SIZE / 2, b * (SIZE / 2 - 0.07)), sheet);
  }
  return solid.build();
}

/** Steps of containers on squares painted on the ground. */
function stack(): BufferGeometry {
  const step = SIZE + 0.07;
  const lines = new Solid();
  for (const k of [-1, 0, 1]) lines.add(bar(step * 2 + 0.1, 0.02, 0.1).translate(0, 0.02, k * step), white).add(bar(0.1, 0.02, step * 2 + 0.1).translate(k * step, 0.02, 0), white);
  const at = (x: number, y: number, z: number, colour: string) => placed(cube(colour), [(x - 0.5) * step, y * step + 0.02, (z - 0.5) * step]);
  return mergeGeometries([lines.build(), at(0, 0, 0, '#3a6a86'), at(0, 1, 0, '#a5522e'), at(1, 0, 0, '#b08433'), at(0, 0, 1, '#4f7d69')]);
}

export default definePlace({ make: () => stack().rotateY(-0.35) });
