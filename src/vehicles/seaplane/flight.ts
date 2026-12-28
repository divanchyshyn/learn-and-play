import { CatmullRomCurve3, MathUtils, Vector3 } from 'three';
import type { Pose } from '../../three/harbour/places';
import { launchPose, onSlip } from '../../three/harbour/places';
import { ahead, travelled, turnedOn } from '../route';
import { WATERLINE } from './parts';

const { smoothstep, lerp } = MathUtils;

/** Shares of the whole: afloat, turned out to sea, landed at its berth. */
const PHASE = { afloat: 0.17, turned: 0.27 } as const;
/** `launchPose` floats at this share of its own time. */
const SLIDE = 0.55;
/** Slow over the water, fast in the air, and a long run after it has landed. */
const run = travelled([[PHASE.turned, 0], [0.45, 1], [0.8, 1], [0.95, 0.18], [1, 0]]);

function wayTo(berth: Pose): CatmullRomCurve3 {
  const { z } = launchPose(SLIDE, 0, WATERLINE).position.reduce((at, value, i) => at.setComponent(i, value), new Vector3());
  const sea = -WATERLINE;
  const [x1, , z1] = berth.position;
  const turn = (berth.heading * Math.PI) / 180;
  /** So many metres before the berth on the line it lands along, and so many out to sea from that line. */
  const before = (metres: number, y: number, out = 0): Vector3 =>
    new Vector3(x1 - Math.sin(turn) * metres + Math.cos(turn) * out, sea + y, z1 - Math.cos(turn) * metres - Math.sin(turn) * out);
  return new CatmullRomCurve3([
    new Vector3(0, sea, z - DRIFT), new Vector3(9, sea, z - DRIFT - 9), new Vector3(20, sea, z - DRIFT - 20), new Vector3(32, sea + 2, z - DRIFT - 35),
    new Vector3(40, sea + 8, z - DRIFT - 57), new Vector3(32, sea + 13, z - DRIFT - 80), new Vector3(8, sea + 16, z - DRIFT - 91),
    before(44, 17, 66), before(84, 16, 60), before(108, 14, 33), before(96, 11, 7), before(72, 7), before(50, 3), before(35, 0.3), before(24, 0), before(12, 0), before(0, 0),
  ], false, 'centripetal');
}
/** It glides on a little when it has left the slip. */
const DRIFT = 8;

/** Down the slip, a turn on the water, a run, once round over the sea, and down again beside the others. */
export function flight(time: number, berth: Pose): Pose {
  if (time < PHASE.afloat) return launchPose((time / PHASE.afloat) * SLIDE, 0, WATERLINE);
  const [, , z] = launchPose(SLIDE, 0, WATERLINE).position;
  const way = (ways.get(berth.position.join()) ?? ways.set(berth.position.join(), wayTo(berth)).get(berth.position.join()))!;
  const out = ahead(way, 0).heading;
  if (time < PHASE.turned) {
    const f = smoothstep(time, PHASE.afloat, PHASE.turned);
    return { position: [onSlip.position[0], -WATERLINE, z - DRIFT * f], heading: turnedOn(out, 90) * f, tilt: 0 };
  }
  const share = Math.min(1, run(time));
  const { x, y, z: at } = way.getPointAt(share);
  const { heading, climb, turning } = ahead(way, share);
  const height = y + WATERLINE;
  // The nose lifts before the floats leave the water, and again just before they meet it.
  const flare = 0.07 * (smoothstep(height, 0, 0.5) * (1 - smoothstep(height, 2, 6)));
  const flying = smoothstep(height, 0.5, 4);
  return {
    position: [x, Math.max(y, -WATERLINE), at],
    heading: lerp(heading, turnedOn(berth.heading, heading), smoothstep(share, 0.96, 1)),
    tilt: climb * flying * 0.7 + flare,
    roll: MathUtils.clamp(turning * 0.24, -0.45, 0.45) * flying,
  };
}
const ways = new Map<string, CatmullRomCurve3>();

/** How fast the propeller turns, and how far it has turned, both from 0 to 1. */
const SPEED = [[0.1, 0], [0.2, 0.5], [0.3, 1], [0.86, 1], [0.93, 0.4], [1, 0]] as const;
export const speedAt = (time: number): number => {
  const i = SPEED.findIndex(([t]) => t >= time);
  if (i <= 0) return 0;
  const [[t0, a], [t1, b]] = [SPEED[i - 1]!, SPEED[i]!];
  return a + ((b - a) * (time - t0)) / (t1 - t0);
};
export const turnedAt = travelled(SPEED);
