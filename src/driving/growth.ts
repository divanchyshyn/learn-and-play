import { BufferAttribute } from 'three';
import type { BufferGeometry } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { finish, Solid } from '../three';
import type { Finish, Point } from '../three';
import { rod, turned } from '../three/shapes';

/** What grows on old things under water, and what the fortress and the ship have in common. */

/** Tells how much each corner sways, by its height. Kelp and torn cloth do, and stone and wood do not. */
export function swaying(geometry: BufferGeometry, by: (y: number) => number = () => 0): BufferGeometry {
  const at = geometry.getAttribute('position');
  geometry.setAttribute('sway', new BufferAttribute(Float32Array.from({ length: at.count }, (_, i) => by(at.getY(i))), 1));
  return geometry;
}
/** One mesh of pieces that sway each in their own way. */
export const together = (pieces: BufferGeometry[]): BufferGeometry => mergeGeometries(pieces);

const living = (colour: string): Finish => ({ colour, roughness: 0.6, metalness: 0, wear: 0 });
/** Cold-water coral and anemones of the Norwegian coast. */
const CORALS = ['#e8dccb', '#d98a4f', '#c9586b', '#dba23e'].map(living);

/** A bush of coral about half a metre high. */
export function coral(solid: Solid, [x, y, z]: Point, size: number, next: () => number): void {
  const colour = CORALS[Math.floor(next() * CORALS.length)]!;
  const grow = (from: Point, way: number, lean: number, long: number, thick: number, left: number): void => {
    const to: Point = [from[0] + Math.cos(way) * lean * long, from[1] + long, from[2] + Math.sin(way) * lean * long];
    solid.add(rod(from, to, thick, 3), colour);
    if (left === 0) return;
    for (let i = 0; i < 3; i += 1) grow(to, way + (i - 1) * 1.5 + next() * 0.8, 0.5 + next() * 0.6, long * 0.75, thick * 0.72, left - 1);
  };
  for (let i = 0; i < 3; i += 1) grow([x, y - 0.05, z], i * 2.1 + next(), 0.7, 0.24 * size, 0.05 * size, 1);
}

/** An anemone: a stout foot with a crown of short arms. */
export function anemone(solid: Solid, [x, y, z]: Point, size: number, next: () => number): void {
  const colour = CORALS[Math.floor(next() * CORALS.length)]!;
  solid.add(turned([[-0.05, 0.14], [0.2, 0.1], [0.3, 0.17], [0.32, 0]], 8).scale(size, size, size).translate(x, y, z), colour);
  for (let i = 0; i < 9; i += 1) {
    const [cos, sin] = [Math.cos(i * 0.698) * size, Math.sin(i * 0.698) * size];
    solid.add(rod([x + cos * 0.12, y + 0.3 * size, z + sin * 0.12], [x + cos * 0.27, y + (0.42 + next() * 0.1) * size, z + sin * 0.27], 0.028 * size, 3), CORALS[0]!);
  }
}

const iron: Finish = { colour: '#3f3a34', roughness: 0.8, metalness: 0.35, wear: 1 };
const oak: Finish = { colour: '#5a4630', roughness: 0.9, metalness: 0, wear: 0.8 };
/** An old iron gun that points to +x. y = 0 is below its wheels, or below the barrel without its carriage. */
export function cannon(carriage = true): BufferGeometry {
  const solid = new Solid();
  const up = carriage ? 0.85 : 0.24;
  solid.add(turned([[-1.35, 0], [-1.35, 0.07], [-1.2, 0.09], [-1.12, 0.08], [-1.05, 0.25], [-0.85, 0.28], [-0.8, 0.24], [0.1, 0.21], [0.12, 0.24], [0.2, 0.24], [0.22, 0.19], [1.2, 0.15], [1.25, 0.21], [1.4, 0.2], [1.4, 0.1]], 12).rotateZ(-Math.PI / 2).translate(0, up, 0), iron);
  solid.add(rod([1.36, up, 0], [1.41, up, 0], 0.11, 10), finish.painted('#060a0b', 0));
  solid.add(rod([0, up, -0.38], [0, up, 0.38], 0.08, 6), iron);
  if (!carriage) return solid.build();
  for (const side of [-1, 1]) {
    solid.add(rod([-1.1, 0.42, side * 0.3], [0.35, 0.66, side * 0.3], 0.13, 4), oak);
    for (const x of [-0.95, 0.2]) solid.add(rod([x, 0.24, side * 0.38], [x, 0.24, side * 0.52], 0.24, 10), oak);
  }
  for (const x of [-0.95, 0.2]) solid.add(rod([x, 0.24, -0.4], [x, 0.24, 0.4], 0.08, 6), oak);
  return solid.build();
}
