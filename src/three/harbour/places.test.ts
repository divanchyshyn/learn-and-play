import { describe, expect, it } from 'vitest';
import { aimCrane } from './Crane';
import { BERTHS, CRANE_AT, launchPose, moored, onSlip, slipEnd, slipHeight } from './places';

const WATERLINE = 2.05;

describe('the launch', () => {
  it.each(BERTHS.map((_, i) => i))('goes from the slip to berth %d without a jump, never through the ground', (berth) => {
    const poses = Array.from({ length: 401 }, (_, i) => launchPose(i / 400, berth, WATERLINE));
    expect(poses[0]).toEqual(onSlip);
    const goal = moored(berth, WATERLINE);
    poses.at(-1)!.position.forEach((value, i) => expect(value).toBeCloseTo(goal.position[i]!, 3));
    expect(poses.at(-1)!.heading).toBeCloseTo(goal.heading, 3);
    poses.forEach(({ position: [x, y, z], tilt }, i) => {
      // Past its end the sea is deep.
      if (Math.abs(x) < 7 && z > slipEnd) expect(y).toBeGreaterThan(slipHeight(z) - 0.01);
      expect(tilt).toBeGreaterThanOrEqual(0);
      const [px, py, pz] = poses[Math.max(0, i - 1)]!.position;
      expect(Math.hypot(x - px, y - py, z - pz)).toBeLessThan(1.2);
    });
  });
});

it('points the crane so that the hook hangs over the place', () => {
  for (const [x, z] of [[0, -4], [0, 3], [0, -14], [4, -10]] as const) {
    const [dx, dz] = [x - CRANE_AT[0], z - CRANE_AT[2]];
    const { turn, lift } = aimCrane(dx, dz);
    const reach = 1.6 + Math.cos(lift) * 18.6;
    expect(Math.cos(turn) * reach).toBeCloseTo(dx, 6);
    expect(-Math.sin(turn) * reach).toBeCloseTo(dz, 6);
  }
});
