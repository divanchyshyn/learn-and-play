import { describe, expect, it } from 'vitest';
import { createRng } from '../maths';
import { moored } from '../three/harbour/places';
import type { Drive, Helm } from '../vehicles/contract';
import { drive as drone } from '../vehicles/drone/fly';
import { DECK } from '../vehicles/drone/parts';
import { along } from './floating';
import type { Hull } from './floating';
import { rockAt } from './ground';
import { advance, hasLanded, newTrip } from './trip';
import type { Trip } from './trip';
import { edge, floorAt, mooredAt, ON_SLIP, placeAt, pushOff, SKERRIES, STACK } from './world';

const at = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};
const over = (x: number, z: number, y: number, heading = 0): Trip => {
  const trip = newTrip({ x, z, heading, vx: 0, vz: 0, spin: 0 }, y);
  return { ...trip, home: at(1) };
};
const there = [...[0, 2, 3, 4].map((berth) => mooredAt(berth, 11)), ON_SLIP, { ...mooredAt(1, 6), top: DECK }];
const STILL: Helm = { throttle: 0, turn: 0, lift: 0 };

/** Metres it is inside a wall, or under the ground. */
function inside({ hull, level: { y } }: Trip, { shape }: Drive): number {
  const { radius } = shape.fenders[0]!;
  const push = pushOff(hull.x, hull.z, radius, there, y);
  return Math.max(push ? Math.hypot(push.x, push.z) : 0, Math.max(rockAt(hull.x, hull.z), floorAt(hull.x, hull.z, y, radius, there)) - y);
}

describe('the drone', () => {
  it('stands on its float until it is asked to rise, and then holds its height', () => {
    const trip = newTrip(at(1), DECK);
    advance(trip, drone, STILL, there, 2);
    expect(trip.level.y).toBe(DECK);
    expect(trip.power).toBeNull();
    advance(trip, drone, { ...STILL, lift: 1 }, there, 3);
    advance(trip, drone, STILL, there, 2);
    const { y } = trip.level;
    expect(y).toBeGreaterThan(12);
    const used = trip.burnt;
    advance(trip, drone, STILL, there, 20);
    expect(trip.level.y).toBeCloseTo(y, 1);
    // Hovering is free.
    expect(trip.burnt).toBe(used);
    expect(trip.power).toBe(0);
  });

  it('lifts itself off when it is told to go, turns the way it is steered, and stops by itself', () => {
    const trip = newTrip(at(1), DECK);
    advance(trip, drone, { ...STILL, throttle: 1 }, there, 3);
    expect(trip.level.y).toBeGreaterThan(DECK + 1);
    const flying = over(0, -140, 20, Math.PI / 2);
    advance(flying, drone, { ...STILL, throttle: 1 }, there, 6);
    expect(along(flying.hull)).toBeGreaterThan(drone.topSpeed * 0.9);
    const before = flying.hull.z;
    advance(flying, drone, { throttle: 1, turn: 1 }, there, 2);
    expect(flying.hull.z).toBeGreaterThan(before + 1);
    advance(flying, drone, STILL, there, 8);
    expect(Math.hypot(flying.hull.vx, flying.hull.vz)).toBeLessThan(0.1);
  });

  it('lands on roofs, rocks and the quay, and never on the sea', () => {
    const lands = (x: number, z: number): number => {
      const trip = over(x, z, 50);
      advance(trip, drone, { ...STILL, lift: -1 }, there, 25);
      expect(hasLanded(trip)).toBe(true);
      return trip.level.y;
    };
    expect(lands(29, -3)).toBeCloseTo(10.4, 1);
    expect(lands(STACK.x, STACK.z)).toBeCloseTo(STACK.top, 1);
    expect(lands(SKERRIES[1]!.x, SKERRIES[1]!.z)).toBeGreaterThan(1);
    expect(lands(60, 60)).toBeCloseTo(2, 1);
    expect(lands(0, -140)).toBeCloseTo(1.2, 1);
  });

  it('flies the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [newTrip(at(1), DECK), newTrip(at(1), DECK)];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: 1, turn: Math.sin(Math.floor(i / 60)), lift: Math.cos(Math.floor(i / 90)) };
      if (i % 2 === 0) advance(slow, drone, helm, there, 1 / 30);
      advance(fast, drone, helm, there, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.level.y).toBeCloseTo(fast.level.y, 6);
  });

  it('never flies into anything, however it is steered, and always gets home by itself', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`fly ${seed}`);
      let trip = newTrip(at(1), DECK);
      for (let tries = 0; tries < 20; tries += 1) {
        const angle = rng.next() * Math.PI * 2;
        const far = Math.sqrt(rng.next()) * (edge(angle) - 6);
        const one = over(Math.cos(angle) * far, -Math.sin(angle) * far, 1.2 + rng.next() * 50, rng.next() * 7);
        if (inside(one, drone) <= 0) { trip = one; break; }
      }
      const says = (what: string) => new Error(`Seed ${seed}: ${what} at ${[trip.hull.x, trip.level.y, trip.hull.z].map((v) => v.toFixed(1)).join(', ')}`);
      let helm: Helm = STILL;
      for (let i = 0; i < 30; i += 1) {
        if (i % 3 === 0) helm = { throttle: rng.pick([1, 1, 0.45, -1, 0]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, -1, 0, 1]) };
        advance(trip, drone, helm, there, 0.4);
        const deep = inside(trip, drone);
        if (deep > 0.05) throw says(`${deep.toFixed(2)} m inside something`);
      }
      const { hull, level } = trip;
      advance(trip, drone, { ...STILL, lift: 1 }, there, 3);
      if (trip.level.y < Math.min(50, level.y + 5)) throw says(`stuck under something from ${hull.x} ${hull.z}`);
      // The battery is empty.
      for (let i = 0; i < 45 && !(hasLanded(trip) && Math.hypot(trip.hull.x - trip.home.x, trip.hull.z - trip.home.z) < 1.5); i += 1) {
        advance(trip, drone, { ...STILL, throttle: 1 }, there, 2, 0);
        if (inside(trip, drone) > 0.05) throw says('the autopilot is inside something');
      }
      if (Math.hypot(trip.hull.x - trip.home.x, trip.hull.z - trip.home.z) > 1.5 || Math.abs(trip.level.y - DECK) > 0.1) throw says('not home');
    }
  }, 60_000);

  it('finds the nest from above, and not from the sea', () => {
    expect(placeAt(STACK.x + 12, STACK.z)).toBeNull();
    expect(placeAt(STACK.x + 12, STACK.z, STACK.top)).toBe('nest');
    // From high up, a place on the sea is not seen.
    expect(placeAt(SKERRIES[1]!.x, SKERRIES[1]!.z, 50)).toBeNull();
  });
});
