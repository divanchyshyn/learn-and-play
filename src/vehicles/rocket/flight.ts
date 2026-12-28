import { MathUtils } from 'three';
import type { Pose } from '../../three/harbour/places';
import { onSlip } from '../../three/harbour/places';

const { lerp, smoothstep } = MathUtils;

const PHASE = { lit: 0.02, up: 0.1, top: 0.52, down: 0.93 } as const;
/** How many metres it goes up. */
const HIGH = 62;

/** Straight up, out over the sea, and down again on its own flame. */
export function flight(time: number, berth: Pose): Pose {
  const [x0, y0, z0] = onSlip.position;
  const [x1, y1, z1] = berth.position;
  const over = smoothstep(time, 0.26, 0.76);
  const height = smoothstep(time, PHASE.up, PHASE.top) * (1 - smoothstep(time, PHASE.top, PHASE.down));
  const leaning = MathUtils.clamp((time - 0.26) / 0.5, 0, 1);
  return {
    position: [lerp(x0, x1, over), lerp(y0, y1, over) + HIGH * height, lerp(z0, z1, over)],
    // It turns around itself only when it stands straight again.
    heading: berth.heading * smoothstep(time, 0.77, 0.9),
    // Towards where it goes, and then the other way to stop there.
    tilt: 0.17 * Math.sin(leaning * Math.PI * 2) * smoothstep(leaning, 0, 0.12) * (1 - smoothstep(leaning, 0.88, 1)),
  };
}

/** How big the flame is, from 0 to 1. */
export const flameAt = (time: number): number =>
  smoothstep(time, PHASE.lit, PHASE.up) * (1 - 0.35 * smoothstep(time, 0.4, 0.5) + 0.2 * smoothstep(time, 0.8, 0.88)) * (1 - smoothstep(time, PHASE.down, PHASE.down + 0.012));

/** When clouds are made: while the flame hits the slip, and again on the barge. */
export const CLOUDS = [{ from: 0.025, to: 0.19 }, { from: 0.855, to: 0.94 }] as const;
