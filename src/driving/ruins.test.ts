import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { createRng } from '../maths';
import { depthIn, outAt } from '../test/trips';
import { drive as sub } from '../vehicles/submarine/sail';
import { bedAt } from './bed';
import { fortress } from './fortress';
import { FORT } from './ruins';
import { ship } from './ship';
import { advance, newTrip } from './trip';
import type { Trip } from './trip';
import { edge, placeAt, pushOff, SUNK } from './world';
import { isByWhale, whaleAt } from './whale';

const KEEL = sub.flies!.keel!;
type Site = 'fortress' | 'ship';
/** A place in the directions of a site, in the fjord. */
const at = (site: Site, x: number, z: number) => {
  const { heading, ...middle } = SUNK[site];
  return { x: middle.x + x * Math.cos(heading) + z * Math.sin(heading), z: middle.z - x * Math.sin(heading) + z * Math.cos(heading) };
};
/** The submarine beside a site, so many metres above the bed there, turned `face` from its directions. */
const by = (site: Site, x: number, z: number, high: number, face = 0) => {
  const place = at(site, x, z);
  return outAt(3, place.x, place.z, bedAt(SUNK[site].x, SUNK[site].z) + high, SUNK[site].heading + face);
};
const through = ({ hull }: { hull: { x: number; z: number } }): number => {
  const { x, z, heading } = SUNK.fortress;
  return (hull.x - x) * Math.sin(heading) + (hull.z - z) * Math.cos(heading) + FORT.half;
};

/** All of it is clear, and not only its middle. */
const isClear = (trip: Trip): boolean => sub.shape.fenders.every(({ ahead }) => {
  const { hull } = trip;
  return depthIn({ ...trip, hull: { ...hull, x: hull.x + Math.sin(hull.heading) * ahead, z: hull.z + Math.cos(hull.heading) * ahead } }, sub, []) <= 0;
});

