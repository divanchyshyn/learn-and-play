import type { Hull } from './floating';

/** Greylag geese on their way south. They go round high over the fjord, and keep pace with whoever flies beside them. */

/** Seen from above, and the height they keep. Clear of the balloon, and far above everything that stands in the fjord. */
const ROUND = { x: 44, z: -34, wide: 145, deep: 125, high: 67, waves: 4 } as const;
export const GEESE = 13;
/** Metres a second: by themselves, and the slowest and the fastest they fly beside someone. */
const PACE = { own: 12, least: 10, most: 18.5 } as const;
/** So near one has to come for them to keep pace, to all sides and up or down. */
const BESIDE = { far: 60, high: 30 } as const;
/** And so near to meet them. */
const MEETS = { far: 36, high: 22 } as const;
/** Metres the first of them likes to be ahead. */
const LEADS = 9;

/** How far round they are, in radians, and how fast they fly. */
export interface Flock {
  turn: number;
  pace: number;
}
export const newFlock = (): Flock => ({ turn: 2.6, pace: PACE.own });

export interface Flown {
  x: number;
  y: number;
  z: number;
  /** 0 is towards the player, a quarter turn is to the right. */
  heading: number;
}
const metresFor = (turn: number): number => Math.hypot(Math.sin(turn) * ROUND.wide, Math.cos(turn) * ROUND.deep);
/** Where somebody is that flies so many metres behind the first and so far to the left of the way. It is written into `out`. */
export function gooseAt(turn: number, back: number, aside: number, out: Flown): Flown {
  const at = turn - back / metresFor(turn);
  const [cos, sin] = [Math.cos(at), Math.sin(at)];
  const heading = Math.atan2(-sin * ROUND.wide, cos * ROUND.deep);
  out.x = ROUND.x + cos * ROUND.wide + Math.cos(heading) * aside;
  out.y = ROUND.high + Math.sin(at * 2) * ROUND.waves;
  out.z = ROUND.z + sin * ROUND.deep - Math.sin(heading) * aside;
  out.heading = heading;
  return out;
}
/** The place of each in the V: metres behind the first, and to the left. One side is longer than the other. */
export const PLACED: readonly (readonly [back: number, aside: number])[] = Array.from({ length: GEESE }, (_, i) => {
  const row = i < 11 ? Math.ceil(i / 2) : i - 5;
  return [row * 2.3, (i % 2 || i >= 11 ? 1 : -1) * row * 2.1] as const;
});

const first: Flown = { x: 0, y: 0, z: 0, heading: 0 };
/** One step of time. The flock is changed in place. */
export function flyOn(flock: Flock, hull: Hull, y: number, seconds: number): void {
  gooseAt(flock.turn, 0, 0, first);
  const [dx, dz] = [first.x - hull.x, first.z - hull.z];
  let pace: number = PACE.own;
  if (Math.abs(y - first.y) < BESIDE.high && dx * dx + dz * dz < BESIDE.far * BESIDE.far) {
    const [sin, cos] = [Math.sin(first.heading), Math.cos(first.heading)];
    const speed = hull.vx * sin + hull.vz * cos;
    // Only with someone who goes the same way. A little slower when they are far ahead.
    if (speed > 5) pace = Math.min(PACE.most, Math.max(PACE.least, speed - (dx * sin + dz * cos - LEADS) * 0.12));
  }
  flock.pace += (pace - flock.pace) * (1 - Math.exp(-0.9 * seconds));
  flock.turn += (flock.pace * seconds) / metresFor(flock.turn);
}
export function isByGeese({ turn }: Flock, x: number, y: number, z: number): boolean {
  gooseAt(turn, 7, 0, first);
  return Math.abs(y - first.y) < MEETS.high && Math.hypot(x - first.x, z - first.z) < MEETS.far;
}
