import { expect, it } from 'vitest';
import { moored, onSlip, slipHeight } from '../../three/harbour/places';
import { flight, speedAt, turnedAt } from './flight';
import { WATERLINE } from './parts';

it('slides out, takes off from the water and lands at its berth without a jump', () => {
  const berth = moored(2, WATERLINE);
  const poses = Array.from({ length: 901 }, (_, i) => flight(i / 900, berth));
  expect(poses[0]).toEqual(onSlip);
  const last = poses.at(-1)!;
  last.position.forEach((value, i) => expect(value).toBeCloseTo(berth.position[i]!, 3));
  expect(((last.heading - berth.heading + 540) % 360) - 180).toBeCloseTo(0, 3);
  expect(last.tilt).toBeCloseTo(0, 3);
  expect(last.roll).toBeCloseTo(0, 3);
  poses.forEach(({ position: [x, y, z], heading, tilt, roll = 0 }, i) => {
    const before = poses[Math.max(0, i - 1)]!;
    expect(Math.hypot(x - before.position[0], y - before.position[1], z - before.position[2])).toBeLessThan(1);
    expect(Math.abs(((heading - before.heading + 540) % 360) - 180)).toBeLessThan(4);
    expect(Math.abs(tilt - before.tilt)).toBeLessThan(0.03);
    expect(Math.abs(roll - (before.roll ?? 0))).toBeLessThan(0.03);
    expect(y).toBeGreaterThanOrEqual(Math.abs(x) < 5 && z > -45 ? slipHeight(z) - 0.01 : -WATERLINE);
    // It leans only in the air.
    if (y < 0.5) expect(Math.abs(roll)).toBeLessThan(0.05);
  });
  expect(Math.max(...poses.map(({ position }) => position[1]))).toBeGreaterThan(12);
});

it('stops the propeller as it stood', () => {
  expect([speedAt(0), speedAt(1), turnedAt(0), turnedAt(1)]).toEqual([0, 0, 0, 1]);
});
