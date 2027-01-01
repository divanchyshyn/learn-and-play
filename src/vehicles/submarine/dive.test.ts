import { expect, it } from 'vitest';
import { moored, onSlip, slipHeight } from '../../three/harbour/places';
import { bubblesAt, dive, turnedAt } from './dive';
import { PERISCOPE_TOP, WATERLINE } from './parts';

it('slides out, dives until nothing is seen, and comes up at its berth without a jump', () => {
  const berth = moored(2, WATERLINE);
  const poses = Array.from({ length: 961 }, (_, i) => dive(i / 960, berth));
  expect(poses[0]).toEqual(onSlip);
  const last = poses.at(-1)!;
  last.position.forEach((value, i) => expect(value).toBeCloseTo(berth.position[i]!, 3));
  expect(((((last.heading - berth.heading) % 360) + 540) % 360) - 180).toBeCloseTo(0, 3);
  expect(last.tilt).toBeCloseTo(0, 3);
  expect(last.roll).toBeCloseTo(0, 3);
  poses.forEach(({ position: [x, y, z], heading, tilt }, i) => {
    const before = poses[Math.max(0, i - 1)]!;
    expect(Math.hypot(x - before.position[0], y - before.position[1], z - before.position[2])).toBeLessThan(0.6);
    expect(Math.abs((((heading - before.heading) % 360) + 540) % 360 - 180)).toBeLessThan(4);
    expect(Math.abs(tilt - before.tilt)).toBeLessThan(0.03);
    if (Math.abs(x) < 3 && z > -62) expect(y).toBeGreaterThanOrEqual(slipHeight(z) - 0.02);
  });
  const deepest = Math.min(...poses.map(({ position }) => position[1]));
  expect(deepest + PERISCOPE_TOP[1]).toBeLessThan(-0.5);
});

it('stops the propeller as it stood, and the sea is still at both ends', () => {
  expect([turnedAt(0), turnedAt(1), bubblesAt(0), bubblesAt(1)]).toEqual([0, 1, 0, 0]);
});
