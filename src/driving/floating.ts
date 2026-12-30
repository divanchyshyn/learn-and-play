import { pushOff } from './world';
import type { Round } from './world';

/** Something that floats and can be steered or pushed. Seen from above, in metres, seconds and radians. */
export interface Hull {
  x: number;
  z: number;
  /** 0 is towards the player (+z), a quarter turn is to the right (+x). */
  heading: number;
  /** Its speed over the ground. */
  vx: number;
  vz: number;
  /** How fast the heading changes. */
  spin: number;
}

export interface HullShape {
  /** Round fenders along the middle: how far ahead of the middle, and how large. */
  fenders: readonly { ahead: number; radius: number }[];
  /** How soon the water stops it: the share of its speed it loses in a second, along and across. */
  drag: { along: number; across: number; spin: number };
  /** Compared with other hulls, for who moves whom. */
  mass: number;
}

/** The speed forwards, and to the left of it. */
export const along = ({ heading, vx, vz }: Hull): number => vx * Math.sin(heading) + vz * Math.cos(heading);
export const across = ({ heading, vx, vz }: Hull): number => vx * Math.cos(heading) - vz * Math.sin(heading);

/** One step of time: `push` is metres per second gained forwards in a second, `turn` radians. */
export function glide(hull: Hull, { drag }: HullShape, push: number, turn: number, seconds: number): Hull {
  const forwards = (along(hull) + push * seconds) * Math.exp(-drag.along * seconds);
  const sideways = across(hull) * Math.exp(-drag.across * seconds);
  const spin = (hull.spin + turn * seconds) * Math.exp(-drag.spin * seconds);
  const heading = hull.heading + spin * seconds;
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  const vx = forwards * sin + sideways * cos;
  const vz = forwards * cos - sideways * sin;
  return { x: hull.x + vx * seconds, z: hull.z + vz * seconds, heading, vx, vz, spin };
}

/** Its fenders where they are now, as things that are in the way of others. */
export const roundsOf = (hull: Hull, { fenders }: HullShape): Round[] => fenders.map(({ ahead, radius }) => {
  const [x, z] = fenderAt(hull, ahead);
  return { x, z, radius };
});

const fenderAt = (hull: Hull, ahead: number): readonly [number, number] => [hull.x + Math.sin(hull.heading) * ahead, hull.z + Math.cos(hull.heading) * ahead];

/** Moved by `dx` and `dz` at a place on it: it stops going that way, and turns off. */
function nudged(hull: Hull, ahead: number, dx: number, dz: number): Hull {
  const far = Math.hypot(dx, dz);
  const [nx, nz] = [dx / far, dz / far];
  const into = Math.min(0, hull.vx * nx + hull.vz * nz);
  // How much of the push is to the side of it, which is what turns it.
  const side = nx * Math.cos(hull.heading) - nz * Math.sin(hull.heading);
  return {
    ...hull,
    x: hull.x + dx,
    z: hull.z + dz,
    vx: hull.vx - into * nx,
    vz: hull.vz - into * nz,
    spin: Math.max(-1, Math.min(1, hull.spin + side * ahead * (0.02 - into * 0.012))),
  };
}

/** Clear of everything that stands still. `bump` is how hard it hit, in metres per second. `y` is given for what flies. */
export function kept(hull: Hull, { fenders }: HullShape, there: readonly Round[] = [], y?: number, far?: (angle: number) => number): { hull: Hull; bump: number } {
  let now = hull;
  let bump = 0;
  // The stern may be pushed in when the bow is pushed out, so both are asked more than once.
  for (let round = 0; round < 6; round += 1) {
    let clear = true;
    for (const { ahead, radius } of fenders) {
      const [x, z] = fenderAt(now, ahead);
      const push = pushOff(x, z, radius, there, y, far);
      if (!push || Math.hypot(push.x, push.z) < 1e-6) continue;
      clear = false;
      const long = Math.hypot(push.x, push.z);
      bump = Math.max(bump, -(now.vx * push.x + now.vz * push.z) / long);
      now = nudged(now, ahead, push.x, push.z);
    }
    if (clear) break;
  }
  return { hull: now, bump };
}

/** Two hulls that touch push each other away, the light one most. */
export function parted(a: Hull, shapeA: HullShape, b: Hull, shapeB: HullShape): { a: Hull; b: Hull; bump: number } {
  let bump = 0;
  const share = shapeB.mass / (shapeA.mass + shapeB.mass);
  for (const one of shapeA.fenders) {
    for (const other of shapeB.fenders) {
      const [ax, az] = fenderAt(a, one.ahead);
      const [bx, bz] = fenderAt(b, other.ahead);
      const [dx, dz] = [ax - bx, az - bz];
      const far = Math.hypot(dx, dz) || 0.001;
      const inside = one.radius + other.radius - far;
      if (inside <= 0) continue;
      const [nx, nz] = [dx / far, dz / far];
      const closing = -((a.vx - b.vx) * nx + (a.vz - b.vz) * nz);
      bump = Math.max(bump, closing);
      // They go on together, as something soft that is pushed.
      const [vx, vz] = [Math.max(0, closing) * nx, Math.max(0, closing) * nz];
      a = nudged({ ...a, vx: a.vx + vx * share, vz: a.vz + vz * share }, one.ahead, nx * inside * share, nz * inside * share);
      b = nudged({ ...b, vx: b.vx - vx * (1 - share), vz: b.vz - vz * (1 - share) }, other.ahead, -nx * inside * (1 - share), -nz * inside * (1 - share));
    }
  }
  return { a, b, bump };
}
