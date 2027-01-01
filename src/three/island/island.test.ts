import type { BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { QUAYS } from '../harbour/places';
import { overlap } from '../shore/sites';
import { BIRCHES, CABINS, FIRS, FLAG, GREENHOUSE, knollAt, KNOLL_AREA, KNOLLS, QUARTER, TOWER } from './places';
import { quarter } from './quarter';
import { yardLife } from './yard';

const triangles = (geometry: BufferGeometry): number => (geometry.index ?? geometry.getAttribute('position')).count / 3;

describe('the island', () => {
  test('is welded together, and is not too heavy', () => {
    const [far, near] = [quarter(), yardLife()];
    for (const { panes } of [far, near]) expect(panes.getAttribute('position').count).toBeGreaterThan(0);
    for (const { solid, small } of [far, near]) for (const one of [solid, small]) expect(one.getAttribute('position').count).toBeGreaterThan(0);
    expect(triangles(far.solid) + triangles(far.small)).toBeLessThan(40_000);
    // The base draws this too.
    expect(triangles(near.solid) + triangles(near.small)).toBeLessThan(21_000);
  });

  test('has buildings that stand on the quay, and clear of each other', () => {
    for (const [i, one] of QUARTER.entries()) {
      const under = QUAYS.some(({ x, z }) => one.x - one.wide / 2 > x[0] && one.x + one.wide / 2 < x[1] && one.z - one.deep / 2 > z[0] && one.z + one.deep / 2 < z[1]);
      expect(under).toBe(true);
      for (const other of QUARTER.slice(i + 1)) expect(overlap(one, other)).toBe(false);
      expect(Math.abs(one.x - TOWER.x) > one.wide / 2 + TOWER.half || Math.abs(one.z - TOWER.z) > one.deep / 2 + TOWER.half).toBe(true);
      for (const [x, z] of BIRCHES) expect(Math.abs(x - one.x) > one.wide / 2 + 1 || Math.abs(z - one.z) > one.deep / 2 + 1).toBe(true);
    }
    for (const [x, z] of BIRCHES) expect(Math.abs(x - GREENHOUSE.x) > GREENHOUSE.wide / 2 + 1 || Math.abs(z - GREENHOUSE.z) > GREENHOUSE.deep / 2 + 1).toBe(true);
  });

  test('has a hill that is inside the circles that stop a boat', () => {
    const { x: [x0, x1], z: [z0, z1] } = KNOLL_AREA;
    for (let x = x0; x <= x1; x += 1) {
      for (let z = z0; z <= z1; z += 1) {
        if (knollAt(x, z) > 0) expect(KNOLLS.some((one) => Math.hypot(x - one.x, z - one.z) < one.radius)).toBe(true);
      }
    }
  });

  test('has cabins, trees and a flag on dry land', () => {
    for (const { foot, x, z } of CABINS) {
      expect(foot).toBeGreaterThan(1);
      expect(knollAt(x, z)).toBeGreaterThan(1);
    }
    for (const { y } of FIRS) expect(y).toBeGreaterThan(2);
    expect(FIRS.length).toBeGreaterThan(25);
    expect(knollAt(FLAG.x, FLAG.z)).toBeGreaterThan(5);
  });
});
