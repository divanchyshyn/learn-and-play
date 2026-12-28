import type { Curve, Vector3 } from 'three';

/**
 * How far along its way something is, from 0 to 1, when its speed is given at
 * some moments and changes evenly between them: `[[0, 0], [0.2, 1], [1, 0]]`
 * starts, goes, and slows down until it stops.
 */
export function travelled(speeds: readonly (readonly [time: number, speed: number])[]): (time: number) => number {
  const until = (time: number): number => {
    let sum = 0;
    for (let i = 1; i < speeds.length; i += 1) {
      const [[t0, v0], [t1, v1]] = [speeds[i - 1]!, speeds[i]!];
      if (time <= t0) break;
      const t = Math.min(time, t1);
      const v = v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
      sum += ((v0 + v) / 2) * (t - t0);
    }
    return sum;
  };
  const whole = until(speeds.at(-1)![0]);
  return (time) => until(time) / whole;
}

const compass = ({ x, z }: Vector3): number => (Math.atan2(x, z) * 180) / Math.PI;
/** The same direction as `degrees`, counted on from `near` so that nothing swings the long way round. */
export const turnedOn = (degrees: number, near: number): number => near + ((((degrees - near) % 360) + 540) % 360) - 180;

/** The way ahead at a place on a curve: the heading in degrees, how steep it climbs, and how much it turns per metre, to the right above 0. */
export function ahead(curve: Curve<Vector3>, share: number): { heading: number; climb: number; turning: number } {
  const way = curve.getTangentAt(share);
  const [a, b] = [Math.max(0, share - 0.01), Math.min(1, share + 0.01)];
  const from = compass(curve.getTangentAt(a));
  const metres = (b - a) * curve.getLength();
  return { heading: compass(way), climb: Math.asin(way.y), turning: (from - turnedOn(compass(curve.getTangentAt(b)), from)) / metres };
}
