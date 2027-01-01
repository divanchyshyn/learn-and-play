import { inFairway, QUAYS } from '../three/harbour/places';
import { KNOLLS } from '../three/island/places';
import { edge, SKERRIES, STACK, SUNK, WRECK } from './world';

/** The bed of the fjord: how far down it is, everywhere. Only the submarine gets to see it. */

const smooth = (from: number, to: number, value: number): number => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

/** Metres below the sea where it is deepest, beside the quays, and at the shore. */
const DEEP = 23;
const BY_QUAY = 7;
const BY_SHORE = 9;
/** What rises from the bed, with the depth at its edge. */
const MOUNDS = [...SKERRIES, STACK, ...KNOLLS, { x: WRECK.x, z: WRECK.z, radius: 6 }];

/** Even ground under what is large: so deep, all of it so far out, and none of it from there on. */
const EVEN = [{ ...SUNK.fortress, deep: 22.5, all: 27, none: 42 }, { ...SUNK.ship, deep: 22.5, all: 19, none: 32 }];

/** Ledges and gullies in the sides of what rises. */
const crags = (x: number, z: number): number => 1.5 * Math.sin(x * 0.31 + 2 * Math.sin(z * 0.17)) * Math.sin(z * 0.27 + 1.4 * Math.sin(x * 0.13)) + 0.8 * Math.abs(Math.sin(x * 0.52 + z * 0.33)) - 0.5;

/** The height of the bed, below 0. */
export function bedAt(x: number, z: number): number {
  // Dunes and hollows.
  const waves = 1.5 * Math.sin(x * 0.043 + 1.3 * Math.sin(z * 0.021)) * Math.sin(z * 0.037 + 0.9) + 0.7 * Math.sin(x * 0.11 + z * 0.07 + 2) + 0.28 * Math.sin(z * 0.23 - x * 0.17);
  let deep = DEEP + waves;
  for (const quay of QUAYS) {
    const away = Math.hypot(x - Math.max(quay.x[0], Math.min(quay.x[1], x)), z - Math.max(quay.z[0], Math.min(quay.z[1], z)));
    if (away < 36) deep = Math.min(deep, BY_QUAY + waves * 0.3 + (DEEP + 2 - BY_QUAY) * smooth(0, 36, away));
  }
  for (const { x: atX, z: atZ, radius } of MOUNDS) {
    const away = Math.hypot(x - atX, z - atZ) - radius * 1.08;
    if (away < 34) deep = Math.min(deep, 0.5 + (DEEP + 2) * smooth(-3, 34, away) ** 1.15 + crags(x, z) * smooth(0, 7, away) * (1 - smooth(20, 34, away)));
  }
  for (const one of EVEN) {
    const away = Math.hypot(x - one.x, z - one.z);
    if (away < one.none) deep = one.deep + waves * 0.12 + (deep - one.deep - waves * 0.12) * smooth(one.all, one.none, away);
  }
  const inside = Math.max(edge(Math.atan2(-z, x)) - Math.hypot(x, z), inFairway(x, z).inside);
  return -Math.max(0.6, BY_SHORE + (deep - BY_SHORE) * smooth(-10, 60, inside));
}

/** The heights of a square of the bed, `wide` points each way. When it moves a little, only the points that are new are worked out. */
export class BedHeights {
  heights: Float32Array;
  private spare: Float32Array;
  private fromX = NaN;
  private fromZ = NaN;

  constructor(private readonly wide: number, private readonly step: number) {
    this.heights = new Float32Array(wide * wide);
    this.spare = new Float32Array(wide * wide);
  }

  /** Puts its first corner here. Moves of whole steps are the fast ones. */
  moveTo(fromX: number, fromZ: number): Float32Array {
    const { wide, step, heights: old, spare: fresh } = this;
    const across = (fromX - this.fromX) / step;
    const down = (fromZ - this.fromZ) / step;
    const reuses = Number.isInteger(across) && Number.isInteger(down);
    for (let j = 0; j < wide; j += 1) {
      const oldJ = j + down;
      const isRow = reuses && oldJ >= 0 && oldJ < wide;
      for (let i = 0; i < wide; i += 1) {
        const oldI = i + across;
        fresh[j * wide + i] = isRow && oldI >= 0 && oldI < wide ? old[oldJ * wide + oldI]! : bedAt(fromX + i * step, fromZ + j * step);
      }
    }
    [this.heights, this.spare, this.fromX, this.fromZ] = [fresh, old, fromX, fromZ];
    return fresh;
  }
}
