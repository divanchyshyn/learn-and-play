import { expect, it } from 'vitest';
import { drive as drone } from '../vehicles/drone/fly';
import { drive as plane } from '../vehicles/seaplane/fly';
import type { Drive } from '../vehicles/contract';
import { outAt } from '../test/trips';
import { landAt } from '../three/harbour/land';
import { GEESE, gooseAt, isByGeese, newFlock, PLACED } from './geese';
import type { Flown } from './geese';
import { goose } from './GeeseScene';
import { advance } from './trip';
import { BALLOON, floorAt } from './world';

const at = (turn: number, back = 0, aside = 0): Flown => gooseAt(turn, back, aside, { x: 0, y: 0, z: 0, heading: 0 });

it('keeps the geese clear of everything all the way round', () => {
  for (let turn = 0; turn < Math.PI * 2; turn += 0.02) {
    for (const [back, aside] of PLACED) {
      const { x, y, z } = at(turn, back, aside);
      expect(y).toBeGreaterThan(Math.max(landAt(x, z), floorAt(x, z, 200, 3)) + 8);
      expect(Math.hypot(x - BALLOON.x, z - BALLOON.z)).toBeGreaterThan(BALLOON.radius + 12);
    }
  }
});

it('flies in a V, with room between them', () => {
  const all = PLACED.map(([back, aside]) => at(1, back, aside));
  expect(all).toHaveLength(GEESE);
  all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(2)));
});

/** Flies beside them, steered by someone who follows, and tells how long they were together. */
function together(drive: Drive, throttle: number): number {
  const { x, y, z, heading } = at(newFlock().turn, 16, 12);
  const trip = outAt(1, x, z, y, heading);
  Object.assign(trip.hull, { vx: Math.sin(heading) * 13, vz: Math.cos(heading) * 13 });
  let seconds = 0;
  for (let t = 0; t < 40; t += 0.1) {
    const goal = at(trip.flock.turn, -12, 10);
    const off = Math.atan2(goal.x - trip.hull.x, goal.z - trip.hull.z) - trip.hull.heading;
    advance(trip, drive, { throttle, lift: 0, turn: Math.max(-1, Math.min(1, -Math.atan2(Math.sin(off), Math.cos(off)) * 2)) }, [], 0.1);
    if (isByGeese(trip.flock, trip.hull.x, trip.level.y, trip.hull.z)) seconds += 0.1;
  }
  return seconds;
}
it('keeps pace with the drone and the seaplane', () => {
  expect(together(drone, 1)).toBeGreaterThan(35);
  expect(together(plane, 0.45)).toBeGreaterThan(35);
});

it('flies the same way at 30 and at 60 pictures a second, and stands still for those who prefer it', () => {
  const [fast, slow, calm] = [0, 1, 2].map(() => outAt(1, 30, 60, 60, Math.PI / 2));
  calm!.calm = true;
  for (let i = 0; i < 600; i += 1) {
    advance(fast!, drone, { throttle: 1, turn: 0 }, [], 1 / 60);
    if (i % 2 === 0) advance(slow!, drone, { throttle: 1, turn: 0 }, [], 1 / 30);
  }
  advance(calm!, drone, { throttle: 0, turn: 0 }, [], 5);
  expect(slow!.flock.turn).toBeCloseTo(fast!.flock.turn, 6);
  expect(calm!.flock).toEqual(newFlock());
});

it('is light to draw', () => {
  expect(goose().index!.count / 3).toBeLessThan(500);
});
