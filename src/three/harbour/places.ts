import type { Point } from '../shapes';

/** Where things are in the harbour, in metres. x is to the right, z towards the player, and the sea is at y = 0. */

/** The height of the quay above the sea. */
export const QUAY = 2;

/** The slip goes from the quay at z = 9 down into the sea. */
const SLIP = { top: 9, slope: 1 / 12, end: -62 } as const;
export const slipHeight = (z: number): number => QUAY - Math.max(0, SLIP.top - z) * SLIP.slope;
export const slipEnd = SLIP.end;
export const slipTop = SLIP.top;
export const slipTilt = Math.atan(SLIP.slope);

/** Where a vehicle is built. Its y = 0 is this much above the slip, on the cradle. */
export const BUILD_AT = -4;
export const CRADLE = 1.24;

/** How far the mountains are from the middle of the harbour. The angle is in radians: 0 is to the right (+x), and a quarter turn is straight out (−z). */
export const shore = (angle: number): number => 330 + 90 * Math.sin(angle * 3 + 1) + 40 * Math.sin(angle * 7);

/** The way out under the road bridge and into the bay behind it: points along its middle, with how far to each side a boat can go. */
const FAIRWAY = [{ x: -126, z: -320, wide: 31 }, { x: -152, z: -366, wide: 31 }, { x: -168, z: -425, wide: 48 }, { x: -192, z: -490, wide: 60 }, { x: -203, z: -518, wide: 58 }] as const;
/** How far a place is inside the fairway, in metres from its side. Below 0 it is outside. `x` and `z` are the point on its middle that is nearest, and `wide` its width there. */
export function inFairway(x: number, z: number): { inside: number; x: number; z: number; wide: number } {
  let best = { inside: -Infinity, x: 0, z: 0, wide: 0 };
  for (let i = 1; i < FAIRWAY.length; i += 1) {
    const [a, b] = [FAIRWAY[i - 1]!, FAIRWAY[i]!];
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
    const one = { x: a.x + dx * t, z: a.z + dz * t, wide: a.wide + (b.wide - a.wide) * t };
    const inside = one.wide - Math.hypot(x - one.x, z - one.z);
    if (inside > best.inside) best = { inside, ...one };
  }
  return best;
}

/** The quays that rise from the sea, seen from above. */
export const QUAYS: readonly { x: readonly [number, number]; z: readonly [number, number] }[] = [
  { x: [5, 90], z: [-20, 90] },
  { x: [-9, -5], z: [-20, SLIP.top] },
  { x: [-13, -5], z: [-32, -20] },
  { x: [-9, 5], z: [SLIP.top, 90] },
];

export const CRANE_AT: Point = [12.5, QUAY, -7];
export const SHED_AT: Point = [21, QUAY, -3];

/** Where finished vehicles lie, with the way the bow points: 0 is towards the player, 90 to the right. */
export const BERTHS: readonly { x: number; z: number; heading: number }[] = [
  // Behind the slip, where the crane does not cover it at the base.
  { x: 14.5, z: -38, heading: 90 },
  { x: -20.5, z: -25, heading: 25 },
  { x: 13, z: -66, heading: 58 },
  { x: -14, z: -58, heading: 75 },
  { x: 0, z: -95, heading: 58 },
];

export interface Pose {
  position: Point;
  /** Degrees, as for a berth. */
  heading: number;
  /** How much the bow is lifted, in radians. */
  tilt: number;
  /** How much it leans to its right, in radians. */
  roll?: number;
}

export const onSlip: Pose = { position: [0, slipHeight(BUILD_AT) + CRADLE, BUILD_AT], heading: 0, tilt: slipTilt };

export function moored(berth: number, waterline: number): Pose {
  const { x, z, heading } = BERTHS[berth % BERTHS.length]!;
  return { position: [x, -waterline, z], heading, tilt: 0 };
}

const ease = (t: number): number => t * t * (3 - 2 * t);

/** The launch from 0 to 1: down the slip until the vehicle floats, and then forwards to its berth. */
export function launchPose(t: number, berth: number, waterline: number): Pose {
  /** Where the water carries all of it. */
  const afloat = SLIP.top - (QUAY + CRADLE + waterline) / SLIP.slope;
  const slide = 0.55;
  if (t < slide) {
    const z = BUILD_AT + (afloat - BUILD_AT) * ease(t / slide);
    const y = Math.max(slipHeight(z) + CRADLE, -waterline);
    // The stern floats first, and the vehicle levels out.
    return { position: [0, y, z], heading: 0, tilt: slipTilt * Math.min(1, (y + waterline) / 1.2) };
  }
  const goal = moored(berth, waterline);
  const [x, , z] = goal.position;
  const turn = (goal.heading * Math.PI) / 180;
  const far = Math.hypot(x, z - afloat);
  /** It turns away soon, because the slip is shallow further in. */
  const [early, reach] = [far * 0.1, far * 0.12];
  const [a, b, c, d] = [[0, afloat], [0, afloat + early], [x - Math.sin(turn) * reach, z - Math.cos(turn) * reach], [x, z]] as const;
  const f = ease((t - slide) / (1 - slide));
  const at = (k: 0 | 1): number => (1 - f) ** 3 * a[k] + 3 * (1 - f) ** 2 * f * b[k] + 3 * (1 - f) * f ** 2 * c[k] + f ** 3 * d[k];
  const slope = (k: 0 | 1): number => (1 - f) ** 2 * (b[k] - a[k]) + 2 * (1 - f) * f * (c[k] - b[k]) + f ** 2 * (d[k] - c[k]);
  return { position: [at(0), -waterline, at(1)], heading: (Math.atan2(slope(0), slope(1)) * 180) / Math.PI, tilt: 0 };
}
