import { createRng } from '../../maths';
import type { Lamp } from '../harbour/Lamps';
import { drawnAt } from '../harbour/land';
import { shore } from '../harbour/places';
import { bar, beam, cable, rod, skin } from '../shapes';
import type { Point } from '../shapes';
import { finish } from '../solid';
import type { Solid } from '../solid';
import { BRIDGE, inland, onBridge, TOWN, VILLAGE } from './sites';

/** The road along the fjord, from the farm in the east, through the town, over the bridge and to the farms in the west. */

const degrees = Math.PI / 180;
const asphalt = { ...finish.painted('#3d3f41', 0.2), roughness: 0.95 };
const stone = { ...finish.painted('#77766f', 0.2), roughness: 0.95 };
const steel = finish.painted('#a9b3b2', 0.25);

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
/** How far in from the shore it goes. In the town it follows the water. */
export const roadAt = (angle: number): number => 8 - 11 * smooth(TOWN.from - 0.06, TOWN.from + 0.02, angle) * (1 - smooth(TOWN.to - 0.02, TOWN.to + 0.06, angle))
  + 3.5 * smooth(VILLAGE.from - 0.05, VILLAGE.from, angle) * (angle < 1.95 ? 1 : 0);
const heightAt = (angle: number): number => (angle > TOWN.from && angle < TOWN.to ? 2.45 : Math.max(2.4, drawnAt(angle, roadAt(angle)) + 0.5));

const HALF = 2.7;
/** The two parts on land, east and west of the bridge. */
const PARTS = [{ from: -26 * degrees, to: 103.6 * degrees }, { from: 119.5 * degrees, to: 208 * degrees }] as const;

function spotAt(angle: number, aside: number, y?: number): Point {
  const { x, z } = inland(angle, roadAt(angle) + aside);
  return [x, y ?? smoothed(angle), z];
}
/** Without small bumps. */
const smoothed = (angle: number): number => [-0.03, -0.015, 0, 0.015, 0.03].reduce((sum, off) => sum + heightAt(angle + off), 0) / 5;

let path: { points: Point[]; at: number[] } | null = null;
/** Points along the middle of the whole road, with how far each is from its beginning. */
export function road(): { points: Point[]; at: number[] } {
  if (path) return path;
  const points: Point[] = [];
  const [east, west] = PARTS;
  for (let angle = east.from; angle < east.to; angle += 0.02) points.push(spotAt(angle, 0));
  for (let t = 0.02; t < 1; t += 0.06) points.push(onBridge(t));
  for (let angle = west.from; angle < west.to; angle += 0.02) points.push(spotAt(angle, 0));
  let long = 0;
  const at = points.map((p, i) => (long += i ? Math.hypot(p[0] - points[i - 1]![0], p[2] - points[i - 1]![2]) : 0));
  path = { points, at };
  return path;
}

export function roads(solid: Solid): readonly Lamp[] {
  const lamps: Lamp[] = [];
  const rng = createRng('road lamps');
  for (const { from, to } of PARTS) {
    const steps = Math.ceil(((to - from) * shore((from + to) / 2)) / 7);
    const strip = (corners: readonly (readonly [aside: number, up: number])[]) => skin((u, v, out) => {
      const angle = to - (to - from) * u;
      const [aside, up] = corners[Math.round(v * (corners.length - 1))]!;
      const [x, y, z] = spotAt(angle, aside);
      out.set(x, y + up, z);
    }, steps, corners.length - 1);
    solid.add(strip([[-HALF, 0], [HALF, 0]]), asphalt).add(strip([[-HALF - 3, -7], [-HALF, 0]]), stone).add(strip([[HALF, 0], [HALF + 2.5, -3]]), stone);
    for (let angle = from + 0.05; angle < to; angle += (46 + rng.next() * 30) / shore(angle)) {
      if (angle > TOWN.from && angle < TOWN.to) continue;
      const [x, y, z] = spotAt(angle, HALF + 0.4);
      solid.add(rod([x, y - 1, z], [x, y + 6, z], 0.09, 4), finish.darkSteel);
      lamps.push({ at: [x, y + 6, z], colour: '#ffbf78' });
    }
  }
  return [...lamps, ...bridge(solid)];
}

/** A suspension bridge, high enough for a ship to pass under. */
function bridge(solid: Solid): readonly Lamp[] {
  const { a, b, long, tower, towers } = BRIDGE;
  const turn = Math.atan2(b.x - a.x, b.z - a.z);
  const lamps: Lamp[] = [];
  const bays = 28;
  for (let i = 0; i < bays; i += 1) {
    const [p, q] = [onBridge(i / bays), onBridge((i + 1) / bays)];
    const half = Math.atan2(q[1] - p[1], long / bays);
    solid.add(bar(8, 1.3, long / bays + 0.4).rotateX(-half).rotateY(turn).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.65, (p[2] + q[2]) / 2), steel);
    if (i % 3 === 1) for (const side of [-1, 1]) {
      const [x, y, z] = onBridge(i / bays, side * 3.9);
      solid.add(rod([x, y, z], [x, y + 5, z], 0.08, 4), finish.darkSteel);
      lamps.push({ at: [x, y + 5, z], colour: '#ffcf96' });
    }
  }
  const [first, last] = towers;
  /** The height of the main cable. */
  const hangs = (t: number): number => {
    const top = tower - 1;
    if (t < first) return onBridge(0)[1] + 1 + (top - onBridge(0)[1] - 1) * (t / first) ** 1.25;
    if (t > last) return hangs(1 - t);
    const middle = (t - 0.5) / (0.5 - first);
    return 23.5 + (top - 23.5) * middle ** 2;
  };
  for (const side of [-1, 1]) {
    const main = Array.from({ length: 41 }, (_, i): Point => {
      const [x, , z] = onBridge(i / 40, side * 4.2);
      return [x, hangs(i / 40), z];
    });
    solid.add(cable(main, 0.26, 60, 5), steel);
    for (let t = 0.04; t < 0.97; t += 0.04) {
      const [x, y, z] = onBridge(t, side * 4.2);
      if (hangs(t) > y + 1.5) solid.add(rod([x, y - 0.5, z], [x, hangs(t), z], 0.07, 3), steel);
    }
    for (const t of towers) {
      const [low, high] = [onBridge(t, side * 5.6), onBridge(t, side * 4.2)];
      solid.add(beam([low[0], -8, low[2]], [high[0], tower, high[2]], 2, 2), steel);
      lamps.push({ at: [high[0], tower + 1, high[2]], colour: '#ff3a26' });
    }
  }
  for (const t of towers) for (const y of [12, 30, tower - 2]) {
    const [p, q] = [onBridge(t, -4.6), onBridge(t, 4.6)];
    solid.add(beam([p[0], y, p[2]], [q[0], y, q[2]], 1.6, 1.4), steel);
  }
  return lamps;
}
