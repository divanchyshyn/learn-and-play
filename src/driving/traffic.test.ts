import { describe, expect, it } from 'vitest';
import { shore } from '../three/harbour/places';
import { COURSES, courseAt, FERRY_QUAYS, newTraffic, roundsOfVessel, sail } from './traffic';
import type { Vessel } from './traffic';
import { edge, pushOff } from './world';

const [ferry] = COURSES;

describe('the traffic in the fjord', () => {
  it('keeps clear of rocks, quays and land, with room for a boat beside it', () => {
    for (const course of COURSES) {
      for (let at = 0; at < course.length; at += 4) {
        for (const { x, z, radius } of roundsOfVessel(course, at)) {
          expect(Math.hypot(x, z) + radius).toBeLessThan(shore(Math.atan2(-z, x)) - 5);
          // The edge, where the player turns, is not in the way of others.
          expect(pushOff(x, z, radius + 9, [], undefined, shore), `${course.kind} at ${at}: ${x.toFixed()}, ${z.toFixed()}`).toBeNull();
        }
      }
    }
  });

  it('keeps clear of each other', () => {
    COURSES.forEach((one, i) => COURSES.slice(i + 1).forEach((other) => {
      for (const [x, z] of one.line) for (const [toX, toZ] of other.line) expect(Math.hypot(x - toX, z - toZ)).toBeGreaterThan(one.half + other.half + 8);
    }));
  });

  it('sails the ferry from quay to quay, and out where the player can meet it', () => {
    let vessel: Vessel = newTraffic()[0]!;
    const seen = new Set<number>();
    let met = 0;
    for (let i = 0; i < 60 * 300; i += 1) {
      const before = vessel.at;
      vessel = sail(ferry!, vessel, [], 1 / 60);
      expect(Math.abs(vessel.at - before)).toBeLessThan(ferry!.speed / 60 + 1e-9);
      const { x, z } = courseAt(ferry!, vessel.at);
      FERRY_QUAYS.forEach((quay, k) => { if (Math.hypot(x - quay[0], z - quay[1]) < 1) seen.add(k); });
      if (Math.hypot(x, z) < edge(Math.atan2(-z, x))) met += 1 / 60;
    }
    expect(seen.size).toBe(2);
    expect(met).toBeGreaterThan(90);
  });

  it('stops before what lies in its way, goes back when it has waited long, and goes on when it is clear', () => {
    for (const course of COURSES) {
      let vessel: Vessel = { at: 40, speed: course.speed, way: 1, waits: 0, held: false };
      const { x, z } = courseAt(course, 100);
      const lies = [{ x, z, radius: 4 }];
      for (let i = 0; i < 60 * 60; i += 1) {
        vessel = sail(course, vessel, lies, 1 / 60);
        for (const one of roundsOfVessel(course, vessel.at)) expect(Math.hypot(one.x - x, one.z - z)).toBeGreaterThan(one.radius + 4);
        if (!course.shuttles && i === 60 * 50) expect(vessel).toMatchObject({ speed: 0, held: true });
      }
      if (course.shuttles) expect(vessel.way).toBe(-1);
      else expect(sail(course, vessel, [], 1).speed).toBeGreaterThan(0);
    }
  });

  it('turns smoothly', () => {
    for (const course of COURSES) {
      for (let at = 0; at < course.length - 1; at += 1) {
        const turned = Math.abs(courseAt(course, at + 1).heading - courseAt(course, at).heading);
        expect(Math.min(turned, Math.abs(turned - Math.PI * 2))).toBeLessThan(0.06);
      }
    }
  });
});
