import type { BufferGeometry } from 'three';
import type { Lamp } from '../harbour/Lamps';
import { drawnAt } from '../harbour/land';
import { bar, cable, rod, skin } from '../shapes';
import type { Point } from '../shapes';
import { finish } from '../solid';
import type { Solid } from '../solid';
import { inland, LIFT } from './sites';

/** The ski resort above the town: where its runs go, and what stands beside them. The buildings are in `sites.ts`. */

const degrees = Math.PI / 180;
/** From the top station down to the lodge: direction and metres in from the shore. */
const RUNS = [
  [[36.6, 206], [35.2, 196], [33.9, 178], [34.2, 158], [34.9, 140], [34.6, 122], [35.2, 108]],
  [[37.2, 206], [38.8, 194], [39.8, 174], [39, 154], [38.2, 138], [38.4, 122], [37.6, 108]],
] as const;
const HALF = 7.5;

/** A place on a run, from 0 at the top to 1, and so far to the side of its middle. */
export function onRun(run: number, t: number, aside = 0): { angle: number; metres: number } {
  const bends = RUNS[run % RUNS.length]!;
  const along = Math.min(bends.length - 1.001, Math.max(0, t * (bends.length - 1)));
  const i = Math.floor(along);
  const f = along - i;
  const point = (k: number) => bends[Math.max(0, Math.min(bends.length - 1, k))]!;
  // A smooth curve through the bends.
  const curve = (axis: 0 | 1): number => {
    const [a, b, c, d] = [point(i - 1)[axis], point(i)[axis], point(i + 1)[axis], point(i + 2)[axis]];
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)));
  };
  return { angle: curve(0) * degrees + aside / 480, metres: curve(1) };
}

/** Seen from above, with the height of the snow there. */
export function runPoint(run: number, t: number, aside = 0): Point {
  const { angle, metres } = onRun(run, t, aside);
  const { x, z } = inland(angle, metres);
  return [x, drawnAt(angle, metres) + 1.3, z];
}

/** Snow that is groomed, laid over the mountain. */
export const groomed = (): BufferGeometry[] => RUNS.map((_, run) => skin((u, v, out) => {
  const wide = HALF * (1 + 0.5 * Math.max(0, u - 0.8) * 5);
  const [x, y, z] = runPoint(run, u, (1 - 2 * v) * wide);
  out.set(x, v === 0 || v === 1 ? y - 5 : y, z);
}, 72, 10));

const [LOW, HIGH] = [LIFT.from, LIFT.to];
const PYLONS = 6;
/** The rope of the chairlift, from 0 at the bottom to 1. */
export function onLift(t: number, side = 0): Point {
  const metres = LOW + (HIGH - LOW) * t;
  const { x, z } = inland(LIFT.angle + side / 480, metres);
  const between = t * (PYLONS - 1);
  const [k, f] = [Math.min(PYLONS - 2, Math.floor(between)), between - Math.min(PYLONS - 2, Math.floor(between))];
  const top = (i: number): number => drawnAt(LIFT.angle, LOW + ((HIGH - LOW) * i) / (PYLONS - 1)) + LIFT.high;
  // It hangs a little between the pylons.
  return [x, top(k) * (1 - f) + top(k + 1) * f - 5 * f * (1 - f), z];
}

const steel = finish.painted('#7d8a8c', 0.3);
export function slopes(solid: Solid): readonly Lamp[] {
  const lamps: Lamp[] = [];
  for (let i = 0; i < PYLONS; i += 1) {
    const [x, y, z] = onLift(i / (PYLONS - 1));
    solid.add(rod([x, y - LIFT.high - 3, z], [x, y + 0.3, z], 0.32, 6), steel);
    const [left, right] = [onLift(i / (PYLONS - 1), -2.4), onLift(i / (PYLONS - 1), 2.4)];
    solid.add(rod(left, right, 0.2, 5), steel);
  }
  for (const side of [-2.2, 2.2]) solid.add(cable(Array.from({ length: 31 }, (_, i) => onLift(i / 30, side)), 0.06, 60, 3), finish.darkSteel);
  // The stations at both ends.
  for (const t of [0, 1]) {
    const [x, y, z] = onLift(t);
    const turn = inland(LIFT.angle, LOW).turn;
    solid.add(bar(8, 3.4, 9).rotateY(turn).translate(x, y + 0.3, z), finish.painted('#a5301e', 0.3)).add(bar(5, LIFT.high + 2, 4).rotateY(turn).translate(x, y - LIFT.high / 2 - 1, z), finish.painted('#6b6f70', 0.4));
    lamps.push({ at: [x, y + 3, z], colour: '#fff0d2' });
  }
  RUNS.forEach((_, run) => {
    for (let i = 0; i < 9; i += 1) {
      const [x, y, z] = runPoint(run, 0.05 + i * 0.112, (i % 2 ? 1 : -1) * (HALF + 1.6));
      solid.add(rod([x, y - 3, z], [x, y + 7, z], 0.11, 4), finish.darkSteel);
      lamps.push({ at: [x, y + 7, z], colour: '#fff0d2' });
    }
  });
  return lamps;
}
