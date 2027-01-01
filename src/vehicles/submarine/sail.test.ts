import { describe, expect, it } from 'vitest';
import { along } from '../../driving/floating';
import { bedAt } from '../../driving/bed';
import { advance, newTrip } from '../../driving/trip';
import { edge, placeAt, SUNK } from '../../driving/world';
import { createRng } from '../../maths';
import { atBerth, depthIn, othersThan, outAt, somewhere, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive as sub } from './sail';

const there = othersThan(2);
const STILL: Helm = { throttle: 0, turn: 0, lift: 0 };
const KEEL = sub.flies!.keel!;

describe('the submarine', () => {
  it('lies clear at its berth, with water under it', () => {
    const trip = newTrip(atBerth(2));
    expect(depthIn(trip, sub, there)).toBe(0);
    expect(bedAt(trip.hull.x, trip.hull.z) + KEEL).toBeLessThan(-6);
  });

  it('dives, holds its depth when it is let go, and floats up the last bit', () => {
    const trip = outAt(2, 0, -130, 0, Math.PI / 2);
    advance(trip, sub, { ...STILL, lift: -1 }, there, 6);
    expect(trip.level.y).toBeLessThan(-8);
    advance(trip, sub, STILL, there, 4);
    const { y } = trip.level;
    advance(trip, sub, { ...STILL, throttle: 1 }, there, 6);
    expect(trip.level.y).toBeCloseTo(y, 1);
    expect(along(trip.hull)).toBeGreaterThan(5);
    trip.level.y = -0.4;
    advance(trip, sub, STILL, there, 6);
    expect(trip.level.y).toBe(0);
  });

  it('uses power to come up, and none to lie still in the deep', () => {
    const trip = outAt(2, 0, -130, -12);
    advance(trip, sub, STILL, there, 20);
    advance(trip, sub, { ...STILL, lift: -1 }, there, 1);
    expect(trip.burnt).toBe(0);
    advance(trip, sub, { ...STILL, lift: 1 }, there, 1);
    expect(trip.burnt).toBeGreaterThan(0);
  });

  it('stays at its depth without power, whatever is asked, and can go on afterwards', () => {
    const trip = outAt(2, 0, -130, -12);
    advance(trip, sub, { throttle: 1, turn: 1, lift: 1 }, there, 60, 0);
    expect(trip.level.y).toBeCloseTo(-12, 1);
    expect(trip.power).toBeNull();
    advance(trip, sub, { ...STILL, lift: 1 }, there, 10);
    expect(trip.level.y).toBe(0);
  });

  it('goes the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [outAt(2, 0, -130, -5), outAt(2, 0, -130, -5)];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: 1, turn: Math.sin(Math.floor(i / 60)), lift: Math.cos(Math.floor(i / 90)) };
      if (i % 2 === 0) advance(slow, sub, helm, there, 1 / 30);
      advance(fast, sub, helm, there, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.level.y).toBeCloseTo(fast.level.y, 6);
  });

  it('never goes into anything or the bed, is never stuck, and can always come up', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`sub ${seed}`);
      const trip = somewhere(rng, 2, sub, there, -3, 0, 12);
      const says = (what: string) => new Error(`Seed ${seed}: ${what} at ${whereIs(trip)}`);
      let helm: Helm = STILL;
      let before = { ...trip.hull, y: trip.level.y };
      const goes = (seconds: number) => {
        for (let t = 0; t < seconds; t += 0.25) {
          advance(trip, sub, helm, there, 0.25);
          const { hull: { x, z }, level: { y } } = trip;
          if (depthIn(trip, sub, there) > 0.05) throw says('inside something');
          if (y < Math.min(0, bedAt(x, z) + KEEL) - 0.05) throw says('in the bed');
          if (y > 0) throw says('in the air');
          if (Math.hypot(x - before.x, z - before.z, y - before.y) > 4) throw says('a jump');
          before = { ...trip.hull, y };
        }
      };
      for (let i = 0; i < 6; i += 1) {
        helm = { throttle: rng.pick([1, 1, 0.45, 0, -1]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, -1, 0, 1]) };
        goes(2);
      }
      const from = { ...trip.hull };
      // Somewhere it can always get away from, forwards or back.
      let gone = 0;
      for (const throttle of [1, -1]) {
        helm = { ...STILL, throttle };
        goes(3);
        gone = Math.max(gone, Math.hypot(trip.hull.x - from.x, trip.hull.z - from.z));
      }
      if (gone < 1.5) throw says('stuck');
      helm = { ...STILL, lift: 1 };
      // It may have to wait until a boat above it has passed.
      goes(30);
      if (trip.level.y < -0.1) throw says('still under water');
    }
  }, 90_000);

  it('finds what lies on the bed, and only from down there', () => {
    for (const place of ['plane', 'chest'] as const) {
      const { x, z } = SUNK[place];
      expect(placeAt(x + 10, z)).toBeNull();
      expect(placeAt(x + 10, z, bedAt(x + 10, z) + KEEL)).toBe(place);
      // There is room to get close to it, and it lies deep.
      expect(bedAt(x, z)).toBeLessThan(-14);
      expect(Math.hypot(x, z)).toBeLessThan(edge(Math.atan2(-z, x)) - 40);
    }
  });
});
