import { CubicBezierCurve3, MathUtils, Vector3 } from 'three';
import type { Pose } from '../../three/harbour/places';
import { onSlip } from '../../three/harbour/places';

const { smoothstep, lerp } = MathUtils;

/** Shares of the flight: the rotors are up to speed, it is over the slip, it is over its place, it has landed. */
const PHASE = { ready: 0.14, up: 0.32, there: 0.84, down: 0.95 } as const;
const HIGH = 11;

/** Straight up, a turn over the harbour past the boats, and down on the float. */
export function flight(time: number, berth: Pose): Pose {
  const [x0, y0, z0] = onSlip.position;
  const [x1, y1, z1] = berth.position;
  if (time <= PHASE.up) {
    const f = smoothstep(time, PHASE.ready, PHASE.up);
    return { position: [x0, lerp(y0, HIGH, f), z0], heading: 0, tilt: onSlip.tilt * (1 - smoothstep(f, 0, 0.2)) };
  }
  if (time >= PHASE.there) {
    const f = smoothstep(time, PHASE.there, PHASE.down);
    return { position: [x1, lerp(HIGH, y1, f), z1], heading: berth.heading, tilt: 0 };
  }
  const way = new CubicBezierCurve3(new Vector3(x0, HIGH, z0), new Vector3(x0 + 6, HIGH + 3, -60), new Vector3(x1 - 12, HIGH + 2, -62), new Vector3(x1, HIGH, z1));
  const f = smoothstep(time, PHASE.up, PHASE.there);
  const { x, y, z } = way.getPointAt(f);
  const ahead = way.getTangentAt(f);
  // It turns with the way it flies, and stands right at both ends.
  const flying = (Math.atan2(ahead.x, ahead.z) * 180) / Math.PI;
  const round = ((flying % 360) + 360) % 360;
  // Past north it goes on counting, so that it does not swing back.
  const counted = f > 0.5 && round < 180 ? round + 360 : round;
  const heading = f < 0.5 ? round * smoothstep(f, 0, 0.4) : lerp(counted, berth.heading + 360, smoothstep(f, 0.7, 1));
  return { position: [x, y, z], heading, tilt: -0.2 * smoothstep(f, 0, 0.18) * (1 - smoothstep(f, 0.72, 0.96)) };
}

/** How fast the rotors turn, from 0 to 1, and how far they have turned. */
const SPIN = { up: 0.12, down: 0.93 } as const;
export const speedAt = (time: number): number => Math.min(1, time / SPIN.up) * Math.min(1, Math.max(0, (1 - time) / (1 - SPIN.down)));
export function turnedAt(time: number): number {
  const rising = Math.min(time, SPIN.up) ** 2 / (2 * SPIN.up);
  const steady = Math.max(0, Math.min(time, SPIN.down) - SPIN.up);
  const t = Math.max(0, time - SPIN.down);
  const falling = t - t ** 2 / (2 * (1 - SPIN.down));
  return (rising + steady + falling) / (SPIN.up / 2 + SPIN.down - SPIN.up + (1 - SPIN.down) / 2);
}
