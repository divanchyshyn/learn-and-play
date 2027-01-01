import { Vector3 } from 'three';
import type { BufferAttribute, BufferGeometry } from 'three';
import { skin } from '../shapes';
import type { Point } from '../shapes';

/** One cut through a limb: where its middle is, half its width, and half its depth. */
export type Cut = readonly [x: number, y: number, z: number, wide: number, deep?: number];

interface Shape {
  /** Corners around. */
  sides?: number;
  /** Rings from one cut to the next. */
  rings?: number;
  /** How round the ends are: 0 is flat and open, 1 is half a ball. */
  ends?: readonly [first: number, last: number];
  /** The direction that `deep` is measured in. It must not run along the limb. */
  front?: Point;
  /** Folds and muscles: what the surface is multiplied by. `angle` is 0 at the front. */
  bulge?: (along: number, angle: number) => number;
}

/** The smooth curve through four values. */
const curve = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** The cut at `along`, counted in cuts from the first. */
export function cutAt(cuts: readonly Cut[], along: number): [x: number, y: number, z: number, wide: number, deep: number] {
  const last = cuts.length - 1;
  const i = Math.min(last - 1, Math.max(0, Math.floor(along)));
  const value = (k: number, n: number): number => {
    const cut = cuts[Math.min(last, Math.max(0, k))]!;
    return cut[n] ?? cut[3];
  };
  return [0, 1, 2, 3, 4].map((n) => curve(value(i - 1, n), value(i, n), value(i + 1, n), value(i + 2, n), along - i)) as [number, number, number, number, number];
}

/** A soft shape through cuts, for what is alive or sewn: an arm, a jacket, a cat. */
export function limb(cuts: readonly Cut[], { sides = 10, rings = 2, ends = [1, 1], front = [0, 0, 1], bulge }: Shape = {}): BufferGeometry {
  const last = cuts.length - 1;
  // Where each ring is, how large it is, and how far it stands out past the end.
  const list: { along: number; size: number; out: number }[] = [];
  // Small things are round enough with fewer rings.
  const round = sides > 9 ? 3 : sides > 6 ? 2 : 1;
  if (ends[0] > 0) for (let k = 0; k < round; k += 1) list.push({ along: 0, size: Math.sin((k / round) * (Math.PI / 2)), out: -ends[0] * Math.cos((k / round) * (Math.PI / 2)) });
  for (let k = 0; k <= last * rings; k += 1) list.push({ along: k / rings, size: 1, out: 0 });
  if (ends[1] > 0) for (let k = round - 1; k >= 0; k -= 1) list.push({ along: last, size: Math.sin((k / round) * (Math.PI / 2)), out: ends[1] * Math.cos((k / round) * (Math.PI / 2)) });

  const ahead = new Vector3(...front);
  const made = list.map(({ along, size, out }) => {
    const [x, y, z, wide, deep] = cutAt(cuts, along);
    const [before, after] = [cutAt(cuts, Math.max(0, along - 0.05)), cutAt(cuts, Math.min(last, along + 0.05))];
    const way = new Vector3(after[0] - before[0], after[1] - before[1], after[2] - before[2]).normalize();
    const side = new Vector3().crossVectors(way, ahead).normalize();
    const middle = new Vector3(x, y, z).addScaledVector(way, out * Math.min(wide, deep));
    return { along, middle, side, up: new Vector3().crossVectors(side, way), wide: wide * size, deep: deep * size };
  });
  const geometry = skin((u, v, at) => {
    const { along, middle, side, up, wide, deep } = made[Math.round(u * (made.length - 1))]!;
    const angle = -v * Math.PI * 2;
    const more = bulge?.(along, angle) ?? 1;
    at.copy(middle).addScaledVector(up, Math.cos(angle) * deep * more).addScaledVector(side, Math.sin(angle) * wide * more);
  }, made.length - 1, sides);
  return sewn(geometry, made.length, sides + 1);
}

/** Takes away the seam in the light where the surface meets itself. */
export function sewn(geometry: BufferGeometry, rows: number, columns: number): BufferGeometry {
  const normal = geometry.getAttribute('normal') as BufferAttribute;
  const [a, b] = [new Vector3(), new Vector3()];
  for (let row = 0; row < rows; row += 1) {
    const [first, last] = [row * columns, row * columns + columns - 1];
    a.fromBufferAttribute(normal, first).add(b.fromBufferAttribute(normal, last)).normalize();
    normal.setXYZ(first, a.x, a.y, a.z);
    normal.setXYZ(last, a.x, a.y, a.z);
  }
  return geometry;
}
