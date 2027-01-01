import { describe, expect, it } from 'vitest';
import { along } from '../../driving/floating';
import { advance, newTrip } from '../../driving/trip';
import { BALLOON, edge, inland, placeAt } from '../../driving/world';
import { createRng } from '../../maths';
import { landAt } from '../../three/harbour/land';
import { builtAt } from '../../three/shore/sites';
import { atBerth, depthIn, othersThan, outAt, somewhere, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive as plane, LIFTS_OFF } from './fly';

const there = othersThan(2);
const STILL: Helm = { throttle: 0, turn: 0, lift: 0 };

describe('the seaplane', () => {
  it('lies clear at its berth', () => {
    expect(depthIn(newTrip(atBerth(2)), plane, there)).toBe(0);
  });

  it('is a boat until it is fast, takes off when the lever is lifted, and then holds its height', () => {
    const trip = outAt(2, -140, 0, 0, Math.PI);
    advance(trip, plane, { ...STILL, throttle: 0.45, lift: 1 }, there, 8);
    expect(trip.level.y).toBeLessThan(0.1);
    expect(along(trip.hull)).toBeLessThan(LIFTS_OFF);
    const run = outAt(2, -100, 40, 0, Math.PI);
    advance(run, plane, { ...STILL, throttle: 1 }, there, 6);
    expect(run.level.y).toBeLessThan(0.1);
    advance(run, plane, { ...STILL, throttle: 1, lift: 1 }, there, 4);
    expect(run.level.y).toBeGreaterThan(8);
    advance(run, plane, { ...STILL, throttle: 1, turn: 1 }, there, 2);
    const { y } = run.level;
    advance(run, plane, { ...STILL, throttle: 1, turn: 1 }, there, 6);
    expect(Math.abs(run.level.y - y)).toBeLessThan(1);
    expect(along(run.hull)).toBeGreaterThan(18);
  });

  it('glides for free, and comes down softly on the water', () => {
    const trip = outAt(2, -60, -110, 30, Math.PI / 2);
    let falls = 0;
    for (let i = 0; i < 80; i += 1) {
      const { y } = trip.level;
      advance(trip, plane, { ...STILL, turn: 1 }, there, 0.5);
      if (y > 0.3 && trip.level.y < 0.3) falls = (y - trip.level.y) / 0.5;
    }
    expect(trip.burnt).toBe(0);
    expect(trip.level.y).toBeLessThan(0.1);
    expect(falls).toBeLessThan(1.3);
    expect(Math.abs(along(trip.hull))).toBeLessThan(1);
  });

  it('flies the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [outAt(2, 0, -120, 20), outAt(2, 0, -120, 20)];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: 1, turn: Math.sin(Math.floor(i / 60)), lift: Math.cos(Math.floor(i / 90)) };
      if (i % 2 === 0) advance(slow, plane, helm, there, 1 / 30);
      advance(fast, plane, helm, there, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.level.y).toBeCloseTo(fast.level.y, 6);
  });

  it.each([0, 250, 500, 750])('never flies into anything, turns back at the end of the map, and always gets down without petrol, from seed %i', (first) => {
    for (let seed = first; seed < first + 250; seed += 1) {
      const rng = createRng(`plane ${seed}`);
      const trip = somewhere(rng, 2, plane, there, 0, seed % 3 === 0 ? 0 : 80, 62);
      // Every other time it begins high over the mountains.
      if (seed % 2 === 1) Object.assign(trip, somewhere(rng, 2, plane, there, 185, 198, -260));
      if (trip.level.y > 1) Object.assign(trip.hull, { vx: Math.sin(trip.hull.heading) * 17, vz: Math.cos(trip.hull.heading) * 17 });
      const says = (what: string) => new Error(`Seed ${seed}: ${what} at ${whereIs(trip)}`);
      let helm: Helm = STILL;
      let before = { ...trip.hull, y: trip.level.y };
      const goes = (seconds: number, fuel?: number) => {
        for (let t = 0; t < seconds; t += 0.25) {
          advance(trip, plane, helm, there, 0.25, fuel);
          const deep = depthIn(trip, plane, there);
          if (deep > 0.05) throw says(`${deep.toFixed(2)} m inside something`);
          const { hull: { x, z }, level: { y } } = trip;
          if (Math.hypot(x - before.x, z - before.z, y - before.y) > 10) throw says('a jump');
          before = { ...trip.hull, y };
          const out = Math.hypot(x, z);
          if (out > inland(Math.atan2(-z, x)) - 6.7) throw says('at the end of the map');
          const top = Math.max(landAt(x, z), builtAt(x, z, 6.6));
          if (y > 1 && top > 0 && y < top + 3) throw says(`only ${(y - top).toFixed(1)} m above land or roofs`);
          if (y < 1 && out > edge(Math.atan2(-z, x))) throw says('down on land');
        }
      };
      for (let i = 0; i < 6; i += 1) {
        helm = { throttle: rng.pick([1, 1, 0.45, 0]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, 0, 1, 1]) };
        goes(2);
      }
      // Most of them with the nose down, which is sooner over.
      helm = seed % 5 === 0 ? STILL : { ...STILL, lift: -1 };
      for (let i = 0; i < 45 && trip.level.y > 0.1; i += 1) goes(4, 0);
      if (trip.level.y > 0.1) throw says('still in the air');
    }
  }, 90_000);

  it('flies in over the town and the mountains without being turned back, and home again', () => {
    const [angle, up] = [(46 * Math.PI) / 180, { ...STILL, throttle: 1 }];
    const trip = outAt(2, Math.cos(angle) * 160, -Math.sin(angle) * 160, 30, Math.atan2(Math.cos(angle), -Math.sin(angle)));
    let high = 0;
    for (let i = 0; i < 80 && Math.hypot(trip.hull.x, trip.hull.z) < edge(angle) + 230; i += 1) {
      advance(trip, plane, up, there, 0.25);
      high = Math.max(high, trip.level.y);
    }
    expect(Math.hypot(trip.hull.x, trip.hull.z)).toBeGreaterThan(edge(angle) + 230);
    expect(high).toBeGreaterThan(50);
  });

  it('finds the balloon from the air only', () => {
    expect(placeAt(BALLOON.x + 20, BALLOON.z)).toBeNull();
    expect(placeAt(BALLOON.x + 20, BALLOON.z, BALLOON.y)).toBe('balloon');
  });
});
