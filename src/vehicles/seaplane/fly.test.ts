import { describe, expect, it } from 'vitest';
import { along } from '../../driving/floating';
import { advance, newTrip } from '../../driving/trip';
import type { Trip } from '../../driving/trip';
import { BALLOON, edge, inland, placeAt, waterAt } from '../../driving/world';
import { createRng } from '../../maths';
import { landAt } from '../../three/harbour/land';
import { byDam, inLake, LAKE } from '../../three/harbour/places';
import { builtAt } from '../../three/shore/sites';
import { atBerth, depthIn, othersThan, outAt, somewhere, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive as plane, LIFTS_OFF } from './fly';

const there = othersThan(3);
const STILL: Helm = { throttle: 0, turn: 0, lift: 0 };

const isUp = ({ hull: { x, z }, level: { y } }: Trip): boolean => y - waterAt(x, z) > 0.1;

describe('the seaplane', () => {
  it('lies clear at its berth', () => {
    expect(depthIn(newTrip(atBerth(3)), plane, there)).toBe(0);
  });

  it('is a boat until it is fast, takes off when the lever is lifted, and then holds its height', () => {
    const trip = outAt(3, -140, 0, 0, Math.PI);
    advance(trip, plane, { ...STILL, throttle: 0.45, lift: 1 }, there, 8);
    expect(trip.level.y).toBeLessThan(0.1);
    expect(along(trip.hull)).toBeLessThan(LIFTS_OFF);
    const run = outAt(3, -100, 40, 0, Math.PI);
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
    const trip = outAt(3, -60, -110, 30, Math.PI / 2);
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
    const [fast, slow] = [outAt(3, 0, -120, 20), outAt(3, 0, -120, 20)];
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
      const trip = somewhere(rng, 3, plane, there, 0, seed % 3 === 0 ? 0 : 80, 62);
      // Every other time it begins high over the mountains.
      if (seed % 2 === 1) Object.assign(trip, somewhere(rng, 3, plane, there, 185, 198, -260));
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
          const water = waterAt(x, z);
          const top = Math.max(landAt(x, z), builtAt(x, z, 6.6));
          if (water > 0) {
            if (y < water) throw says('under the lake');
          } else if (y > 1 && top > 0 && y < top + 3) throw says(`only ${(y - top).toFixed(1)} m above land or roofs`);
          if (y < water + 1 && water === 0 && out > edge(Math.atan2(-z, x))) throw says('down on land');
        }
      };
      for (let i = 0; i < 6; i += 1) {
        helm = { throttle: rng.pick([1, 1, 0.45, 0]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, 0, 1, 1]) };
        goes(2);
      }
      // Most of them with the nose down, which is sooner over.
      helm = seed % 5 === 0 ? STILL : { ...STILL, lift: -1 };
      for (let i = 0; i < 45 && isUp(trip); i += 1) goes(4, 0);
      if (isUp(trip)) throw says('still in the air');
    }
  }, 90_000);

  it('flies in over the town and the mountains without being turned back, and home again', () => {
    const [angle, up] = [(46 * Math.PI) / 180, { ...STILL, throttle: 1 }];
    const trip = outAt(3, Math.cos(angle) * 160, -Math.sin(angle) * 160, 30, Math.atan2(Math.cos(angle), -Math.sin(angle)));
    let high = 0;
    for (let i = 0; i < 80 && Math.hypot(trip.hull.x, trip.hull.z) < edge(angle) + 230; i += 1) {
      advance(trip, plane, up, there, 0.25);
      high = Math.max(high, trip.level.y);
    }
    expect(Math.hypot(trip.hull.x, trip.hull.z)).toBeGreaterThan(edge(angle) + 230);
    expect(high).toBeGreaterThan(50);
  });

  it('comes in over the dam, lands on the lake in the mountains, and takes off again over the waterfall', () => {
    const [from, into] = [byDam(-170, 0), Math.atan2(LAKE.way[0], LAKE.way[1])];
    const trip = outAt(3, from.x, from.z, 72, into);
    Object.assign(trip.hull, { vx: Math.sin(into) * 16, vz: Math.cos(into) * 16 });
    for (let i = 0; i < 60 && isUp(trip); i += 1) advance(trip, plane, { ...STILL, lift: inLake(trip.hull.x, trip.hull.z) > 0 ? -1 : 0 }, there, 0.5);
    expect(isUp(trip)).toBe(false);
    expect(trip.level.y).toBeCloseTo(LAKE.level, 1);
    advance(trip, plane, STILL, there, 15);
    expect(trip.level.y).toBeCloseTo(LAKE.level, 1);
    expect(placeAt(trip.hull.x, trip.hull.z, trip.level.y)).toBe('lake');
    Object.assign(trip.hull, { ...byDam(120, 0), heading: into + Math.PI, vx: 0, vz: 0, spin: 0 });
    advance(trip, plane, { ...STILL, throttle: 1, lift: 1 }, there, 12);
    expect(trip.level.y).toBeGreaterThan(LAKE.level + 15);
    expect(inLake(trip.hull.x, trip.hull.z)).toBeLessThan(0);
  });

  it.each([0, 250, 500, 750])('never gets stuck on the lake or flies into its banks, from seed %i', (first) => {
    let landed = 0;
    for (let seed = first; seed < first + 250; seed += 1) {
      const rng = createRng(`lake ${seed}`);
      let at = byDam(0, 0);
      while (inLake(at.x, at.z) < 7) at = byDam(rng.next() * 160, (rng.next() - 0.5) * 130);
      const afloat = seed % 2 === 0;
      const heading = rng.next() * 7;
      const trip = outAt(3, at.x, at.z, afloat ? LAKE.level : 74 + rng.next() * 30, heading);
      if (!afloat) Object.assign(trip.hull, { vx: Math.sin(heading) * 16, vz: Math.cos(heading) * 16 });
      const says = (what: string) => new Error(`Seed ${seed}: ${what} at ${whereIs(trip)}`);
      const goes = (helm: Helm, seconds: number, fuel?: number) => {
        for (let t = 0; t < seconds; t += 0.25) {
          advance(trip, plane, helm, there, 0.25, fuel);
          const { hull: { x, z }, level: { y } } = trip;
          const inside = inLake(x, z);
          if (inside > 0) {
            if (y < LAKE.level) throw says('under the lake');
            if (y < LAKE.level + 0.9 && inside < 6.5) throw says('in the bank');
          } else {
            const top = Math.max(landAt(x, z), builtAt(x, z, 6.6));
            if (top > 0 && y < top + 3) throw says(`only ${(y - top).toFixed(1)} m above land`);
          }
        }
      };
      for (let i = 0; i < 6; i += 1) goes({ throttle: rng.pick([1, 1, 0.45, 0, -1]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, -1, 0, 1]) }, 2);
      landed += Number(!isUp(trip));
      // Whoever wants to get away from there can: to one end of the lake, and then along it.
      let [end, other] = [byDam(135, 0), byDam(18, 0)];
      for (let i = 0; i < 480 && trip.level.y < LAKE.level + 15; i += 1) {
        if (Math.hypot(end.x - trip.hull.x, end.z - trip.hull.z) < 24) [end, other] = [other, end];
        const off = Math.atan2(end.x - trip.hull.x, end.z - trip.hull.z) - trip.hull.heading;
        goes({ throttle: Math.cos(off) > 0.5 ? 1 : 0.45, turn: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2)), lift: 1 }, 0.25);
      }
      if (trip.level.y < LAKE.level + 15) throw says('it never got up again');
    }
    expect(landed).toBeGreaterThan(100);
  }, 90_000);

  it('finds the balloon from the air only', () => {
    expect(placeAt(BALLOON.x + 20, BALLOON.z)).toBeNull();
    expect(placeAt(BALLOON.x + 20, BALLOON.z, BALLOON.y)).toBe('balloon');
  });
});
