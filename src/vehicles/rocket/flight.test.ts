import { expect, it } from 'vitest';
import { moored, onSlip } from '../../three/harbour/places';
import { builtAt } from '../rigging';
import { CLOUDS, flameAt, flight } from './flight';
import { DECK } from './parts';

it('goes straight up from the slip and lands on its barge without a jump', () => {
  const berth = moored(4, -DECK);
  const poses = Array.from({ length: 901 }, (_, i) => flight(i / 900, berth));
  expect(poses[0]).toEqual(builtAt({ level: true }));
  const last = poses.at(-1)!;
  last.position.forEach((value, i) => expect(value).toBeCloseTo(berth.position[i]!, 3));
  expect(last.heading).toBeCloseTo(berth.heading, 3);
  expect(last.tilt).toBeCloseTo(0, 5);
  poses.forEach(({ position: [x, y, z], heading, tilt }, i) => {
    const before = poses[Math.max(0, i - 1)]!;
    expect(Math.hypot(x - before.position[0], y - before.position[1], z - before.position[2])).toBeLessThan(0.6);
    expect(Math.abs(heading - before.heading)).toBeLessThan(2);
    expect(Math.abs(tilt - before.tilt)).toBeLessThan(0.01);
    // High above the crane before it goes sideways, and over the barge before it comes low.
    if (y < 30) expect(Math.min(Math.hypot(x - onSlip.position[0], z - onSlip.position[2]), Math.hypot(x - berth.position[0], z - berth.position[2]))).toBeLessThan(3);
    if (y > berth.position[1] + 0.2 && i > 100) expect(flameAt(i / 900)).toBeGreaterThan(0.4);
  });
  expect(Math.max(...poses.map(({ position }) => position[1]))).toBeGreaterThan(55);
});

it('is quiet at both ends, and makes its clouds while the flame burns', () => {
  expect([flameAt(0), flameAt(1)]).toEqual([0, 0]);
  for (const { from, to } of CLOUDS) for (const time of [from + 0.02, to - 0.012]) expect(flameAt(time)).toBeGreaterThan(0);
});
