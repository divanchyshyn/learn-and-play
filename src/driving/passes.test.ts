import { describe, expect, it } from 'vitest';
import { ageOf, alongOf, burnsAt, isSeen, lightUp, METEORS, newMeteor, PASSES, roundOf, ROW, sizeAt } from './passes';
import { ORBIT, SPACE } from './world';

const all = [ROW, ...PASSES];

describe('what passes the rocket in space', () => {
  it.each(all.map((pass) => [pass.what, pass.km, pass] as const))('%s at %d km comes from far away, goes by without touching it, and is gone before it comes again', (_, __, pass) => {
    expect(pass.every * pass.speed).toBeGreaterThan(pass.reach * 2);
    expect(alongOf(pass, pass.first - 1)).toBeNull();
    expect(Math.hypot(...pass.way)).toBeCloseTo(1, 6);
    let nearest = Infinity;
    for (let time = pass.first; time < pass.first + pass.every; time += 0.1) {
      const along = alongOf(pass, time)!;
      // Seen from above: the rocket may be at any height.
      const far = Math.hypot(pass.near[0] + pass.way[0] * along, pass.near[1] + pass.way[1] * along);
      if (sizeAt(pass, along) > 0) nearest = Math.min(nearest, far);
      else expect(far).toBeGreaterThan(700);
    }
    expect(nearest).toBeGreaterThan(pass.what === 'station' || pass === ROW ? 200 : 40);
  });

  it('spreads them over the heights, so that there is always something new on the way up', () => {
    const heights = all.map(({ y }) => y).sort((a, b) => a - b);
    expect(heights[0]).toBeLessThan(SPACE + ORBIT / 2);
    heights.slice(1).forEach((y, i) => {
      expect(y - heights[i]!).toBeGreaterThan(100);
      expect(y - heights[i]!).toBeLessThan(1100);
    });
    // No two that follow each other go the same way.
    const ways = [...all].sort((a, b) => a.y - b.y).map(({ way }) => way);
    ways.slice(1).forEach(([x, z], i) => expect(x * ways[i]![0] + z * ways[i]![1]).toBeLessThan(0.98));
  });

  it('has the long row below the station, and both are seen from where the rocket stays', () => {
    const station = PASSES.find(({ what }) => what === 'station')!;
    expect(ROW.y).toBeLessThan(station.y - 200);
    expect(isSeen(ROW, SPACE + ORBIT)).toBe(true);
    expect(isSeen(station, SPACE + ORBIT)).toBe(true);
    expect(isSeen(ROW, SPACE)).toBe(false);
  });
});

describe('shooting stars', () => {
  it('burn around 90 km, and neither on the ground nor at the station', () => {
    expect(burnsAt(SPACE * 0.9)).toBe(1);
    for (const y of [0, SPACE / 2, SPACE + ORBIT]) expect(burnsAt(y)).toBe(0);
  });
  it('fall, go out before the next one, and keep away from the rocket', () => {
    const one = newMeteor();
    for (let i = 0; i < METEORS; i += 1) {
      for (let round = 0; round < 200; round += 1) {
        lightUp(one, i, round, 1);
        expect(one.dy).toBeLessThan(0);
        expect(Math.hypot(one.x, one.y, one.z)).toBeGreaterThan(200);
        expect(one.lasts).toBeLessThan(3);
      }
      expect(roundOf(i, 100)).toBeGreaterThan(roundOf(i, 90));
      for (let time = 0; time < 20; time += 0.3) expect(ageOf(i, time)).toBeGreaterThanOrEqual(0);
    }
  });
});
