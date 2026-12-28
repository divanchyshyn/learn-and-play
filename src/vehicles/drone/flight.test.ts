import { expect, it } from 'vitest';
import { moored, onSlip, QUAY, slipHeight } from '../../three/harbour/places';
import { flight, speedAt, turnedAt } from './flight';
import { DECK } from './parts';

it('flies from the slip to its float without a jump, and touches nothing on the way', () => {
  const berth = moored(1, -DECK);
  const poses = Array.from({ length: 601 }, (_, i) => flight(i / 600, berth));
  expect(poses[0]).toEqual(onSlip);
  expect(poses.at(-1)).toEqual(berth);
  poses.forEach(({ position: [x, y, z], heading, tilt }, i) => {
    const before = poses[Math.max(0, i - 1)]!;
    expect(Math.hypot(x - before.position[0], y - before.position[1], z - before.position[2])).toBeLessThan(0.6);
    // Round and round is the same way.
    const turned = Math.abs(((heading - before.heading + 540) % 360) - 180);
    // A quick turn is fine. Swinging back past north was 18 degrees in one step.
    expect(turned).toBeLessThan(4);
    expect(Math.abs(tilt - before.tilt)).toBeLessThan(0.02);
    // High over the quay and the pier, but where it starts and lands.
    if (Math.hypot(x, z - onSlip.position[2]) > 0.5 && Math.hypot(x - berth.position[0], z - berth.position[2]) > 0.5) expect(y).toBeGreaterThan(QUAY + 7);
    expect(y).toBeGreaterThan(Math.min(DECK, slipHeight(z)) - 0.01);
  });
});

it('has the rotors at full speed before it lifts, and stops them where they stood', () => {
  const lifts = Array.from({ length: 1000 }, (_, i) => i / 1000).find((time) => flight(time, moored(1, -DECK)).position[1] > onSlip.position[1] + 0.01)!;
  expect(speedAt(lifts)).toBe(1);
  expect([speedAt(0), speedAt(1), turnedAt(0)]).toEqual([0, 0, 0]);
  expect(turnedAt(1)).toBeCloseTo(1, 9);
});
