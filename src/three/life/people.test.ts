import type { BufferGeometry } from 'three';
import { describe, expect, test } from 'vitest';
import { craneHouseNear, cranePortalNear } from '../harbour/craneNear';
import { boxOfFish } from '../island/things';
import { yardLife } from '../island/yard';
import { DRIVE, LIFT, LISTEN, person, SIGNAL, standing, TALK } from './people';
import { cat, gull } from './resting';

const triangles = (geometry: BufferGeometry): number => (geometry.index ?? geometry.getAttribute('position')).count / 3;
const LOOK = { jacket: '#d9661f', bands: true, helmet: '#e8e6de', beard: true } as const;

describe('people and animals', () => {
  test('are as tall as people, and stand on the ground', () => {
    for (const pose of [SIGNAL, TALK, LISTEN, LIFT]) {
      const one = person(LOOK, pose);
      one.computeBoundingBox();
      const { min, max } = one.boundingBox!;
      expect(min.y).toBeGreaterThan(-0.02);
      expect(min.y).toBeLessThan(0.03);
      expect(max.y).toBeGreaterThan(1.7);
      expect(max.y).toBeLessThan(2.4);
    }
  });

  test('have a detailed form near by and a light one far away', () => {
    for (const pose of [SIGNAL, TALK, LISTEN, LIFT, DRIVE]) expect(triangles(person(LOOK, pose))).toBeLessThan(8_500);
    expect(triangles(standing('#d9661f'))).toBeLessThan(600);
    expect(triangles(cat())).toBeLessThan(5_000);
    expect(triangles(gull())).toBeLessThan(2_700);
  });
});

test('what the workshop adds near by is not too heavy', () => {
  const { solid, small } = yardLife(true);
  expect(triangles(solid) + triangles(small)).toBeLessThan(62_000);
  expect(triangles(boxOfFish())).toBeLessThan(7_500);
  expect(triangles(cranePortalNear()) + triangles(craneHouseNear())).toBeLessThan(15_000);
});
