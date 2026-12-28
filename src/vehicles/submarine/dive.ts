import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { Pose } from '../../three/harbour/places';
import { launchPose } from '../../three/harbour/places';
import { ahead, travelled, turnedOn } from '../route';
import { WATERLINE } from './parts';

const { smoothstep, lerp } = MathUtils;

/** Shares of the whole: afloat, and turned out to sea. */
const PHASE = { afloat: 0.2, turned: 0.31 } as const;
/** `launchPose` floats at this share of its own time. */
const SLIDE = 0.55;
/** It glides on a little when it has left the slip. */
const DRIFT = 7;
const run = travelled([[PHASE.turned, 0], [0.42, 1], [0.84, 1], [1, 0]]);

/** How deep it is along its way: only the periscope is up, then nothing at all, and then the periscope again. */
const DEPTHS = [[0, 0], [0.1, 0], [0.28, 2.85], [0.38, 2.85], [0.46, 4.4], [0.54, 4.4], [0.6, 2.85], [0.68, 2.85], [0.84, 0], [1, 0]] as const;
export function depthAt(share: number): number {
  const i = Math.max(1, DEPTHS.findIndex(([at]) => at >= share));
  const [[a, from], [b, to]] = [DEPTHS[i - 1]!, DEPTHS[i]!];
  return lerp(from, to, smoothstep(share, a, b));
}

const ways = new Map<string, CatmullRomCurve3>();
function wayTo(berth: Pose, z: number): CatmullRomCurve3 {
  const [x1, , z1] = berth.position;
  const known = ways.get(`${x1} ${z1}`);
  if (known) return known;
  const turn = (berth.heading * Math.PI) / 180;
  /** So many metres before the berth on its last line, and so many out to sea from it. */
  const before = (metres: number, out = 0): Vector3 =>
    new Vector3(x1 - Math.sin(turn) * metres + Math.cos(turn) * out, 0, z1 - Math.cos(turn) * metres - Math.sin(turn) * out);
  const way = new CatmullRomCurve3([
    new Vector3(0, 0, z), new Vector3(-0.5, 0, z - 8), before(23, 20), before(34, 31), before(48, 32), before(59, 22), before(59, 9), before(48, 1), before(34, 0), before(20, 0), before(0, 0),
  ], false, 'centripetal');
  ways.set(`${x1} ${z1}`, way);
  return way;
}

/** Down the slip, a turn on the water, under the sea for a while, and up again beside the others. */
export function dive(time: number, berth: Pose): Pose {
  if (time < PHASE.afloat) return launchPose((time / PHASE.afloat) * SLIDE, 0, WATERLINE);
  const [, , z] = launchPose(SLIDE, 0, WATERLINE).position;
  if (time < PHASE.turned) {
    const f = smoothstep(time, PHASE.afloat, PHASE.turned);
    return { position: [0, -WATERLINE, z - DRIFT * f], heading: 180 * f, tilt: 0 };
  }
  const way = wayTo(berth, z - DRIFT);
  const share = Math.min(1, run(time));
  const { x, z: at } = way.getPointAt(share);
  const { heading, turning } = ahead(way, share);
  const depth = depthAt(share);
  const step = 0.004;
  // The bow points the way it goes, and a little more, so that it is seen.
  const slope = (depthAt(Math.max(0, share - step)) - depthAt(Math.min(1, share + step))) / (2 * step * way.getLength());
  return {
    position: [x, -WATERLINE - depth, at],
    heading: lerp(turnedOn(heading, 180), turnedOn(berth.heading, turnedOn(heading, 180)), smoothstep(share, 0.96, 1)),
    tilt: Math.atan(slope) * 1.2,
    roll: MathUtils.clamp(turning * 0.12, -0.12, 0.12) * smoothstep(depth, 0, 2),
  };
}

const SPEED = [[PHASE.afloat - 0.04, 0], [0.4, 1], [0.86, 1], [1, 0]] as const;
/** How far the propeller has turned, from 0 to 1. */
export const turnedAt = travelled(SPEED);

/** How much the sea boils above it, from 0 to 1: when air leaves the tanks, and when it breaks the surface. */
export const bubblesAt = (time: number): number => {
  const share = time < PHASE.turned ? 0 : run(time);
  const hump = (from: number, to: number): number => smoothstep(share, from, from + 0.05) * (1 - smoothstep(share, to - 0.08, to));
  return Math.max(hump(0.08, 0.36), hump(0.62, 0.88));
};
