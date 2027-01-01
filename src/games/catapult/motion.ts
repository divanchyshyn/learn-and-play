import { ARM, CUP } from './models';

/** Seconds from the press until the ball leaves the cup, and until it lands. */
export const SWING = 0.4;
export const FLIGHT = 1.35;
export const LANDS = SWING + FLIGHT;
/** After this nothing moves by itself. */
export const DONE = LANDS + 4;

/** The catapult is built at this scale and stands here, on the quay. */
export const SCALE = 0.6;
export const STANDS = [-2.6, 1.2, 0] as const;

const smooth = (t: number): number => t * t * (3 - 2 * t);
const part = (t: number, from: number, to: number): number => Math.min(1, Math.max(0, (t - from) / (to - from)));

/** The angle of the arm, `time` seconds after the press. It is wound back while the player looks at the landing. */
export function armAngle(time: number): number {
  if (time <= SWING) return ARM.ready + (ARM.letGo - ARM.ready) * part(time, 0, SWING) ** 2;
  const swung = 1 - (1 - part(time, SWING, SWING + 0.35)) ** 2;
  const rocking = Math.sin((time - SWING) * 9) * Math.exp(-(time - SWING) * 2.5) * 0.12;
  return ARM.letGo + (ARM.end - ARM.letGo) * swung + rocking;
}

/** Where the ball lies in the cup when the arm has this angle. */
export function inCup(angle: number): [number, number] {
  const [along, out] = CUP;
  return [
    STANDS[0] + SCALE * (along * Math.cos(angle) - out * Math.sin(angle)),
    STANDS[1] + SCALE * (ARM.pivot + along * Math.sin(angle) + out * Math.cos(angle)),
  ];
}

/** The ball, `time` seconds after the press, for a shot that lands `at` metres out. It leaves low, the way the arm throws it, and comes down steeply, so that it lands where the numbers say. */
export function ballAt(time: number, at: number): [number, number] {
  if (time <= SWING) return inCup(armAngle(time));
  const t = part(time, SWING, LANDS);
  const s = 1 - t;
  const [x, y] = inCup(ARM.letGo);
  const high = y + at * 0.08;
  const [k0, k1, k2, k3] = [s ** 3, 3 * s * s * t, 3 * s * t * t, t ** 3];
  return [k0 * x + k1 * (x + (at - x) * 0.4) + (k2 + k3) * at, k0 * y + (k1 + k2) * high];
}

export interface Tumble {
  /** Where the middle of the box stands, and how it is thrown. */
  from: readonly [number, number, number];
  speed: readonly [number, number, number];
  spin: readonly [number, number, number];
}

const GRAVITY = 9.81;
const FLOATS_AT = 0.12;

/** A box that was hit, `time` seconds after the hit: it flies, falls into the sea and floats. */
export function tumbled({ from, speed, spin }: Tumble, time: number): { at: [number, number, number]; turn: [number, number, number] } {
  const wet = (speed[1] + Math.sqrt(speed[1] ** 2 + 2 * GRAVITY * (from[1] - FLOATS_AT))) / GRAVITY;
  const flying = Math.min(time, wet);
  const after = Math.max(0, time - wet);
  const drift = 0.35 * (1 - Math.exp(-after * 2));
  const dip = Math.sin(after * 4) * Math.exp(-after * 1.1) * -0.4;
  const settle = smooth(part(after, 0, 1.6));
  return {
    at: [
      from[0] + speed[0] * (flying + drift),
      after > 0 ? FLOATS_AT + dip : from[1] + speed[1] * flying - (GRAVITY / 2) * flying * flying,
      from[2] + speed[2] * (flying + drift),
    ],
    // In the water it comes to rest with one side up, a little askew.
    turn: spin.map((s) => {
      const angle = s * flying;
      const rest = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2) + s * 0.05;
      return angle + (rest - angle) * settle;
    }) as [number, number, number],
  };
}
