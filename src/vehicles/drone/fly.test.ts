import { describe, expect, it } from 'vitest';
import { along } from '../../driving/floating';
import { advance, hasLanded, newTrip } from '../../driving/trip';
import { edge, inland, mooredAt, placeAt, SKERRIES, STACK, SUMMIT } from '../../driving/world';
import { drawnAt } from '../../three/harbour/land';
import { byDam, inLake, LAKE, shore } from '../../three/harbour/places';
import { onBridge, sites, topOfSite } from '../../three/shore/sites';
import { createRng } from '../../maths';
import { atBerth, depthIn, othersThan, outAt, somewhere, whereIs } from '../../test/trips';
import type { Helm } from '../contract';
import { drive as drone } from './fly';
import { DECK } from './parts';

const there = [...othersThan(1), { ...mooredAt(1, 6), top: DECK }];
const STILL: Helm = { throttle: 0, turn: 0, lift: 0 };

describe('the drone', () => {
  it('stands on its float until it is asked to rise, and then holds its height', () => {
    const trip = newTrip(atBerth(1), DECK);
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
    const trip = newTrip(atBerth(1), DECK);
    advance(trip, drone, { ...STILL, throttle: 1 }, there, 3);
    expect(trip.level.y).toBeGreaterThan(DECK + 1);
    const flying = outAt(1, 0, -140, 20, Math.PI / 2);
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
      const trip = outAt(1, x, z, 50);
      advance(trip, drone, { ...STILL, lift: -1 }, there, 25);
      expect(hasLanded(trip)).toBe(true);
      return trip.level.y;
    };
    expect(lands(29, -3)).toBeCloseTo(10.4, 1);
    expect(lands(STACK.x, STACK.z)).toBeCloseTo(STACK.top, 1);
    expect(lands(SKERRIES[1]!.x, SKERRIES[1]!.z)).toBeGreaterThan(1);
    expect(lands(0, 80)).toBeCloseTo(2, 1);
    expect(lands(0, -140)).toBeCloseTo(1.2, 1);
  });

  it('flies the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [newTrip(atBerth(1), DECK), newTrip(atBerth(1), DECK)];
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
      const trip = somewhere(rng, 1, drone, there, seed % 2 ? 1.2 : 160, seed % 2 ? 51 : 190, seed % 2 ? 8 : -250);
      const { ...from } = trip.level;
      const says = (what: string) => new Error(`Seed ${seed}: ${what} at ${whereIs(trip)}`);
      let helm: Helm = STILL;
      for (let i = 0; i < 30; i += 1) {
        if (i % 3 === 0) helm = { throttle: rng.pick([1, 1, 0.45, -1, 0]), turn: rng.pick([-1, 0, 0, 1]), lift: rng.pick([-1, -1, 0, 1]) };
        // Down to the mountains first.
        if (from.y > 100 && i < 9) helm = { ...helm, lift: -1 };
        const before = { ...trip.hull, y: trip.level.y };
        advance(trip, drone, helm, there, 0.4);
        if (Math.hypot(trip.hull.x - before.x, trip.hull.z - before.z, trip.level.y - before.y) > 9) throw says('a jump');
        const deep = depthIn(trip, drone, there);
        if (deep > 0.05) throw says(`${deep.toFixed(2)} m inside something`);
      }
      const { hull, level } = trip;
      advance(trip, drone, { ...STILL, lift: 1 }, there, 3);
      if (trip.level.y < Math.min(195, level.y + 5)) throw says(`stuck under something from ${hull.x} ${hull.z}`);
      // The battery is empty.
      for (let i = 0; i < 75 && !(hasLanded(trip) && Math.hypot(trip.hull.x - trip.home.x, trip.hull.z - trip.home.z) < 1.5); i += 1) {
        advance(trip, drone, { ...STILL, throttle: 1 }, there, 2, 0);
        if (depthIn(trip, drone, there) > 0.05) throw says('the autopilot is inside something');
      }
      if (Math.hypot(trip.hull.x - trip.home.x, trip.hull.z - trip.home.z) > 1.5 || Math.abs(trip.level.y - DECK) > 0.1) throw says('not home');
    }
  }, 60_000);

  it('flies over the mountains to the end of the map, and lands on the ground there', () => {
    const angle = 3.6;
    const trip = outAt(1, Math.cos(angle) * 200, -Math.sin(angle) * 200, 5, Math.atan2(Math.cos(angle), -Math.sin(angle)));
    advance(trip, drone, { ...STILL, throttle: 1 }, there, 90);
    expect(Math.hypot(trip.hull.x, trip.hull.z)).toBeCloseTo(inland(angle) - 5, 0);
    expect(Math.hypot(trip.hull.x, trip.hull.z)).toBeGreaterThan(edge(angle) + 300);
    advance(trip, drone, { ...STILL, lift: -1 }, there, 40);
    expect(hasLanded(trip)).toBe(true);
    const way = Math.atan2(-trip.hull.z, trip.hull.x);
    expect(trip.level.y).toBeCloseTo(drawnAt(way, Math.hypot(trip.hull.x, trip.hull.z) - shore(way)), 1);
  });

  it('gets over the church by itself, and hovers over its roof', () => {
    const church = sites().find(({ kind }) => kind === 'church')!;
    const far = Math.hypot(church.x, church.z);
    const trip = outAt(1, church.x * (1 - 80 / far), church.z * (1 - 80 / far), 8, Math.atan2(church.x, church.z));
    for (let i = 0; i < 400 && Math.hypot(trip.hull.x, trip.hull.z) < far; i += 1) advance(trip, drone, { ...STILL, throttle: 1 }, there, 0.1);
    advance(trip, drone, { ...STILL, lift: -1 }, there, 20);
    expect(trip.level.y).toBeGreaterThan(topOfSite(church));
    expect(hasLanded(trip)).toBe(false);
  });

  it('flies under the bridge when it is low, and over it when it is high', () => {
    const [[ax, , az], [x, y, z], [bx, , bz]] = [onBridge(0.45), onBridge(0.5), onBridge(0.55)];
    const heading = Math.atan2(bz - az, -(bx - ax));
    for (const high of [5, 40]) {
      const trip = outAt(1, x - Math.sin(heading) * 45, z - Math.cos(heading) * 45, high, heading);
      let over = 0;
      for (let i = 0; i < 200 && (trip.hull.x - x) * Math.sin(heading) + (trip.hull.z - z) * Math.cos(heading) < 0; i += 1) {
        advance(trip, drone, { ...STILL, throttle: 1 }, there, 0.1);
        over = trip.level.y;
      }
      expect(Math.hypot(trip.hull.x - x, trip.hull.z - z)).toBeLessThan(6);
      if (high === 5) expect(over).toBeLessThan(y - 5);
      else expect(over).toBeGreaterThan(48);
    }
  });

  it('lands on the dam, hovers over the lake behind it, and gets home from there', () => {
    const comes = (up: number, aside: number) => { const { x, z } = byDam(up, aside); const trip = outAt(1, x, z, 75); advance(trip, drone, { ...STILL, lift: -1 }, there, 20); return trip; };
    const dam = comes(-3, 25);
    expect(hasLanded(dam)).toBe(true);
    expect(dam.level.y).toBeCloseTo(LAKE.crest, 1);
    const lake = comes(80, 0);
    expect(lake.level.y).toBeCloseTo(LAKE.level + 1.2, 1);
    expect(placeAt(lake.hull.x, lake.hull.z, lake.level.y)).toBe('lake');
    for (const trip of [dam, lake]) {
      advance(trip, drone, STILL, there, 90, 0);
      expect(Math.hypot(trip.hull.x - trip.home.x, trip.hull.z - trip.home.z)).toBeLessThan(1.5);
    }
    // From the ravine below it has to get over the dam.
    const { x, z } = byDam(-60, 0);
    const low = outAt(1, x, z, 30, Math.atan2(LAKE.way[0], LAKE.way[1]));
    for (let i = 0; i < 150 && inLake(low.hull.x, low.hull.z) < 30; i += 1) {
      advance(low, drone, { ...STILL, throttle: 1 }, there, 0.2);
      expect(depthIn(low, drone, there)).toBeLessThan(0.05);
    }
    expect(placeAt(low.hull.x, low.hull.z, low.level.y)).toBe('lake');
  });

  it('finds the mountain top by landing there', () => {
    const trip = outAt(1, SUMMIT.x, SUMMIT.z, 130);
    advance(trip, drone, { ...STILL, lift: -1 }, there, 15);
    expect(trip.level.y).toBeCloseTo(SUMMIT.top, 1);
    expect(placeAt(trip.hull.x, trip.hull.z, trip.level.y)).toBe('summit');
  });

  it('finds the nest from above, and not from the sea', () => {
    expect(placeAt(STACK.x + 12, STACK.z)).not.toBe('nest');
    expect(placeAt(STACK.x + 12, STACK.z, STACK.top)).toBe('nest');
    // From high up, a place on the sea is not seen.
    expect(placeAt(SKERRIES[1]!.x, SKERRIES[1]!.z, 50)).toBeNull();
  });
});
