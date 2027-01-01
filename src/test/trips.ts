import { edge, floorAt, inland, mooredAt, ON_SLIP, pushOff, waterAt } from '../driving/world';
import type { Round } from '../driving/world';
import { rockAt } from '../driving/ground';
import { belowAt } from '../driving/overland';
import type { Hull } from '../driving/floating';
import { COURSES, roundsOfVessel } from '../driving/traffic';
import { between, wallsAt } from '../driving/ruins';
import { newTrip } from '../driving/trip';
import type { Trip } from '../driving/trip';
import type { Rng } from '../maths';
import { moored } from '../three/harbour/places';
import type { Drive } from '../vehicles/contract';

/** For the tests of what the player steers. */

export const atBerth = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};

/** Everything that is in the harbour when the one at this berth is out. */
export const othersThan = (berth: number): Round[] => [...[0, 1, 2, 3, 4].filter((one) => one !== berth).map((one) => mooredAt(one, 11)), ON_SLIP];

/** Out in the fjord, at a height, with its home at a berth. */
export const outAt = (berth: number, x: number, z: number, y: number, heading = 0): Trip => ({
  ...newTrip({ x, z, heading, vx: 0, vz: 0, spin: 0 }, y), home: atBerth(berth),
});

/** Metres it is inside a wall, or under the ground. */
export function depthIn({ hull, level: { y } }: Trip, { shape, flies }: Drive, there: readonly Round[]): number {
  const { radius } = shape.fenders[0]!;
  const high = flies?.keel !== undefined || (flies?.floats && y - waterAt(hull.x, hull.z) < 1) ? undefined : y;
  const room = flies?.keel === undefined ? null : { keel: flies.keel, tall: flies.tall! };
  const push = pushOff(hull.x, hull.z, radius, room ? [...there, ...wallsAt(hull.x, hull.z, y, room)] : there, high, high === undefined ? undefined : inland);
  if (room) {
    const { floor, roof } = between(hull, shape, y, room);
    return Math.max(push ? Math.hypot(push.x, push.z) : 0, floor - y, y - roof);
  }
  const below = belowAt(hull.x, hull.z, radius, y);
  // What floats comes all the way down to the lake.
  const ground = high === undefined || (flies?.floats && waterAt(hull.x, hull.z) > 0) ? Math.max(y, waterAt(hull.x, hull.z)) : Math.max(below.ground, below.stands, rockAt(hull.x, hull.z), floorAt(hull.x, hull.z, y, radius, there));
  return Math.max(push ? Math.hypot(push.x, push.z) : 0, ground - y);
}

/** Somewhere clear between two heights, and at least so many metres from the edge of the fjord. With less than 0 it can be so far in over land. */
export function somewhere(rng: Rng, berth: number, drive: Drive, there: readonly Round[], low: number, high: number, inshore = 8): Trip {
  for (let tries = 0; tries < 40; tries += 1) {
    const angle = rng.next() * Math.PI * 2;
    const far = Math.sqrt(rng.next()) * (edge(angle) - inshore);
    const one = outAt(berth, Math.cos(angle) * far, -Math.sin(angle) * far, low + rng.next() * (high - low), rng.next() * 7);
    const onBarge = Math.hypot(one.hull.x - one.barge.x, one.hull.z - one.barge.z) < 20;
    const boats = COURSES.flatMap((course, i) => roundsOfVessel(course, one.traffic[i]!.at));
    const byBoat = boats.some(({ x, z, radius }) => Math.hypot(one.hull.x - x, one.hull.z - z) < radius + 12);
    if (!onBarge && !byBoat && depthIn(one, drive, there) <= 0) return one;
  }
  return newTrip(atBerth(berth), low);
}

export const whereIs = ({ hull, level }: Trip): string => [hull.x, level.y, hull.z].map((v) => v.toFixed(1)).join(', ');
