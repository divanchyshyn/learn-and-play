import { describe, expect, it } from 'vitest';
import { createRng } from '../maths';
import { shore } from '../three/harbour/places';
import { roundsOf } from './floating';
import { COURSES, courseAt, FERRY_QUAYS, newTraffic, roundsOfVessel, sail } from './traffic';
import type { Vessel } from './traffic';
import { advance, newTrip } from './trip';
import { edge, inland, placeAt, PLACES, pushOff } from './world';
import type { Place } from './world';
import { drive as tugboat } from '../vehicles/tugboat/sail';

const [ferry] = COURSES;

describe('the traffic in the fjord', () => {
  it('keeps clear of rocks, quays and land, with room for a boat beside it', () => {
    for (const course of COURSES) {
      for (let at = 0; at < course.length; at += 4) {
        for (const { x, z, radius } of roundsOfVessel(course, at)) {
          expect(Math.hypot(x, z) + radius).toBeLessThan(shore(Math.atan2(-z, x)) - 5);
          // The edge, where the player turns, is not in the way of others.
          expect(pushOff(x, z, radius + 9, [], undefined, shore), `${course.kind} at ${at}: ${x.toFixed()}, ${z.toFixed()}`).toBeNull();
        }
      }
    }
  });

  it('keeps clear of each other', () => {
    COURSES.forEach((one, i) => COURSES.slice(i + 1).forEach((other) => {
      for (const [x, z] of one.line) for (const [toX, toZ] of other.line) expect(Math.hypot(x - toX, z - toZ)).toBeGreaterThan(one.half + other.half + 8);
    }));
  });

  it('sails the ferry from quay to quay, and out where the player can meet it', () => {
    let vessel: Vessel = newTraffic()[0]!;
    const seen = new Set<number>();
    let met = 0;
    for (let i = 0; i < 60 * 300; i += 1) {
      const before = vessel.at;
      vessel = sail(ferry!, vessel, [], 1 / 60);
      expect(Math.abs(vessel.at - before)).toBeLessThan(ferry!.speed / 60 + 1e-9);
      const { x, z } = courseAt(ferry!, vessel.at);
      FERRY_QUAYS.forEach((quay, k) => { if (Math.hypot(x - quay[0], z - quay[1]) < 1) seen.add(k); });
      if (Math.hypot(x, z) < edge(Math.atan2(-z, x))) met += 1 / 60;
    }
    expect(seen.size).toBe(2);
    expect(met).toBeGreaterThan(90);
  });

  it('stops before what lies in its way, goes back when it has waited long, and goes on when it is clear', () => {
    for (const course of COURSES) {
      let vessel: Vessel = { at: 40, speed: course.speed, way: 1, waits: 0, held: false };
      const { x, z } = courseAt(course, 100);
      const lies = [{ x, z, radius: 4 }];
      for (let i = 0; i < 60 * 60; i += 1) {
        vessel = sail(course, vessel, lies, 1 / 60);
        for (const one of roundsOfVessel(course, vessel.at)) expect(Math.hypot(one.x - x, one.z - z)).toBeGreaterThan(one.radius + 4);
        if (!course.shuttles && i === 60 * 50) expect(vessel).toMatchObject({ speed: 0, held: true });
      }
      if (course.shuttles) expect(vessel.way).toBe(-1);
      else expect(sail(course, vessel, [], 1).speed).toBeGreaterThan(0);
    }
  });

  it('turns smoothly', () => {
    for (const course of COURSES) {
      for (let at = 0; at < course.length - 1; at += 1) {
        const turned = Math.abs(courseAt(course, at + 1).heading - courseAt(course, at).heading);
        expect(Math.min(turned, Math.abs(turned - Math.PI * 2))).toBeLessThan(0.06);
      }
    }
  });
});

