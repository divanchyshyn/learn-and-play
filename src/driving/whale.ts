/** A humpback whale that goes round in the deep water north of the harbour, just by time. */

const ROUND = { x: 10, z: -128, wide: 46, deep: 26, seconds: 108 } as const;
export const WHALE_LONG = 13;
/** So near one has to come to meet it, in metres, and at least this far below the surface. */
const MEETS = { far: 27, below: -2 } as const;

export interface Swims {
  x: number;
  y: number;
  z: number;
  /** 0 is towards the player, a quarter turn is to the right. */
  heading: number;
  /** How much its nose is lifted. */
  tilt: number;
}
export function whaleAt(time: number): Swims {
  const turn = (time / ROUND.seconds) * Math.PI * 2 + 0.6;
  const [dx, dz] = [-Math.sin(turn) * ROUND.wide, Math.cos(turn) * ROUND.deep];
  return {
    x: ROUND.x + Math.cos(turn) * ROUND.wide,
    y: -9.5 + 2.5 * Math.sin(turn * 2),
    z: ROUND.z + Math.sin(turn) * ROUND.deep,
    heading: Math.atan2(dx, dz),
    tilt: Math.atan2(5 * Math.cos(turn * 2), Math.hypot(dx, dz)),
  };
}
export function isByWhale(x: number, y: number, z: number, time: number): boolean {
  const whale = whaleAt(time);
  return y < MEETS.below && Math.hypot(x - whale.x, y - whale.y, z - whale.z) < MEETS.far;
}
