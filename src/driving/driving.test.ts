import { describe, expect, it } from 'vitest';
import { createRng } from '../maths';
import { moored } from '../three/harbour/places';
import type { Helm } from '../vehicles/contract';
import { drive } from '../vehicles/tugboat/sail';
import { BARGE } from './barge';
import { along, roundsOf } from './floating';
import type { Hull, HullShape } from './floating';
import { FIRST_TANK } from '../progress/pay';
import { advance, newTrip, towHome } from './trip';
import { edge, mooredAt, placeAt, pushOff, SKERRIES } from './world';

const at = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};
const others = [1, 2, 3, 4].map((berth) => mooredAt(berth, 11));
const FULL: Helm = { throttle: 1, turn: 0 };

/** How far the worst of its fenders is inside something. */
const inside = (hull: Hull, shape: HullShape = drive.shape): number => Math.max(...roundsOf(hull, shape).map(({ x, z, radius }) => {
  const push = pushOff(x, z, radius, others);
  return push ? Math.hypot(push.x, push.z) : 0;
}));

describe('the tugboat', () => {
  it('starts clear of everything', () => {
    expect(inside(at(0))).toBe(0);
    expect(inside(newTrip(at(0)).barge, BARGE)).toBe(0);
  });

  it('gets up to speed, glides to a stop, and turns the way it is steered', () => {
    const trip = newTrip({ x: 0, z: -120, heading: Math.PI / 2, vx: 0, vz: 0, spin: 0 });
    advance(trip, drive, FULL, [], 10);
    expect(along(trip.hull)).toBeGreaterThan(drive.topSpeed * 0.9);
    // From the player's view the way to the right of +x is towards +z.
    const before = trip.hull.z;
    advance(trip, drive, { throttle: 1, turn: 1 }, [], 3);
    expect(trip.hull.z).toBeGreaterThan(before + 1);
    advance(trip, drive, { throttle: 0, turn: 0 }, [], 25);
    expect(Math.abs(along(trip.hull))).toBeLessThan(0.05);
  });

  it('goes the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [newTrip(at(0)), newTrip(at(0))];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: 1, turn: Math.sin(Math.floor(i / 60)) };
      if (i % 2 === 0) advance(slow, drive, helm, others, 1 / 30);
      advance(fast, drive, helm, others, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.hull.z).toBeCloseTo(fast.hull.z, 6);
  });

  it('never goes through a quay, a skerry or the shore, however it is steered, and always gets away again', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`sail ${seed}`);
      // Somewhere clear in the fjord.
      let hull = at(0);
      for (let tries = 0; tries < 20; tries += 1) {
        const angle = rng.next() * Math.PI * 2;
        const far = Math.sqrt(rng.next()) * (edge(angle) - 12);
        const one = { x: Math.cos(angle) * far, z: -Math.sin(angle) * far, heading: rng.next() * 7, vx: 0, vz: 0, spin: 0 };
        if (inside(one) === 0) { hull = one; break; }
      }
      const trip = newTrip(hull);
      // Every other time the barge is right ahead.
      const ahead = { ...trip.barge, x: hull.x + Math.sin(hull.heading) * 20, z: hull.z + Math.cos(hull.heading) * 20 };
      if (seed % 2 === 0 && inside(ahead, BARGE) === 0) trip.barge = ahead;
      let helm: Helm = FULL;
      for (let i = 0; i < 24; i += 1) {
        if (i % 4 === 0) helm = { throttle: rng.pick([1, 1, 0.45, -1]), turn: rng.pick([-1, 0, 0, 1]) };
        advance(trip, drive, helm, others, 0.5);
        const deep = Math.max(inside(trip.hull), inside(trip.barge, BARGE));
        if (deep > 0.05) throw new Error(`Seed ${seed}: ${deep.toFixed(2)} m inside something at ${trip.hull.x.toFixed(1)}, ${trip.hull.z.toFixed(1)}`);
      }
      // Forwards or backwards, one of them always gets it 12 m away.
      const from = trip.hull;
      const gets = (throttle: number) => {
        const tried = { ...newTrip({ ...from }), barge: trip.barge };
        advance(tried, drive, { throttle, turn: 0 }, others, 8);
        return Math.hypot(tried.hull.x - from.x, tried.hull.z - from.z) > 12;
      };
      if (!gets(1) && !gets(-1)) throw new Error(`Seed ${seed}: stuck at ${from.x.toFixed(1)}, ${from.z.toFixed(1)}`);
    }
  }, 30_000);

  it('pushes the barge, and finds it that way', () => {
    const trip = newTrip({ x: 0, z: -120, heading: 0, vx: 0, vz: 0, spin: 0 });
    trip.barge = { ...trip.hull, z: -95 };
    expect(advance(trip, drive, FULL, [], 1).place).toBeNull();
    expect(advance(trip, drive, FULL, [], 6).place).toBe('barge');
    expect(trip.barge.z).toBeGreaterThan(-88);
  });

  it('stops without fuel, and uses exactly what is in the tank', () => {
    const trip = newTrip({ x: 0, z: -170, heading: Math.PI / 2, vx: 0, vz: 0, spin: 0 });
    // In circles, clear of everything.
    advance(trip, drive, { throttle: 1, turn: 1 }, [], 60, FIRST_TANK);
    expect(trip.burnt).toBeCloseTo(FIRST_TANK / 2, 3);
    advance(trip, drive, { throttle: 0, turn: 0 }, [], 600, FIRST_TANK);
    expect(trip.burnt).toBeCloseTo(FIRST_TANK / 2, 3);
    advance(trip, drive, { throttle: 1, turn: 1 }, [], 90, FIRST_TANK);
    expect(trip.burnt).toBe(FIRST_TANK);
    expect(Math.abs(along(trip.hull))).toBeLessThan(0.1);
  });

  it('is towed to a berth where the barge is not in the way', () => {
    const trip = newTrip({ x: 0, z: -170, heading: 0, vx: 0, vz: 0, spin: 0 });
    trip.barge = { ...at(0), x: at(0).x + 6 };
    towHome(trip, at(0));
    advance(trip, drive, { throttle: 0, turn: 0 }, others, 2);
    expect(Math.hypot(trip.hull.x - at(0).x, trip.hull.z - at(0).z)).toBeLessThan(0.1);
  });
});

it('finds a place by coming near it, and none at the berths', () => {
  expect([0, 1, 2, 3, 4].map((berth) => placeAt(at(berth).x, at(berth).z))).toEqual([null, null, null, null, null]);
  expect(placeAt(SKERRIES[0]!.x + 20, SKERRIES[0]!.z)).toBe('lighthouse');
  expect(placeAt(SKERRIES[1]!.x + 20, SKERRIES[1]!.z)).toBe('seals');
  expect(placeAt(80, -110)).toBe('wreck');
});
