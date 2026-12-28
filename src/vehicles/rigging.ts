import { Box3 } from 'three';
import type { BufferGeometry } from 'three';
import { beam, rod } from '../three/shapes';
import type { Point } from '../three/shapes';
import { finish, Solid } from '../three/solid';
import { onSlip } from '../three/harbour/places';
import type { Pose } from '../three/harbour/places';
import type { PartModel, VehicleModel } from './contract';

/** From the hook down to a part, or to its lifting beam. */
const SLING = 1.8;
const STEEL = 0.028;

export interface Rigging {
  /** Where the eye of the hook is when the part is in its place. */
  eye: Point;
  /** Slings, from above to below. */
  slings: readonly (readonly [Point, Point])[];
  beams: readonly (readonly [Point, Point])[];
}

const middle = (values: readonly number[]): number => (Math.min(...values) + Math.max(...values)) / 2;

/**
 * How a part hangs, in the directions of the vehicle. `obstacles` are the boxes
 * of what is mounted already: a lifting beam stays above what it would hit.
 */
export function riggingOf({ hangs, beam: inBeam = false }: Pick<PartModel, 'hangs' | 'beam'>, obstacles: readonly Box3[] = []): Rigging {
  const [xs, ys, zs] = [0, 1, 2].map((i) => hangs.map((point) => point[i]!)) as [number[], number[], number[]];
  const [x, z] = [middle(xs), middle(zs)];
  const top = Math.max(...ys);
  if (!inBeam) {
    const eye: Point = [x, top + SLING, z];
    return { eye, slings: hangs.map((point) => [eye, point]), beams: [] };
  }

  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const below = obstacles.filter(({ min, max }) => min.x < x1 && max.x > x0 && min.z < z1 && max.z > z0).map(({ max }) => max.y);
  const high = Math.max(top + 0.7, ...below.map((y) => y + 0.4));
  // Points at nearly the same place along the vehicle share a crossbeam.
  const rows: Point[][] = [];
  for (const point of [...hangs].sort((a, b) => a[0] - b[0])) {
    const row = rows.at(-1);
    if (row && point[0] - row[0]![0] < 0.7) row.push(point);
    else rows.push([point]);
  }
  const slings: [Point, Point][] = [];
  const crossbeams = rows.flatMap((row): [Point, Point][] => {
    const at = middle(row.map((point) => point[0]));
    for (const point of row) slings.push([[at, high, point[2]], point]);
    const sides = [...row.map((point) => point[2]), z];
    const [from, to] = [Math.min(...sides), Math.max(...sides)];
    return to - from > 0.1 ? [[[at, high, from - 0.12], [at, high, to + 0.12]]] : [];
  });
  const half = (x1 - x0) / 2;
  const eye: Point = [x, high + Math.max(SLING, half * 0.4), z];
  for (const side of [-1, 1]) slings.push([eye, [x + side * half * 0.7, high, z]]);
  return { eye, slings, beams: [[[x0 - 0.12, high, z], [x1 + 0.12, high, z]], ...crossbeams] };
}

export function buildRigging({ slings, beams }: Rigging): BufferGeometry {
  const solid = new Solid();
  for (const [from, to] of slings) solid.add(rod(from, to, STEEL, 5), finish.steel);
  for (const [from, to] of beams) solid.add(beam(from, to, 0.16, 0.2), finish.painted('#cf8d14', 0.5));
  return solid.build();
}

/** Where a vehicle stands while it is built. */
export const builtAt = ({ level = false }: Pick<VehicleModel, 'level'>): Pose => (level ? { ...onSlip, tilt: 0 } : onSlip);
