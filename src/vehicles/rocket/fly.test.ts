import { describe, expect, it } from 'vitest';
import { landAt } from '../../three/harbour/land';
import { rockAt } from '../../driving/ground';
import { advance, groundAt, hasLanded, newTrip } from '../../driving/trip';
import type { Trip } from '../../driving/trip';
import { kmAt } from '../../driving/heights';
import { BALLOON, floorAt, inland, mooredAt, ORBIT, placeAt, pushOff, SPACE, SUMMIT } from '../../driving/world';
import { createRng } from '../../maths';
import { FIRST_TANK, TANK } from '../../progress/pay';
import { atBerth, othersThan, outAt, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive, glows } from './fly';
import { DECK } from './parts';

const HOME = 4;
const there = [...othersThan(HOME), { ...mooredAt(HOME, 6), top: DECK }];
const NOTHING: Helm = { throttle: 0, turn: 0, lift: 0 };
const BURN: Helm = { ...NOTHING, lift: 1 };
const berth = atBerth(HOME);
const { radius } = drive.shape.fenders[0]!;
const fromPad = ({ hull }: Trip, pad: { x: number; z: number }): number => Math.hypot(hull.x - pad.x, hull.z - pad.z);

/** What is wrong with where it is, if anything. */
function wrong(trip: Trip): string | null {
  const { hull: { x, z }, level: { y } } = trip;
  const push = pushOff(x, z, radius, there, y, inland);
  if (push && Math.hypot(push.x, push.z) > 0.05) return 'inside a wall';
  if (y < Math.max(landAt(x, z), rockAt(x, z), floorAt(x, z, y, radius, there)) - 0.05) return 'under the ground';
  if (Math.hypot(x - BALLOON.x, z - BALLOON.z) < BALLOON.radius + radius - 0.05 && y < BALLOON.y + BALLOON.tall - 1) return 'in the balloon';
  // Low only above a pad.
  if (y < groundAt(x, z, radius, there) + 3 && fromPad(trip, berth) > 2 && fromPad(trip, SUMMIT) > 2) return 'close to something';
  return null;
}

