import { describe, expect, it } from 'vitest';
import { createRng } from '../maths';
import { moored } from '../three/harbour/places';
import type { Helm } from '../vehicles/contract';
import { drive } from '../vehicles/tugboat/sail';
import { along } from './floating';
import type { Hull } from './floating';
import { advance, newTrip } from './trip';
import { edge, mooredAt, pushOff } from './world';

const at = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};
const others = [1, 2, 3, 4].map((berth) => mooredAt(berth, 11));
const FULL: Helm = { throttle: 1, turn: 0 };

/** How far the worst of its fenders is inside something. */
const inside = (hull: Hull): number => Math.max(...drive.shape.fenders.map(({ ahead, radius }) => {
  const push = pushOff(hull.x + Math.sin(hull.heading) * ahead, hull.z + Math.cos(hull.heading) * ahead, radius, others);
  return push ? Math.hypot(push.x, push.z) : 0;
}));

describe('the tugboat', () => {
  it('starts clear of everything', () => {
    expect(inside(at(0))).toBe(0);
  });

  it('gets up to speed, glides to a stop, and turns the way it is steered', () => {
    const trip = newTrip({ x: 0, z: -120, heading: Math.PI / 2, vx: 0, vz: 0, spin: 0 });
    advance(trip, drive, FULL, [], 10);
    expect(along(trip.hull)).toBeGreaterThan(drive.topSpeed * 0.9);
    // From the player's view the way to the right of +x is towards +z.
    const before = trip.hull.z;
    advance(trip, drive, { throttle: 1, turn: 1 }, [], 3);
    expect(trip.hull.z).toBeGreaterThan(before + 1);
    advance(trip, drive, { throttle: 0, turn: 0 }, [], 25);
    expect(Math.abs(along(trip.hull))).toBeLessThan(0.05);
  });

  it('goes the same way at 30 and at 60 pictures a second', () => {
    const [fast, slow] = [newTrip(at(0)), newTrip(at(0))];
    for (let i = 0; i < 900; i += 1) {
      const helm = { throttle: 1, turn: Math.sin(Math.floor(i / 60)) };
      if (i % 2 === 0) advance(slow, drive, helm, others, 1 / 30);
      advance(fast, drive, helm, others, 1 / 60);
    }
    expect(slow.hull.x).toBeCloseTo(fast.hull.x, 6);
    expect(slow.hull.z).toBeCloseTo(fast.hull.z, 6);
  });

  it('never goes through a quay, a skerry or the shore, however it is steered, and always gets away again', () => {
    for (let seed = 0; seed < 1000; seed += 1) {
      const rng = createRng(`sail ${seed}`);
      // Somewhere clear in the fjord.
      let hull = at(0);
      for (let tries = 0; tries < 20; tries += 1) {
        const angle = rng.next() * Math.PI * 2;
        const far = Math.sqrt(rng.next()) * (edge(angle) - 12);
        const one = { x: Math.cos(angle) * far, z: -Math.sin(angle) * far, heading: rng.next() * 7, vx: 0, vz: 0, spin: 0 };
        if (inside(one) === 0) { hull = one; break; }
      }
      const trip = newTrip(hull);
      let helm: Helm = FULL;
      for (let i = 0; i < 24; i += 1) {
        if (i % 4 === 0) helm = { throttle: rng.pick([1, 1, 0.45, -1]), turn: rng.pick([-1, 0, 0, 1]) };
        advance(trip, drive, helm, others, 0.5);
        const deep = inside(trip.hull);
        if (deep > 0.05) throw new Error(`Seed ${seed}: ${deep.toFixed(2)} m inside something at ${trip.hull.x.toFixed(1)}, ${trip.hull.z.toFixed(1)}`);
      }
      // Forwards or backwards, one of them always gets it 12 m away.
      const from = trip.hull;
      const away = [1, -1].map((throttle) => {
        const tried = newTrip({ ...from });
        advance(tried, drive, { throttle, turn: 0 }, others, 8);
        return Math.hypot(tried.hull.x - from.x, tried.hull.z - from.z);
      });
      if (Math.max(...away) < 12) throw new Error(`Seed ${seed}: stuck at ${from.x.toFixed(1)}, ${from.z.toFixed(1)}`);
    }
  }, 30_000);
});
