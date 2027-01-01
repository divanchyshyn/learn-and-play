import { tilingNoise } from '../textures';
import { inFairway, shore } from './places';

/** The shape of the mountains around the fjord, for what draws them and what flies over them. */

const SIZE = 128;

/** Reads noise that repeats between its points, on a curve through them, so that peaks stay sharp and slopes have no creases. */
function reader(noise: Float32Array): (x: number, y: number) => number {
  const curve = (f: number) => [((2 - f) * f - 1) * f / 2, ((3 * f - 5) * f * f + 2) / 2, ((4 - 3 * f) * f + 1) * f / 2, (f - 1) * f * f / 2] as const;
  return (x, y) => {
    const [a, b] = [Math.floor(x), Math.floor(y)];
    const [across, down] = [curve(x - a), curve(y - b)];
    let sum = 0;
    for (let j = 0; j < 4; j += 1) {
      const row = ((b + j - 1) & (SIZE - 1)) * SIZE;
      for (let i = 0; i < 4; i += 1) sum += noise[row + ((a + i - 1) & (SIZE - 1))]! * across[i]! * down[j]!;
    }
    // The curve can swing a little below zero.
    return Math.max(0, sum);
  };
}

/** How far in over the land the mountains go, in metres from the shore. */
export const INLAND = 620;

let noise: { broad: ReturnType<typeof reader>; sharp: ReturnType<typeof reader> } | null = null;
/** The height of the mountain in this direction from the middle of the world, from 0 at the shore to 1 furthest in. */
export function mountainAt(angle: number, v: number): number {
  const { broad, sharp } = noise ??= { broad: reader(tilingNoise(SIZE, 5, 5, 'hills', true)), sharp: reader(tilingNoise(SIZE, 9, 3, 'gullies', true)) };
  const far = shore(angle) + v * INLAND;
  const [x, z] = [Math.cos(angle) * far, -Math.sin(angle) * far];
  // The fjord opens to the sea in one direction.
  const opening = 1 - 0.8 * Math.exp(-(((angle - 1.95) / 0.22) ** 2));
  const rise = Math.min(1, v * 3.2) ** 0.8;
  const mountain = broad(x * 0.11 + 40, z * 0.11) ** 1.7 * Math.min(1, 0.35 + v * 1.3);
  // Ridges and side valleys. They bend with the mountain, and are deepest high up.
  const bend = mountain * 24;
  const gullies = (sharp(x * 0.17 + bend, z * 0.17 - bend) - 0.55) * (10 + 70 * mountain);
  return byBay(x, z, -2 + rise * (14 + 165 * mountain + gullies * Math.min(1, v * 6)) * opening);
}

/** Metres of water between the fairway and the beach, and how far from the water the land is lower than it would be. */
const [BEACH, BANKS] = [14, 70];
/** The bay behind the bridge, cut into the land. */
function byBay(x: number, z: number, high: number): number {
  if (x > 0 || z > -250) return high;
  const away = -inFairway(x, z).inside - BEACH;
  if (away >= BANKS) return high;
  const t = Math.max(0, away / BANKS);
  const keeps = t * t * (3 - 2 * t);
  return high * keeps + Math.min(high, -2 + Math.max(0, away) * 0.12) * (1 - keeps);
}

/** The height of the land here, and 0 where there is sea. */
export function landAt(x: number, z: number): number {
  const angle = Math.atan2(-z, x);
  const v = (Math.hypot(x, z) - shore(angle)) / INLAND;
  return v <= 0 ? 0 : Math.max(0, mountainAt(angle < 0 ? angle + Math.PI * 2 : angle, Math.min(1, v)));
}

/** The land is drawn as this many strips around the fjord, each with so many steps inland. The steps are closest at the front, where the slopes are seen best. */
export const DRAWN = { around: 420, out: 36, bend: 1.4 } as const;

const corners = new Map<number, number>();
function corner(strip: number, step: number): number {
  const key = strip * 100 + step;
  let y = corners.get(key);
  if (y === undefined) {
    y = mountainAt((strip / DRAWN.around) * Math.PI * 2, (step / DRAWN.out) ** DRAWN.bend);
    corners.set(key, y);
  }
  return y;
}
/** The height of the land as it is drawn, so many metres in from the shore. What lies on the ground follows this. */
export function drawnAt(angle: number, metres: number): number {
  const across = (((angle / (Math.PI * 2)) % 1) + 1) % 1 * DRAWN.around;
  const v = Math.min(1, Math.max(0, metres / INLAND));
  const step = Math.min(DRAWN.out - 1, Math.floor(v ** (1 / DRAWN.bend) * DRAWN.out));
  const [near, far] = [(step / DRAWN.out) ** DRAWN.bend, ((step + 1) / DRAWN.out) ** DRAWN.bend];
  const [strip, side, out] = [Math.floor(across), across % 1, (v - near) / (far - near)];
  const next = (strip + 1) % DRAWN.around;
  const [a, b] = [corner(strip, step) * (1 - side) + corner(next, step) * side, corner(strip, step + 1) * (1 - side) + corner(next, step + 1) * side];
  return a * (1 - out) + b * out;
}
