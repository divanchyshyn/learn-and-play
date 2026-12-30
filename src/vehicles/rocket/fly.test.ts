import { describe, expect, it } from 'vitest';
import { landAt } from '../../three/harbour/land';
import { rockAt } from '../../driving/ground';
import { advance, groundAt, hasLanded, newTrip } from '../../driving/trip';
import type { Trip } from '../../driving/trip';
import { BALLOON, floorAt, inland, mooredAt, placeAt, pushOff, SUMMIT } from '../../driving/world';
import { createRng } from '../../maths';
import { atBerth, othersThan, outAt, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive } from './fly';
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
    expect(trip.level.y).toBeLessThanOrEqual(300);
    expect(placeAt(trip.hull.x, trip.hull.z, trip.level.y)).toBe('clouds');
  });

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
          const what = wrong(trip) ?? (Math.hypot(x - before.x, z - before.z, y - before.y) > 11 ? 'a jump' : null);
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