describe('the fortress and the ship', () => {
  it('lets the submarine sail straight in through the gate', () => {
    const trip = by('fortress', 0, -36, 4.2);
    expect(through(trip)).toBeLessThan(-10);
    advance(trip, sub, { throttle: 1, turn: 0, lift: 0 }, [], 7);
    expect(through(trip)).toBeGreaterThan(8);
    expect(depthIn(trip, sub, [])).toBeLessThan(0.05);
  });

  it('stops it at the wall, and not above it', () => {
    const low = by('fortress', 13, -36, 4);
    advance(low, sub, { throttle: 1, turn: 0, lift: 0 }, [], 4);
    expect(through(low)).toBeLessThan(-3);
    const high = by('fortress', 13, -36, 14);
    advance(high, sub, { throttle: 1, turn: 0, lift: 0 }, [], 6);
    expect(through(high)).toBeGreaterThan(0);
  });

  it('comes up from under the gate by itself without power, and never through it', () => {
    for (const z of [-22, -19, -16]) {
      const trip = by('fortress', 0, z, 4);
      for (let i = 0; i < 160; i += 1) {
        advance(trip, sub, { throttle: 0, turn: 0 }, [], 0.25, 0);
        expect(depthIn(trip, sub, [])).toBeLessThan(0.05);
      }
      expect(trip.level.y).toBe(0);
    }
  });

  it('never goes into them and always comes up, however it is steered there', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const { next, pick } = createRng(`ruins ${seed}`);
      const site = pick(['fortress', 'ship'] as const);
      const trip = by(site, (next() - 0.5) * 56, (next() - 0.5) * 56, 4 + next() * 12, next() * 7);
      if (!isClear(trip)) continue;
      const goes = (helm: { throttle: number; turn: number; lift: number }, seconds: number, fuel?: number) => {
        for (let t = 0; t < seconds; t += 0.25) {
          const before = { ...trip.hull };
          advance(trip, sub, helm, [], 0.25, fuel);
          const deep = depthIn(trip, sub, []);
          if (deep > 0.05) throw new Error(`Seed ${seed}: ${deep.toFixed(2)} m inside the ${site}`);
          if (Math.hypot(trip.hull.x - before.x, trip.hull.z - before.z) > 4) throw new Error(`Seed ${seed}: thrown by the ${site}`);
        }
      };
      for (let i = 0; i < 5; i += 1) goes({ throttle: pick([1, 1, 0.45, -1]), turn: pick([-1, 0, 1]), lift: pick([-1, -1, 0, 1]) }, 2);
      goes({ throttle: 0, turn: 0, lift: 0 }, 32, 0);
      if (trip.level.y < -0.1) throw new Error(`Seed ${seed}: still under water by the ${site}`);
    }
  }, 60_000);

  it('are in the way where they are drawn', () => {
    for (const [site, make] of [['fortress', fortress], ['ship', ship]] as [Site, () => BufferGeometry][]) {
      const geometry = make();
      expect(geometry.index!.count / 3).toBeLessThan(45_000);
      const corners = geometry.getAttribute('position');
      const sway = geometry.getAttribute('sway');
      const { next } = createRng(`drawn ${site}`);
      let [clear, worst] = [0, 0];
      for (let i = 0; i < 400; i += 1) {
        const [x, z, high, face] = [(next() - 0.5) * 50, (next() - 0.5) * 50, 3.2 + next() * 8, next() * 6.3];
        if (!isClear(by(site, x, z, high, face))) continue;
        clear += 1;
        // The hull itself, without its rudders and tower: a tube along its middle.
        let inside = 0;
        for (let k = 0; k < corners.count; k += 1) {
          if (sway.getX(k) > 0) continue;
          const [dx, dy, dz] = [corners.getX(k) - x, corners.getY(k) - high + 0.6, corners.getZ(k) - z];
          const ahead = dx * Math.sin(face) + dz * Math.cos(face);
          if (Math.abs(ahead) < 4 && Math.hypot(dx * Math.cos(face) - dz * Math.sin(face), dy) < 1.4) inside += 1;
        }
        worst = Math.max(worst, inside);
        if (inside > 30) throw new Error(`${site}: ${inside} corners inside the hull at ${x.toFixed(1)}, ${high.toFixed(1)}, ${z.toFixed(1)}, turned ${face.toFixed(2)}`);
      }
      expect(clear).toBeGreaterThan(80);
      geometry.dispose();
    }
  }, 30_000);

  it('are found from down there only, and lie deep and clear of the shore', () => {
    for (const site of ['fortress', 'ship'] as const) {
      const { x, z } = at(site, 2, -27);
      expect(placeAt(x, z)).toBeNull();
      expect(placeAt(x, z, bedAt(x, z) + KEEL)).toBe(site);
      expect(bedAt(SUNK[site].x, SUNK[site].z)).toBeLessThan(-21);
      expect(Math.hypot(SUNK[site].x, SUNK[site].z)).toBeLessThan(edge(Math.atan2(-SUNK[site].z, SUNK[site].x)) - 60);
    }
  });
});

describe('the whale', () => {
  it('swims in open water all the way round, without jumps, with its nose first', () => {
    for (let time = 0; time < 110; time += 0.5) {
      const [now, then] = [whaleAt(time), whaleAt(time + 0.1)];
      expect(pushOff(now.x, now.z, 7)).toBeNull();
      expect(now.y - bedAt(now.x, now.z)).toBeGreaterThan(3);
      expect(now.y).toBeLessThan(-5);
      const [dx, dz] = [then.x - now.x, then.z - now.z];
      expect(Math.hypot(dx, dz)).toBeLessThan(0.4);
      expect((dx * Math.sin(now.heading) + dz * Math.cos(now.heading)) / Math.hypot(dx, dz)).toBeGreaterThan(0.99);
      expect(Math.sign(now.tilt) * (then.y - now.y)).toBeGreaterThan(-0.001);
    }
  });

  it('is met by coming close to it under water', () => {
    const { x, y, z } = whaleAt(0);
    const meets = (dx: number, high: number) => advance(newTrip({ x: x + dx, z, heading: 0, vx: 0, vz: 0, spin: 0 }, high), sub, { throttle: 0, turn: 0 }, [], 0.1).place;
    expect(meets(15, y)).toBe('whale');
    expect(meets(15, 0)).not.toBe('whale');
    expect(isByWhale(x + 40, y, z, 0)).toBe(false);
  });
});