describe('the rocket', () => {
  it('stands at its berth, and uses nothing there', () => {
    const trip = newTrip(berth, DECK);
    advance(trip, drive, NOTHING, there, 10);
    expect(wrong(trip)).toBeNull();
    expect(trip.level.y).toBeCloseTo(DECK, 5);
    expect(trip.power).toBeNull();
    expect(trip.burnt).toBe(0);
  });

  it('coasts on when nobody burns, falls for free, and brakes before it lands where it came from', () => {
    const trip = newTrip(berth, DECK);
    advance(trip, drive, BURN, there, 6);
    const { y } = trip.level;
    expect(y).toBeGreaterThan(90);
    const { burnt } = trip;
    advance(trip, drive, NOTHING, there, 1.5);
    expect(trip.level.y).toBeGreaterThan(y + 20);
    expect(trip.power).toBe(0);
    let fastest = 0;
    let last = 0;
    for (let i = 0; i < 40 * 60 && !hasLanded(trip); i += 1) {
      last = trip.level.vy;
      fastest = Math.min(fastest, last);
      advance(trip, drive, NOTHING, there, 1 / 60);
    }
    expect(hasLanded(trip)).toBe(true);
    expect(fastest).toBeLessThan(-12);
    expect(last).toBeGreaterThan(-1.5);
    expect(fromPad(trip, berth)).toBeLessThan(0.6);
    expect(trip.burnt).toBe(burnt);
  });

  it('gets above the clouds on less than the first tank', () => {
    const trip = newTrip(berth, DECK);
    advance(trip, drive, BURN, there, 40, 4000);
    expect(placeAt(trip.hull.x, trip.hull.z, trip.level.y)).toBe('clouds');
  });

  /** Straight up on so much fuel, with the lever held for `on` seconds and let go for `off`, until it is in space or falls. */
  const upOn = (fuel: number, on = 1, off = 0): Trip => {
    const trip = newTrip(berth, DECK);
    for (let i = 0; i < 60 * 240; i += 1) {
      advance(trip, drive, trip.time % (on + off) < on ? BURN : NOTHING, there, 1 / 60, fuel);
      if (trip.level.y >= SPACE || (trip.burnt >= fuel && trip.level.vy < 0)) break;
    }
    return trip;
  };
  const isUp = (trip: Trip): boolean => placeAt(trip.hull.x, trip.hull.z, trip.level.y) === 'space';

  it('needs nearly a full tank to get to space', () => {
    expect(isUp(upOn(FIRST_TANK))).toBe(false);
    expect(isUp(upOn(24_000))).toBe(false);
    expect(isUp(upOn(26_000))).toBe(true);
    const held = upOn(TANK);
    expect(isUp(held)).toBe(true);
    expect(held.burnt).toBeLessThan(28_000);
    expect(held.time).toBeGreaterThan(75);
    expect(held.time).toBeLessThan(110);
  });

  it.each([[1, 1], [3, 1], [10, 1], [30, 2], [0.5, 0.05]])('saves nothing by burning %d s and resting %d s', (on, off) => {
    expect(isUp(upOn(24_000, on, off))).toBe(false);
  });

  const km = (trip: Trip): number => kmAt(trip.level.y, SPACE, DECK);
  const DOWN: Helm = { ...NOTHING, lift: -1 };

  it('coasts up to the space station, and stays there for free until the lever is pulled down', () => {
    const trip = upOn(TANK);
    const { burnt, time } = trip;
    while (km(trip) < 400 && trip.time < time + 60) advance(trip, drive, NOTHING, there, 0.25);
    expect(trip.time - time).toBeGreaterThan(12);
    expect(trip.time - time).toBeLessThan(40);
    advance(trip, drive, { ...NOTHING, turn: 1 }, there, 20);
    expect(trip.power).toBe(0);
    advance(trip, drive, NOTHING, there, 600);
    expect(km(trip)).toBeGreaterThan(400);
    expect(km(trip)).toBeLessThan(405);
    // Touched by mistake, it floats back.
    advance(trip, drive, DOWN, there, 0.5);
    advance(trip, drive, NOTHING, there, 60);
    expect(km(trip)).toBeGreaterThan(400);

    advance(trip, drive, DOWN, there, 3);
    const left = trip.time;
    let hottest = 0;
    while (!hasLanded(trip) && trip.time < left + 300) {
      advance(trip, drive, NOTHING, there, 0.25);
      hottest = Math.max(hottest, glows(trip.level));
      expect(wrong(trip)).toBeNull();
      if (trip.level.y < 200) expect(trip.level.vy).toBeGreaterThan(-45);
    }
    expect(hottest).toBe(1);
    expect(glows(trip.level)).toBe(0);
    expect(hasLanded(trip)).toBe(true);
    expect(fromPad(trip, berth)).toBeLessThan(0.6);
    expect(trip.burnt).toBe(burnt);
  });

  it('shows a height that neither jumps nor stands still between 90 km and the station, up or down', () => {
    const trip = newTrip(berth, DECK);
    let [before, speed] = [0, 0];
    const follow = (helm: Helm, until: () => boolean) => {
      const begins = trip.time;
      while (!until() && trip.time < begins + 200) {
        advance(trip, drive, helm, there, 0.5);
        const now = (km(trip) - before) * 2;
        before = km(trip);
        // In km a second, and never much more or less than half a second ago.
        if (before > 90) expect(Math.abs(now - speed)).toBeLessThan(5);
        if (before > 90 && before < 380 && trip.time > begins + 8) expect(Math.abs(now)).toBeGreaterThan(1);
        expect(Math.abs(now)).toBeLessThan(40);
        speed = now;
      }
      expect(until()).toBe(true);
    };
    follow(BURN, () => trip.level.y >= SPACE);
    follow(NOTHING, () => km(trip) >= 400);
    follow(DOWN, () => km(trip) < 90);
  });

  it.each([['up', BURN], ['forwards', { ...NOTHING, throttle: 1 }]])('can use the rest of the tank at the station to go %s, stays there, and still comes home', (_, helm) => {
    const trip = upOn(TANK);
    const { burnt } = trip;
    // The engine has nothing to do on the way, so that the rest is saved for later.
    advance(trip, drive, BURN, there, 10, TANK);
    expect(trip.burnt).toBe(burnt);
    advance(trip, drive, NOTHING, there, 40, TANK);
    const { y } = trip.level;
    const { x, z } = trip.hull;
    advance(trip, drive, helm, there, 5, TANK);
    expect(trip.power).toBe(1);
    expect(Math.hypot(trip.hull.x - x, trip.hull.z - z, trip.level.y - y)).toBeGreaterThan(60);
    const { bump } = advance(trip, drive, helm, there, 60, TANK);
    expect(bump).toBe(0);
    expect(trip.burnt).toBe(TANK);
    advance(trip, drive, NOTHING, there, 60, TANK);
    expect(trip.level.y).toBeGreaterThan(SPACE + ORBIT);
    expect(trip.level.vy).toBeCloseTo(0, 3);
    advance(trip, drive, DOWN, there, 3, TANK);
    advance(trip, drive, NOTHING, there, 260, TANK);
    expect(hasLanded(trip)).toBe(true);
  });

  it('can be steered in space with an empty tank too', () => {
    const trip = upOn(25_500);
    const { burnt, hull: { heading } } = trip;
    advance(trip, drive, { ...NOTHING, turn: 1 }, there, 20, burnt);
    expect(trip.level.y).toBeGreaterThan(SPACE);
    expect(Math.abs(trip.hull.heading - heading)).toBeGreaterThan(1);
    expect(trip.burnt).toBe(burnt);
  });

  it('lands softly from every height, whatever the lever and the throttle do on the way', () => {
    for (let seed = 0; seed < 150; seed += 1) {
      const rng = createRng(`high ${seed}`);
      const trip = outAt(HOME, rng.int(-150, 150), rng.int(-250, 150), rng.int(250, SPACE + ORBIT + 900), rng.next() * 7);
      // It never falls fast low down.
      trip.level.vy = rng.int(trip.level.y > 3000 ? -200 : -20, 250);
      for (let i = 0; i < 4; i += 1) {
        for (let t = 0, helm = { throttle: rng.pick([0, 0, 0.45, 1, -1]), turn: rng.pick([-1, 0, 1]), lift: rng.pick([-1, -1, 0, 1]) }; t < 8; t += 0.25) {
          advance(trip, drive, helm, there, 0.25);
          if (wrong(trip)) throw new Error(`Seed ${seed}: ${wrong(trip)} at ${whereIs(trip)}`);
        }
      }
      // It stays in space until it is asked to come down.
      for (let t = 0; trip.level.y >= SPACE && t < 60; t += 0.25) advance(trip, drive, DOWN, there, 0.25, 0);
      let last = 0;
      for (let i = 0; i < 60 * 260 && !hasLanded(trip); i += 1) {
        last = trip.level.vy;
        advance(trip, drive, NOTHING, there, 1 / 60, 0);
      }
      if (!hasLanded(trip)) throw new Error(`Seed ${seed}: still in the air at ${whereIs(trip)}`);
      if (last < -1.5) throw new Error(`Seed ${seed}: landed at ${last} m/s`);
      if (Math.min(fromPad(trip, berth), fromPad(trip, SUMMIT)) > 0.8) throw new Error(`Seed ${seed}: beside the pad at ${whereIs(trip)}`);
    }
  }, 90_000);

  it('flies to the mountain top, lands on the pad there, and takes off again', () => {
    const trip = newTrip({ ...berth, heading: Math.atan2(SUMMIT.x - berth.x, SUMMIT.z - berth.z) }, DECK);
    advance(trip, drive, BURN, there, 6);
    for (let i = 0; i < 60 * 20 && fromPad(trip, SUMMIT) > 60; i += 1) advance(trip, drive, { ...NOTHING, throttle: 1 }, there, 1 / 60);
    expect(trip.burnt).toBeLessThan(3000);
    advance(trip, drive, NOTHING, there, 40);
    expect(hasLanded(trip)).toBe(true);
    expect(trip.level.y).toBeCloseTo(SUMMIT.top, 3);
    expect(fromPad(trip, SUMMIT)).toBeLessThan(0.6);
    expect(placeAt(trip.hull.x, trip.hull.z, trip.level.y)).toBe('summit');
    advance(trip, drive, { ...NOTHING, throttle: 1 }, there, 6);
    expect(trip.level.y).toBeGreaterThan(SUMMIT.top + 10);
    expect(wrong(trip)).toBeNull();
  });

  it('goes the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [outAt(HOME, 0, -130, 60), outAt(HOME, 0, -130, 60)];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: Math.floor(i / 200) % 2, turn: Math.sin(Math.floor(i / 60)), lift: Math.round(Math.cos(Math.floor(i / 90))) };
      if (i % 2 === 0) advance(slow, drive, helm, there, 1 / 30);
      advance(fast, drive, helm, there, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.level.y).toBeCloseTo(fast.level.y, 6);
  });

  it.each([0, 500])('never touches anything, and lands on a pad by itself when the tank is empty (from seed %i)', (first) => {
    for (let seed = first; seed < first + 500; seed += 1) {
      const rng = createRng(`rocket ${seed}`);
      const trip = newTrip({ ...berth, heading: rng.next() * 7 }, DECK);
      let before = { ...trip.hull, y: trip.level.y };
      const goes = (helm: Helm, seconds: number, fuel?: number) => {
        for (let t = 0; t < seconds; t += 0.25) {
          advance(trip, drive, helm, there, 0.25, fuel);
          const { hull: { x, z }, level: { y } } = trip;
          const what = wrong(trip) ?? (Math.hypot(x - before.x, z - before.z, y - before.y) > Math.max(11, (Math.abs(trip.level.vy) + 30) * 0.25) ? 'a jump' : null);
          if (what) throw new Error(`Seed ${seed}: ${what} at ${whereIs(trip)}`);
          before = { ...trip.hull, y };
          if (fuel === 0 && hasLanded(trip)) return;
        }
      };
      for (let i = 0; i < 7; i += 1) goes({ throttle: rng.pick([1, 1, 0.45, 0, -1]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, 0, 0, 1]) }, 1 + rng.next() * 6);
      goes(NOTHING, 75, 0);
      if (!hasLanded(trip)) throw new Error(`Seed ${seed}: still in the air at ${whereIs(trip)}`);
      if (Math.min(fromPad(trip, berth), fromPad(trip, SUMMIT)) > 0.8) throw new Error(`Seed ${seed}: beside the pad at ${whereIs(trip)}`);
    }
  }, 90_000);
});