/** Heights where each vehicle can look for something. */
const HEIGHTS: Readonly<Record<string, readonly number[]>> = { tugboat: [0], drone: [3, 20, 44, 70, 120], seaplane: [0, 20, 44, 70], submarine: [0, -6, -12, -18], rocket: [30, 60, 100, 120, 200, 230, 14_000] };
it('has places that the vehicles can come to, and each vehicle all of its own', async () => {
  const all = new Set<Place>();
  for (const [slug, heights] of Object.entries(HEIGHTS)) {
    const { default: { drives } } = (await import(`../vehicles/${slug}/vehicle.ts`)) as { default: { drives: { places: readonly Place[] } } };
    const flies = heights.some((y) => y > 0);
    const seen = new Set<Place>(['barge']);
    for (let x = -260; x <= 320; x += 10) {
      for (let z = -460; z <= 260; z += 10) {
        for (const y of heights) {
          // Boats and what dives keep to where a boat can be.
          const inAir = flies && y > 0;
          if (slug !== 'rocket' && pushOff(x, z, 5, [], inAir ? y : undefined, inAir ? inland : undefined)) continue;
          const place = placeAt(x, z, y);
          if (place) seen.add(place);
        }
      }
    }
    // These move: they have tests of their own.
    seen.add('ferry').add('whale').add('geese');
    for (const place of drives.places) expect([...seen], `${slug} ${place}`).toContain(place);
    drives.places.forEach((place) => all.add(place));
  }
  expect([...all].sort()).toEqual([...PLACES].sort());
});

it('finds the ferry by meeting it, where it is', () => {
  const { x, z } = courseAt(ferry!, newTraffic()[0]!.at);
  const meets = (dx: number, y = 0) => {
    const trip = newTrip({ x: x + dx, z: z + 26, heading: 0, vx: 0, vz: 0, spin: 0 }, y);
    return advance(trip, tugboat, { throttle: 0, turn: 0 }, [], 0.1).place;
  };
  expect(meets(0)).toBe('ferry');
  expect(meets(-60)).not.toBe('ferry');
});

it('never sails through the player, never throws it about, and always lets it get away', () => {
  for (let seed = 0; seed < 300; seed += 1) {
    const rng = createRng(`meets ${seed}`);
    const k = seed % COURSES.length;
    const course = COURSES[k]!;
    const at = rng.next() * course.length;
    const { x, z } = courseAt(course, at);
    const [angle, far] = [rng.next() * 7, 32 + rng.next() * 25];
    const start = { x: x + Math.cos(angle) * far, z: z + Math.sin(angle) * far, vx: 0, vz: 0, spin: 0 };
    if (pushOff(start.x, start.z, 16)) continue;
    // Straight at it, more or less.
    const trip = newTrip({ ...start, heading: Math.atan2(x - start.x, z - start.z) + (rng.next() - 0.5) * 0.8 });
    trip.traffic[k] = { at, speed: course.speed, way: course.shuttles && rng.chance(0.5) ? -1 : 1, waits: 0, held: false };
    const says = (what: string) => new Error(`Seed ${seed}, ${course.kind}: ${what} at ${trip.hull.x.toFixed(1)}, ${trip.hull.z.toFixed(1)}`);
    let helm = { throttle: 1, turn: 0 };
    const goes = (steps: number) => {
      for (let i = 0; i < steps; i += 1) {
        const before = trip.hull;
        advance(trip, tugboat, helm, [], 0.1);
        // Close to the shore the edge of the fjord moves it too, and where that bends it is further.
        const inOpen = Math.hypot(before.x, before.z) < edge(Math.atan2(-before.z, before.x)) - 30;
        if (inOpen && Math.hypot(trip.hull.x - before.x, trip.hull.z - before.z) > 1.5) throw says('thrown');
        const deep = Math.max(...roundsOf(trip.hull, tugboat.shape).flatMap((own) => roundsOfVessel(course, trip.traffic[k]!.at).map((one) => one.radius + own.radius - Math.hypot(own.x - one.x, own.z - one.z))));
        if (deep > 0.35) throw says(`${deep.toFixed(2)} m inside`);
      }
    };
    for (let i = 0; i < 5; i += 1) {
      helm = { throttle: rng.pick([1, 1, 0.45, 0, -1]), turn: rng.pick([-1, 0, 0, 1]) };
      goes(40);
    }
    const from = trip.hull;
    let gone = 0;
    for (const throttle of [-1, 1]) {
      helm = { throttle, turn: 0 };
      goes(80);
      gone = Math.max(gone, Math.hypot(trip.hull.x - from.x, trip.hull.z - from.z));
    }
    if (gone < 8) throw says('stuck');
  }
}, 60_000);
